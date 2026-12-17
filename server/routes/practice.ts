import { Hono } from "hono";
import { and, asc, desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { z } from "zod";
import { db } from "../db/client";
import {
  examTracks,
  exercises,
  grammarErrorLogs,
  reviewItems,
  submissions,
} from "../db/schema";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import {
  attemptOf,
  getAttemptMap,
  getVocabPool,
  matchingSetAttemptKey,
} from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import {
  blendEstimate,
  computeQuizScoreForExam,
  formatExamScoreFull,
} from "../../src/lib/examUtils";

const router = new Hono();
const scheduler = fsrs();

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatIntervalVi(nextDate: Date, now: Date): string {
  const diffMin = Math.max(1, Math.round((nextDate.getTime() - now.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút nữa`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ nữa`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} ngày nữa`;
}

// 1. Lấy dữ liệu Từ vựng & Ngữ pháp theo kỳ thi đang active (kèm số lần đã làm từng bài/bộ)
router.get("/practice/vocab-grammar", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const attemptMap = await getAttemptMap();

  const allVocab = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "vocab"))
    .orderBy(asc(exercises.createdAt), asc(exercises.id));

  const allGrammar = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "grammar"))
    .orderBy(asc(exercises.createdAt), asc(exercises.id));

  const trackVocab = allVocab.filter((e) => e.examId === track.id);
  const trackGrammar = allGrammar.filter((e) => e.examId === track.id);

  const vocabExercises = trackVocab.length > 0 ? trackVocab : allVocab;
  const grammarExercises = trackGrammar.length > 0 ? trackGrammar : allGrammar;

  const savedReviews = await db
    .select()
    .from(reviewItems)
    .orderBy(desc(reviewItems.createdAt));

  return c.json({
    exam: track,
    currentDay: track.currentDay,
    vocabExercises: vocabExercises.map((e) => {
      const content = safeJson<{ matchingSets?: Array<{ taskTitle: string }> }>(
        e.contentJson,
        {}
      );
      const attempt = attemptOf(attemptMap, e.id);
      return {
        ...e,
        content: safeJson(e.contentJson, {}),
        attemptCount: attempt.count,
        lastAttemptAt: attempt.lastAt,
        attemptedSetTitles: (content.matchingSets ?? [])
          .map((s) => s.taskTitle)
          .filter((t) => attemptOf(attemptMap, matchingSetAttemptKey(e.id, t)).count > 0),
      };
    }),
    grammarExercises: grammarExercises.map((e) => {
      const attempt = attemptOf(attemptMap, e.id);
      return {
        ...e,
        content: safeJson(e.contentJson, {}),
        attemptCount: attempt.count,
        lastAttemptAt: attempt.lastAt,
      };
    }),
    savedVocabCount: savedReviews.filter(
      (r) => r.itemType === "vocab" || r.itemType === "upgrade"
    ).length,
  });
});

// 1b. Từ mới hôm nay: lấy các từ CHƯA học trong kho từ vựng (theo thứ tự gói) + từ vừa học 7 ngày qua
router.get("/practice/new-words", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const limit = Math.max(0, Math.min(40, Number(c.req.query("limit") ?? 10) || 0));

  const pool = await getVocabPool(track.id);
  const weekAgoIso = new Date(Date.now() - 7 * 86400000).toISOString();
  const recent = pool.learned
    .filter((w) => w.learnedAt >= weekAgoIso)
    .sort((a, b) => b.learnedAt.localeCompare(a.learnedAt))
    .slice(0, 80);

  return c.json({
    batch: pool.fresh.slice(0, limit),
    freshTotal: pool.fresh.length,
    learnedTotal: pool.learned.length,
    recent,
  });
});

// 2. Chấm độ nhớ FSRS (Kho chung xuyên suốt mọi kỳ thi)
const fsrsRateSchema = z.object({
  cardKey: z.string().min(1),
  itemType: z.enum(["vocab", "grammar", "upgrade", "mistake"]).default("vocab"),
  skill: z.string().default("vocab"),
  grammarCode: z.string().nullable().optional(),
  frontLabel: z.string().min(1),
  frontPrompt: z.string().min(1),
  backAnswer: z.string().min(1),
  backEn: z.string().min(1),
  backVi: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  // Giữ để tương thích ngược — phút học nay do đồng hồ học phía trình duyệt đo
  addMinutes: z.number().int().min(0).max(30).default(0),
});

router.post("/practice/fsrs-rate", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = fsrsRateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu chấm FSRS không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const id = `fsrs-${crypto.createHash("sha1").update(d.cardKey).digest("hex").slice(0, 12)}`;

  const [existing] = await db.select().from(reviewItems).where(eq(reviewItems.id, id));
  const baseCard: Card = existing
    ? (() => {
        const raw = safeJson<Record<string, unknown>>(existing.fsrsStateJson, {});
        return {
          ...createEmptyCard(now),
          ...raw,
          due: raw.due ? new Date(String(raw.due)) : now,
          last_review: raw.last_review ? new Date(String(raw.last_review)) : undefined,
        } as Card;
      })()
    : createEmptyCard(now);

  const ratingMap = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  } as const;

  const outcome = scheduler.repeat(baseCard, now)[ratingMap[d.rating]];
  const nextCard = outcome.card;
  const nextReviewIso = nextCard.due.toISOString();

  if (existing) {
    await db
      .update(reviewItems)
      .set({
        fsrsStateJson: JSON.stringify(nextCard),
        nextReviewAt: nextReviewIso,
      })
      .where(eq(reviewItems.id, id));
  } else {
    await db.insert(reviewItems).values({
      id,
      itemType: d.itemType,
      skill: d.skill,
      grammarCode: d.grammarCode ?? null,
      frontJson: JSON.stringify({ label: d.frontLabel, prompt: d.frontPrompt }),
      backJson: JSON.stringify({ answer: d.backAnswer, en: d.backEn, vi: d.backVi }),
      fsrsStateJson: JSON.stringify(nextCard),
      nextReviewAt: nextReviewIso,
      createdAt: now.toISOString(),
    });
  }

  return c.json({
    ok: true,
    id,
    nextReviewAt: nextReviewIso,
    nextLabelVi: formatIntervalVi(nextCard.due, now),
  });
});

// 3. Lưu nhanh 1 thẻ vào Kho Luyện Lại FSRS chung
const saveCardSchema = z.object({
  itemType: z.enum(["vocab", "grammar", "upgrade", "mistake"]),
  skill: z.string().default("reading"),
  grammarCode: z.string().nullable().optional(),
  frontLabel: z.string().min(1),
  frontPrompt: z.string().min(1),
  backAnswer: z.string().min(1),
  backEn: z.string().min(1),
  backVi: z.string().min(1),
  sourceExerciseId: z.string().optional(),
});

router.post("/practice/save-card", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = saveCardSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu thẻ không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const key = `${d.itemType}:${d.frontPrompt.toLowerCase().trim()}`;
  const id = `card-${crypto.createHash("sha1").update(key).digest("hex").slice(0, 12)}`;

  await db
    .insert(reviewItems)
    .values({
      id,
      itemType: d.itemType,
      skill: d.skill,
      grammarCode: d.grammarCode ?? null,
      frontJson: JSON.stringify({
        label: d.frontLabel,
        prompt: d.frontPrompt,
        sourceExerciseId: d.sourceExerciseId ?? null,
      }),
      backJson: JSON.stringify({
        answer: d.backAnswer,
        en: d.backEn,
        vi: d.backVi,
      }),
      fsrsStateJson: JSON.stringify(createEmptyCard(now)),
      nextReviewAt: now.toISOString(),
      createdAt: now.toISOString(),
    })
    .onConflictDoNothing();

  return c.json({ ok: true, id });
});

// 3b. Hoàn thành bài Aptis Core Vocab Matching (5 chọn 10)
const vocabMatchingCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  taskTitle: z.string().default("Aptis Core Vocab Matching"),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  missedPairs: z
    .array(
      z.object({
        prompt: z.string(),
        correctWord: z.string(),
        explainEn: z.string(),
        explainVi: z.string(),
      })
    )
    .default([]),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/vocab-matching-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = vocabMatchingCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu Matching không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const nowIso = now.toISOString();
  const { track } = await getActiveExamTrack();

  // Chỉ lần làm ĐẦU TIÊN của mỗi bộ mới được tính vào điểm Core ước tính
  const attemptMap = await getAttemptMap();
  const firstAttempt =
    attemptOf(attemptMap, matchingSetAttemptKey(d.exerciseId, d.taskTitle)).count === 0;

  const { score, cefrLevel } = computeQuizScoreForExam(
    d.correctCount,
    d.totalCount,
    track,
    "vocab"
  );
  const subId = `sub-vmatch-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: d.exerciseId,
    dayNumber: track.currentDay,
    slot: "morning",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "vocab_matching",
      taskTitle: d.taskTitle,
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = firstAttempt && track.examFamily === "aptis";
  if (countedInEstimate) {
    await db
      .update(examTracks)
      .set({
        estCore: blendEstimate(track.estCore, score, d.totalCount, track.scaleMax),
        updatedAt: nowIso,
      })
      .where(eq(examTracks.id, track.id));
  }

  const emptyCard = createEmptyCard(now);
  for (const miss of d.missedPairs) {
    const revId = `rev-vm-${crypto
      .createHash("sha1")
      .update(`${miss.prompt}:${miss.correctWord}`)
      .digest("hex")
      .slice(0, 10)}`;
    await db
      .insert(reviewItems)
      .values({
        id: revId,
        itemType: "vocab",
        skill: "vocab",
        grammarCode: null,
        frontJson: JSON.stringify({
          label: "Aptis Core Vocab Matching",
          prompt: miss.prompt,
          sourceExerciseId: d.exerciseId,
        }),
        backJson: JSON.stringify({
          answer: miss.correctWord,
          en: miss.explainEn,
          vi: miss.explainVi,
        }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: nowIso,
        createdAt: nowIso,
      })
      .onConflictDoNothing();
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "morning",
  });

  return c.json({
    ok: true,
    submissionId: subId,
    score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, "vocab"),
    savedMistakesCount: d.missedPairs.length,
    firstAttempt,
    countedInEstimate,
  });
});

// 4. Hoàn thành phiên ngữ pháp: "clinic" (sửa lỗi câu) hoặc "mcq" (trắc nghiệm Core A/B/C)
const grammarCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  kind: z.enum(["clinic", "mcq"]).default("clinic"),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  missedItems: z
    .array(
      z.object({
        code: z.string(),
        wrong: z.string(),
        fixed: z.string(),
        explainEn: z.string(),
        explainVi: z.string(),
      })
    )
    .default([]),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/grammar-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = grammarCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu ngữ pháp không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const nowIso = now.toISOString();
  const { track } = await getActiveExamTrack();

  const attemptMap = await getAttemptMap();
  const firstAttempt = attemptOf(attemptMap, d.exerciseId).count === 0;

  const { score, cefrLevel } = computeQuizScoreForExam(
    d.correctCount,
    d.totalCount,
    track,
    "grammar"
  );
  const subId = `sub-gram-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: d.exerciseId,
    dayNumber: track.currentDay,
    slot: "morning",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: d.kind === "mcq" ? "core_mcq" : "grammar_clinic",
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      missedCodes: d.missedItems.map((m) => m.code),
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  // Trắc nghiệm Core: chỉ lần đầu mới cập nhật điểm Core ước tính.
  // Câu sai đã được lưu thẻ FSRS ngay khi chọn, và KHÔNG ghi vào "lỗi cá nhân"
  // (lỗi cá nhân chỉ lấy từ bài viết/nói và bài sửa lỗi câu).
  const countedInEstimate = d.kind === "mcq" && firstAttempt && track.examFamily === "aptis";
  if (countedInEstimate) {
    await db
      .update(examTracks)
      .set({
        estCore: blendEstimate(track.estCore, score, d.totalCount, track.scaleMax),
        updatedAt: nowIso,
      })
      .where(eq(examTracks.id, track.id));
  }

  if (d.kind === "clinic") {
    const emptyCard = createEmptyCard(now);
    for (const miss of d.missedItems) {
      await db.insert(grammarErrorLogs).values({
        id: `err-${crypto.randomBytes(4).toString("hex")}`,
        code: miss.code,
        submissionId: subId,
        wrongSentence: miss.wrong,
        fixedSentence: miss.fixed,
        noteEn: miss.explainEn,
        noteVi: miss.explainVi,
        resolved: 0,
        createdAt: nowIso,
      });

      const revId = `rev-gram-${crypto
        .createHash("sha1")
        .update(miss.wrong)
        .digest("hex")
        .slice(0, 10)}`;
      await db
        .insert(reviewItems)
        .values({
          id: revId,
          itemType: "grammar",
          skill: "grammar",
          grammarCode: miss.code,
          frontJson: JSON.stringify({ label: `Sửa lỗi ${miss.code}`, prompt: miss.wrong }),
          backJson: JSON.stringify({
            answer: miss.fixed,
            en: miss.explainEn,
            vi: miss.explainVi,
          }),
          fsrsStateJson: JSON.stringify(emptyCard),
          nextReviewAt: nowIso,
          createdAt: nowIso,
        })
        .onConflictDoNothing();
    }
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "morning",
  });

  return c.json({
    ok: true,
    submissionId: subId,
    scoreVstep: score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, "grammar"),
    loggedMistakes: d.kind === "clinic" ? d.missedItems.length : 0,
    firstAttempt,
    countedInEstimate,
  });
});

// 5. Lấy danh sách bài Đọc hiểu theo kỳ thi đang active
router.get("/practice/reading", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const attemptMap = await getAttemptMap();

  const readingRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "reading"))
    .orderBy(desc(exercises.createdAt));

  const nonDiag = readingRows.filter((r) => r.slot !== "diagnostic");
  const trackPassages = nonDiag.filter((r) => r.examId === track.id);
  const passages = trackPassages.length > 0 ? trackPassages : nonDiag;

  const allSubs = await db
    .select()
    .from(submissions)
    .orderBy(desc(submissions.createdAt));

  const allReviews = await db
    .select()
    .from(reviewItems)
    .where(eq(reviewItems.skill, "reading"));

  const result = passages.map((ex) => {
    const exSubs = allSubs.filter((s) => s.exerciseId === ex.id);
    const attemptSubs = exSubs.filter(
      (s) =>
        s.slot !== "bonus" ||
        safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode !== "reread"
    );
    const rereadSubs = exSubs.filter(
      (s) => safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode === "reread"
    );
    const latestAttempt = attemptSubs[0] ?? null;

    const savedWords = allReviews
      .map((r) => ({
        id: r.id,
        front: safeJson<{
          label?: string;
          prompt?: string;
          sourceExerciseId?: string | null;
        }>(r.frontJson, {}),
        back: safeJson<{ answer?: string; en?: string; vi?: string }>(r.backJson, {}),
      }))
      .filter((r) => r.front.sourceExerciseId === ex.id);

    const rawAttemptAns = latestAttempt
      ? safeJson<Record<string, unknown>>(latestAttempt.userAnswerJson, {})
      : null;

    const latestAnswers =
      rawAttemptAns && typeof rawAttemptAns.answers === "object" && rawAttemptAns.answers !== null
        ? (rawAttemptAns.answers as Record<string, number>)
        : (rawAttemptAns as Record<string, number> | null);

    const attempt = attemptOf(attemptMap, ex.id);

    return {
      id: ex.id,
      examId: ex.examId,
      dayNumber: ex.dayNumber,
      slot: ex.slot,
      skill: ex.skill,
      part: ex.part,
      level: ex.level,
      title: ex.title,
      summaryVi: ex.summaryVi,
      estimatedMinutes: ex.estimatedMinutes,
      content: safeJson(ex.contentJson, {}),
      createdAt: ex.createdAt,
      completed: Boolean(latestAttempt),
      latestScore: latestAttempt?.scoreVstep ?? null,
      latestCefr: latestAttempt?.cefrLevel ?? null,
      latestAnswers,
      lastCompletedAt: latestAttempt?.createdAt ?? null,
      rereadCount: rereadSubs.length,
      lastRereadAt: rereadSubs[0]?.createdAt ?? null,
      attemptCount: attempt.count,
      lastAttemptAt: attempt.lastAt,
      savedWords,
    };
  });

  return c.json({ exam: track, passages: result });
});

// 6. Nộp bài Đọc hiểu (hỗ trợ cả Trắc nghiệm/Matching + Aptis Part 2 Sentence Ordering)
const readingSubmitSchema = z.object({
  exerciseId: z.string().min(1),
  answers: z.record(z.string(), z.number()),
  orderedIds: z.array(z.string()).optional(),
  durationSec: z.number().int().min(0).default(0),
  autoSaveMistakes: z.boolean().default(true),
  // true nếu đã mở bản dịch đoạn văn trong lúc làm → không tính vào điểm ước tính
  assisted: z.boolean().default(false),
});

router.post("/practice/reading-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = readingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu nộp bài đọc không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const [ex] = await db.select().from(exercises).where(eq(exercises.id, d.exerciseId));
  if (!ex) return c.json({ error: "Không tìm thấy bài đọc" }, 404);

  const { track } = await getActiveExamTrack(ex.examId);
  const attemptMap = await getAttemptMap();
  const firstAttempt = attemptOf(attemptMap, ex.id).count === 0;

  const content = safeJson<{
    orderingTask?: {
      correctOrder: string[];
    };
    questions?: Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      evidence: string;
      explainEn: string;
      explainVi: string;
    }>;
  }>(ex.contentJson, {});

  const questions = content.questions ?? [];
  let correctCount = 0;
  let totalCount = questions.length;
  const missedQuestions: typeof questions = [];

  for (const q of questions) {
    if (d.answers[q.id] === q.correctIndex) {
      correctCount += 1;
    } else {
      missedQuestions.push(q);
    }
  }

  let orderingCorrect = 0;
  let orderingTotal = 0;
  if (content.orderingTask && d.orderedIds && d.orderedIds.length > 0) {
    const expected = content.orderingTask.correctOrder;
    orderingTotal = expected.length;
    totalCount += orderingTotal;
    expected.forEach((expectedId, idx) => {
      if (d.orderedIds?.[idx] === expectedId) {
        orderingCorrect += 1;
        correctCount += 1;
      }
    });
  }

  const { score: scoreVstep, cefrLevel } = computeQuizScoreForExam(
    correctCount,
    Math.max(1, totalCount),
    track,
    "reading"
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const subId = `sub-read-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: ex.id,
    dayNumber: track.currentDay,
    slot: ex.slot === "afternoon" ? "afternoon" : "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "practice",
      answers: d.answers,
      ...(d.orderedIds ? { orderedIds: d.orderedIds } : {}),
      assisted: d.assisted,
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  // Chỉ lần đầu + không mở bản dịch mới được tính vào điểm Reading ước tính
  const countedInEstimate = firstAttempt && !d.assisted && totalCount > 0;
  if (countedInEstimate) {
    await db
      .update(examTracks)
      .set({
        estReading: blendEstimate(track.estReading, scoreVstep, totalCount, track.scaleMax),
        updatedAt: nowIso,
      })
      .where(eq(examTracks.id, track.id));
  }

  if (d.autoSaveMistakes && missedQuestions.length > 0) {
    const emptyCard = createEmptyCard(now);
    for (const q of missedQuestions) {
      const revId = `rev-rq-${crypto
        .createHash("sha1")
        .update(`${ex.id}:${q.id}`)
        .digest("hex")
        .slice(0, 10)}`;
      await db
        .insert(reviewItems)
        .values({
          id: revId,
          itemType: "mistake",
          skill: "reading",
          grammarCode: null,
          frontJson: JSON.stringify({
            label: `Đọc hiểu (${track.name}) · ${ex.title}`,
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

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "afternoon",
    forceBonusOnAlreadyDone: true,
  });

  return c.json({
    ok: true,
    submissionId: subId,
    correctCount,
    totalCount,
    orderingCorrect,
    orderingTotal,
    scoreVstep,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(scoreVstep, track, "reading"),
    savedMistakesCount: d.autoSaveMistakes ? missedQuestions.length : 0,
    firstAttempt,
    countedInEstimate,
  });
});

// 7. Ghi nhận 1 lần Đọc lại bài cũ để ôn từ vựng trong ngữ cảnh
router.post("/practice/reading-reread", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const exerciseId = String(body?.exerciseId || "");
  if (!exerciseId) return c.json({ error: "Thiếu exerciseId" }, 400);

  const nowIso = new Date().toISOString();
  const { track } = await getActiveExamTrack();

  await db.insert(submissions).values({
    id: `sub-reread-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "reread",
      recalledCount: Number(body?.recalledCount ?? 0),
    }),
    audioUrl: null,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec: Math.max(0, Number(body?.durationSec ?? 0) || 0),
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  return c.json({ ok: true });
});

// 8. Lưu kết quả Phòng thi thử (Core / Reading / Listening) hoặc đề thi thử CHÍNH THỨC
//    "fresh" = chưa từng gặp các bài trong đề → mới được cập nhật điểm ước tính.
const mockResultSchema = z.object({
  paper: z.enum(["core", "reading", "listening"]),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  sourceExerciseIds: z.array(z.string().min(1)).default([]),
  durationSec: z.number().int().min(0).default(0),
  // Đề thi thử chính thức (VD: bản PDF của British Council) tự chấm theo đáp án
  official: z.boolean().default(false),
  testName: z.string().max(120).optional(),
  detail: z.record(z.string(), z.unknown()).optional(),
});

router.post("/practice/mock-result", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = mockResultSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu kết quả thi thử không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const d = parsed.data;
  if (d.correctCount > d.totalCount) {
    return c.json({ error: "Số câu đúng không thể lớn hơn tổng số câu" }, 400);
  }

  const { track } = await getActiveExamTrack();
  const attemptMap = await getAttemptMap();
  const sourceIds = Array.from(new Set(d.sourceExerciseIds));
  const seenBefore = sourceIds.some((id) => attemptOf(attemptMap, id).count > 0);
  const fresh = d.official ? true : sourceIds.length > 0 && !seenBefore;

  const skill = d.paper === "core" ? "grammar" : d.paper;
  const { score, cefrLevel } = computeQuizScoreForExam(d.correctCount, d.totalCount, track, skill);

  const nowIso = new Date().toISOString();
  const subId = `sub-mock-${crypto.randomBytes(4).toString("hex")}`;
  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: d.official ? `official-${d.paper}` : `mock-${d.paper}`,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "mock",
      paper: d.paper,
      official: d.official,
      testName: d.testName ?? null,
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      fresh,
      sourceExerciseIds: sourceIds,
      detail: d.detail ?? null,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = fresh && (d.paper !== "core" || track.examFamily === "aptis");
  if (countedInEstimate) {
    // Đề chính thức đủ dài là nguồn đáng tin nhất → trọng số tối đa
    const itemsForWeight = d.official ? Math.max(30, d.totalCount) : d.totalCount;
    const blend = (current: number) =>
      blendEstimate(current, score, itemsForWeight, track.scaleMax);
    const patch =
      d.paper === "core"
        ? { estCore: blend(track.estCore) }
        : d.paper === "reading"
          ? { estReading: blend(track.estReading) }
          : { estListening: blend(track.estListening) };
    await db
      .update(examTracks)
      .set({ ...patch, updatedAt: nowIso })
      .where(eq(examTracks.id, track.id));
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    addBonus: true,
  });

  return c.json({
    ok: true,
    submissionId: subId,
    score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, skill),
    fresh,
    countedInEstimate,
  });
});

router.get("/practice/mock-results", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const rows = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.examId, track.id), eq(submissions.slot, "bonus")))
    .orderBy(desc(submissions.createdAt));

  const results = rows
    .map((r) => ({ row: r, ans: safeJson<Record<string, unknown>>(r.userAnswerJson, {}) }))
    .filter(({ ans }) => ans.mode === "mock")
    .slice(0, 40)
    .map(({ row, ans }) => ({
      id: row.id,
      paper: String(ans.paper ?? ""),
      official: Boolean(ans.official),
      testName: typeof ans.testName === "string" ? ans.testName : null,
      correctCount: Number(ans.correctCount ?? 0),
      totalCount: Number(ans.totalCount ?? 0),
      fresh: Boolean(ans.fresh),
      score: row.scoreVstep,
      cefrLevel: row.cefrLevel,
      durationSec: row.durationSec,
      createdAt: row.createdAt,
    }));

  return c.json({ exam: track, results });
});

export default router;
