import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { createEmptyCard } from "ts-fsrs";
import { z } from "zod";
import { db } from "../db/client";
import { examTracks, exercises, reviewItems, submissions } from "../db/schema";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { attemptOf, getAttemptMap } from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import {
  blendEstimate,
  computeQuizScoreForExam,
  formatExamScoreFull,
} from "../../src/lib/examUtils";

const router = new Hono();

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

router.get("/practice/listening", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const allRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "listening"))
    .orderBy(desc(exercises.createdAt));

  const trackRows = allRows.filter((r) => r.examId === track.id);
  const rows = trackRows.length > 0 ? trackRows : allRows;

  const allSubs = await db
    .select()
    .from(submissions)
    .orderBy(desc(submissions.createdAt));
  const attemptMap = await getAttemptMap();

  const items = rows.map((ex) => {
    const attempt = attemptOf(attemptMap, ex.id);
    const exSubs = allSubs.filter((s) => s.exerciseId === ex.id);
    const quizSub = exSubs.find(
      (s) => safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode !== "dictation"
    );
    const dictSubs = exSubs.filter(
      (s) => safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode === "dictation"
    );

    return {
      id: ex.id,
      examId: ex.examId,
      dayNumber: ex.dayNumber,
      slot: ex.slot,
      skill: ex.skill,
      part: ex.part,
      level: ex.level,
      accent: ex.accent,
      title: ex.title,
      summaryVi: ex.summaryVi,
      estimatedMinutes: ex.estimatedMinutes,
      audioUrl: ex.audioUrl || `/api/tts/exercise/${ex.id}`,
      content: safeJson(ex.contentJson, {}),
      createdAt: ex.createdAt,
      completed: Boolean(quizSub),
      latestScore: quizSub?.scoreVstep ?? null,
      latestCefr: quizSub?.cefrLevel ?? null,
      dictationCount: dictSubs.length,
      attemptCount: attempt.count,
      lastAttemptAt: attempt.lastAt,
    };
  });

  return c.json({ exam: track, items });
});

const listeningSubmitSchema = z.object({
  exerciseId: z.string().min(1),
  mode: z.enum(["practice", "vlu_exam", "aptis_exam"]).default("practice"),
  answers: z.record(z.string(), z.number()),
  durationSec: z.number().int().min(0).default(0),
  autoSaveMistakes: z.boolean().default(true),
});

router.post("/practice/listening-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = listeningSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu nộp bài Listening không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const [ex] = await db.select().from(exercises).where(eq(exercises.id, d.exerciseId));
  if (!ex) return c.json({ error: "Không tìm thấy bài Listening" }, 404);

  const { track } = await getActiveExamTrack(ex.examId);
  const attemptMap = await getAttemptMap();
  const firstAttempt = attemptOf(attemptMap, ex.id).count === 0;

  const content = safeJson<{
    questions?: Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      explainEn: string;
      explainVi: string;
    }>;
  }>(ex.contentJson, {});

  const questions = content.questions ?? [];
  let correctCount = 0;
  const missed: typeof questions = [];

  for (const q of questions) {
    if (d.answers[q.id] === q.correctIndex) {
      correctCount += 1;
    } else {
      missed.push(q);
    }
  }

  const total = Math.max(1, questions.length);
  const { score: scoreVstep, cefrLevel } = computeQuizScoreForExam(
    correctCount,
    total,
    track,
    "listening"
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const subId = `sub-list-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: ex.id,
    dayNumber: track.currentDay,
    slot: ex.slot === "morning" ? "morning" : "afternoon",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({ mode: d.mode, answers: d.answers, firstAttempt }),
    audioUrl: null,
    scoreVstep,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  if (d.autoSaveMistakes && missed.length > 0) {
    const emptyCard = createEmptyCard(now);
    for (const q of missed) {
      const revId = `rev-lq-${crypto
        .createHash("sha1")
        .update(`${ex.id}:${q.id}`)
        .digest("hex")
        .slice(0, 10)}`;
      await db
        .insert(reviewItems)
        .values({
          id: revId,
          itemType: "mistake",
          skill: "listening",
          grammarCode: null,
          frontJson: JSON.stringify({
            label: `Listening (${track.name} · ${ex.accent ?? "Mix"})`,
            prompt: q.prompt,
            sourceExerciseId: ex.id,
          }),
          backJson: JSON.stringify({
            answer: q.options[q.correctIndex] ?? "",
            en: q.explainEn,
            vi: q.explainVi,
          }),
          fsrsStateJson: JSON.stringify(emptyCard),
          nextReviewAt: nowIso,
          createdAt: nowIso,
        })
        .onConflictDoNothing();
    }
  }

  // Chỉ lần nghe ĐẦU TIÊN ở chế độ thi (giới hạn lượt nghe, không tua) mới tính vào điểm ước tính
  const examLikeMode = d.mode === "aptis_exam" || d.mode === "vlu_exam";
  const countedInEstimate = firstAttempt && examLikeMode && questions.length > 0;
  if (countedInEstimate) {
    await db
      .update(examTracks)
      .set({
        estListening: blendEstimate(
          track.estListening,
          scoreVstep,
          questions.length,
          track.scaleMax
        ),
        updatedAt: nowIso,
      })
      .where(eq(examTracks.id, track.id));
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: ex.slot === "morning" ? "morning" : "afternoon",
  });

  return c.json({
    ok: true,
    submissionId: subId,
    correctCount,
    totalCount: questions.length,
    scoreVstep,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(scoreVstep, track, "listening"),
    savedMistakesCount: d.autoSaveMistakes ? missed.length : 0,
    firstAttempt,
    countedInEstimate,
  });
});

const dictationCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  accuracyPct: z.number().min(0).max(100),
  endingSlips: z.number().int().min(0).default(0),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/dictation-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = dictationCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu dictation không hợp lệ" }, 400);
  }

  const nowIso = new Date().toISOString();
  const { track } = await getActiveExamTrack();
  const { score, cefrLevel } = computeQuizScoreForExam(
    parsed.data.accuracyPct,
    100,
    track,
    "listening"
  );

  await db.insert(submissions).values({
    id: `sub-dict-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: parsed.data.exerciseId,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "dictation",
      accuracyPct: parsed.data.accuracyPct,
      endingSlips: parsed.data.endingSlips,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: parsed.data.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  return c.json({ ok: true });
});

export default router;
