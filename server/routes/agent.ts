import { Hono } from "hono";
import { and, asc, desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { createEmptyCard } from "ts-fsrs";
import { z } from "zod";
import { db } from "../db/client";
import {
  coachNotes,
  examDailyPlans,
  examTracks,
  exercises,
  grammarErrorLogs,
  reviewItems,
  submissions,
} from "../db/schema";
import { getActiveExamTrack, mapExamTrackRow } from "../db/examHelpers";
import { computeContentStock, getAttemptMap } from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import { resolveLocalRecordingPath } from "./speaking";
import { formatExamScoreFull, getExamCefrBadge } from "../../src/lib/examUtils";

const agent = new Hono();

// Bảo vệ toàn bộ /api/agent/* bằng AGENT_SECRET
agent.use("*", async (c, next) => {
  const expected = process.env.AGENT_SECRET || "vstep-local-secret-change-in-prod";
  const provided = c.req.header("x-agent-secret");
  if (!provided || provided !== expected) {
    return c.json({ error: "Unauthorized: thiếu hoặc sai x-agent-secret" }, 401);
  }
  await seedDatabaseIfEmpty();
  await next();
});

agent.get("/status", async (c) => {
  const { profile, track } = await getActiveExamTrack(c.req.query("examId"));
  const allTracks = await db.select().from(examTracks).orderBy(asc(examTracks.sortOrder));

  const pending = await db
    .select()
    .from(submissions)
    .where(eq(submissions.status, "pending_grading"))
    .orderBy(desc(submissions.createdAt));

  const [todayPlan] = await db
    .select()
    .from(examDailyPlans)
    .where(
      and(
        eq(examDailyPlans.examId, track.id),
        eq(examDailyPlans.dayNumber, track.currentDay)
      )
    );

  const errors = await db
    .select()
    .from(grammarErrorLogs)
    .where(eq(grammarErrorLogs.resolved, 0));

  const errorCounts: Record<string, number> = {};
  for (const e of errors) {
    errorCounts[e.code] = (errorCounts[e.code] ?? 0) + 1;
  }

  // Kho bài còn MỚI (chưa làm) theo kỹ năng → biết cần tạo thêm bài gì cho tuần tới
  const contentStock = await computeContentStock(track.id, await getAttemptMap());

  return c.json({
    activeExam: track,
    examTracks: allTracks.map(mapExamTrackRow),
    profile,
    todayPlan,
    pendingCount: pending.length,
    pendingIds: pending.map((p) => ({ id: p.id, examId: p.examId, exerciseId: p.exerciseId })),
    grammarErrorCounts: errorCounts,
    contentStock,
  });
});

agent.get("/submissions/pending", async (c) => {
  const pending = await db
    .select()
    .from(submissions)
    .where(eq(submissions.status, "pending_grading"))
    .orderBy(desc(submissions.createdAt));

  const allEx = await db.select().from(exercises);
  const exMap = new Map(allEx.map((e) => [e.id, e]));

  const allTracks = await db.select().from(examTracks);
  const trackMap = new Map(allTracks.map((t) => [t.id, mapExamTrackRow(t)]));

  return c.json({
    submissions: pending.map((s) => {
      const ex = exMap.get(s.exerciseId);
      const tr = trackMap.get(s.examId || ex?.examId || "aptis");
      return {
        id: s.id,
        examId: s.examId || ex?.examId || "aptis",
        examName: tr?.name ?? "Aptis ESOL",
        examFamily: tr?.examFamily ?? "aptis",
        scaleMax: tr?.scaleMax ?? 50,
        targetLabel: tr?.targetLabel ?? "CEFR B2",
        exerciseId: s.exerciseId,
        exerciseTitle: ex?.title ?? s.exerciseId,
        exerciseSkill: ex?.skill,
        exercisePart: ex?.part,
        exerciseContent: ex ? JSON.parse(ex.contentJson) : null,
        dayNumber: s.dayNumber,
        slot: s.slot,
        userAnswer: JSON.parse(s.userAnswerJson),
        audioUrl: s.audioUrl,
        localAudioPath: resolveLocalRecordingPath(s.audioUrl),
        durationSec: s.durationSec,
        createdAt: s.createdAt,
      };
    }),
  });
});

const pushExerciseSchema = z.object({
  id: z.string().optional(),
  examId: z.string().optional(),
  dayNumber: z.number().int().min(0).max(365).nullable().optional(),
  slot: z.enum(["morning", "afternoon", "evening", "diagnostic", "bonus"]),
  skill: z.enum(["vocab", "grammar", "listening", "reading", "writing", "speaking"]),
  part: z.string().min(1),
  level: z.enum(["A2", "B1", "B2", "C1"]).default("B2"),
  accent: z.enum(["US", "UK", "AU"]).nullable().optional(),
  title: z.string().min(1),
  summaryVi: z.string().min(1),
  estimatedMinutes: z.number().int().min(1).max(90).default(10),
  content: z.record(z.string(), z.unknown()),
  audioUrl: z.string().nullable().optional(),
});

agent.post("/exercises", async (c) => {
  const body = await c.req.json();
  const parsed = pushExerciseSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Schema đề không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const { track } = await getActiveExamTrack(parsed.data.examId);
  const now = new Date().toISOString();
  const id = parsed.data.id || `ex-${track.id}-${crypto.randomBytes(3).toString("hex")}`;

  await db
    .insert(exercises)
    .values({
      id,
      examId: track.id,
      dayNumber: parsed.data.dayNumber ?? null,
      slot: parsed.data.slot,
      skill: parsed.data.skill,
      part: parsed.data.part,
      level: parsed.data.level,
      accent: parsed.data.accent ?? null,
      title: parsed.data.title,
      summaryVi: parsed.data.summaryVi,
      estimatedMinutes: parsed.data.estimatedMinutes,
      contentJson: JSON.stringify(parsed.data.content),
      audioUrl: parsed.data.audioUrl ?? null,
      source: "antigravity",
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: exercises.id,
      set: {
        examId: track.id,
        title: parsed.data.title,
        summaryVi: parsed.data.summaryVi,
        contentJson: JSON.stringify(parsed.data.content),
        audioUrl: parsed.data.audioUrl ?? null,
      },
    });

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: id,
    submissionId: null,
    titleVi: `Đề mới (${track.name}): ${parsed.data.title}`,
    summaryEn: `Added a new ${parsed.data.level} ${parsed.data.skill} drill for ${track.name} (${parsed.data.estimatedMinutes}m).`,
    summaryVi: `Antigravity vừa đẩy đề ${track.name} · ${parsed.data.skill} (${parsed.data.level}, ${parsed.data.estimatedMinutes}p): ${parsed.data.summaryVi}`,
    detailEn: `Exercise ID: ${id} (${track.name}). Ready to practice immediately on the web.`,
    detailVi: `Mã đề: ${id} (${track.name}). Bạn có thể mở và luyện ngay trên khung chính.`,
    badge: `Đề ${track.name}`,
    createdAt: now,
  });

  return c.json({ ok: true, id, examId: track.id });
});

const gradeSchema = z.object({
  submissionId: z.string().min(1),
  score: z.number().min(0).max(1000).optional(),
  scoreVstep: z.number().min(0).max(1000).optional(),
  cefrLevel: z.string().optional(),
  summaryEn: z.string().min(1),
  summaryVi: z.string().min(1),
  detailEn: z.string().optional(),
  detailVi: z.string().optional(),
  criteria: z.record(z.string(), z.number()).optional(),
  grammarErrors: z
    .array(
      z.object({
        code: z.enum([
          "G01",
          "G02",
          "G03",
          "G04",
          "G05",
          "G06",
          "G07",
          "G08",
          "G09",
          "G10",
          "G11",
        ]),
        wrong: z.string(),
        right: z.string(),
        noteEn: z.string(),
        noteVi: z.string(),
      })
    )
    .optional(),
  upgrades: z
    .array(
      z.object({
        a2: z.string(),
        b2: z.string(),
        noteEn: z.string(),
        noteVi: z.string(),
      })
    )
    .optional(),
  modelAnswerB2: z.string().optional(),
  updateSkillEstimates: z
    .object({
      estListening: z.number().min(0).max(1000).optional(),
      estReading: z.number().min(0).max(1000).optional(),
      estWriting: z.number().min(0).max(1000).optional(),
      estSpeaking: z.number().min(0).max(1000).optional(),
      estCore: z.number().min(0).max(1000).optional(),
    })
    .optional(),
});

agent.post("/grade", async (c) => {
  const body = await c.req.json();
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Payload chấm điểm không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const data = parsed.data;
  const numericScore = data.score ?? data.scoreVstep;
  if (numericScore === undefined) {
    return c.json({ error: "Cần truyền score (hoặc scoreVstep)" }, 400);
  }

  const [sub] = await db.select().from(submissions).where(eq(submissions.id, data.submissionId));
  if (!sub) {
    return c.json({ error: "Không tìm thấy submission" }, 404);
  }

  const { track } = await getActiveExamTrack(sub.examId);
  const computedCefr =
    data.cefrLevel ?? getExamCefrBadge(numericScore, track.examFamily) ?? undefined;

  const now = new Date().toISOString();
  const gradingPayload = {
    summaryEn: data.summaryEn,
    summaryVi: data.summaryVi,
    detailEn: data.detailEn ?? data.summaryEn,
    detailVi: data.detailVi ?? data.summaryVi,
    cefrLevel: computedCefr,
    criteria: data.criteria,
    grammarCodes: data.grammarErrors?.map((g) => g.code) ?? [],
    inlineDiffs: data.grammarErrors ?? [],
    upgrades: data.upgrades ?? [],
    modelAnswerB2: data.modelAnswerB2,
  };

  await db
    .update(submissions)
    .set({
      status: "graded",
      scoreVstep: numericScore,
      cefrLevel: computedCefr ?? null,
      gradingJson: JSON.stringify(gradingPayload),
      gradedAt: now,
    })
    .where(eq(submissions.id, data.submissionId));

  const emptyCard = createEmptyCard(new Date());

  // Tự động ghi nhận lỗi ngữ pháp G01-G10 và tạo thẻ Luyện lại (FSRS dùng chung mọi kỳ thi)
  if (data.grammarErrors && data.grammarErrors.length > 0) {
    for (const err of data.grammarErrors) {
      await db.insert(grammarErrorLogs).values({
        id: `err-${crypto.randomBytes(4).toString("hex")}`,
        code: err.code,
        submissionId: data.submissionId,
        wrongSentence: err.wrong,
        fixedSentence: err.right,
        noteEn: err.noteEn,
        noteVi: err.noteVi,
        resolved: 0,
        createdAt: now,
      });

      await db.insert(reviewItems).values({
        id: `rev-${crypto.randomBytes(4).toString("hex")}`,
        itemType: "grammar",
        skill: "grammar",
        grammarCode: err.code,
        frontJson: JSON.stringify({ label: `Sửa lỗi ${err.code}`, prompt: err.wrong }),
        backJson: JSON.stringify({ answer: err.right, en: err.noteEn, vi: err.noteVi }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      });
    }
  }

  if (data.upgrades && data.upgrades.length > 0) {
    for (const up of data.upgrades) {
      await db.insert(reviewItems).values({
        id: `rev-${crypto.randomBytes(4).toString("hex")}`,
        itemType: "upgrade",
        skill: "writing",
        grammarCode: null,
        frontJson: JSON.stringify({ label: "Nâng cấp A2 → B2", prompt: up.a2 }),
        backJson: JSON.stringify({ answer: up.b2, en: up.noteEn, vi: up.noteVi }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      });
    }
  }

  if (data.updateSkillEstimates) {
    await db
      .update(examTracks)
      .set({
        ...data.updateSkillEstimates,
        updatedAt: now,
      })
      .where(eq(examTracks.id, track.id));
  }

  const formattedScore = formatExamScoreFull(numericScore, track);

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: sub.exerciseId,
    submissionId: data.submissionId,
    titleVi: `Antigravity đã chấm (${track.name}) · ${formattedScore}`,
    summaryEn: data.summaryEn,
    summaryVi: data.summaryVi,
    detailEn: data.detailEn ?? data.summaryEn,
    detailVi: data.detailVi ?? data.summaryVi,
    badge: formattedScore,
    createdAt: now,
  });

  return c.json({
    ok: true,
    examId: track.id,
    submissionId: data.submissionId,
    score: numericScore,
    cefrLevel: computedCefr ?? null,
    scoreFormatted: formattedScore,
    addedReviewCount: (data.grammarErrors?.length ?? 0) + (data.upgrades?.length ?? 0),
  });
});

const reviewItemSchema = z.object({
  itemType: z.enum(["vocab", "grammar", "upgrade", "mistake"]),
  skill: z.string().default("vocab"),
  grammarCode: z.string().nullable().optional(),
  frontLabel: z.string().min(1),
  frontPrompt: z.string().min(1),
  backAnswer: z.string().min(1),
  backEn: z.string().min(1),
  backVi: z.string().min(1),
});

agent.post("/review-items", async (c) => {
  const body = await c.req.json();
  const parsed = reviewItemSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Thẻ luyện lại không hợp lệ" }, 400);
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  const id = `rev-${crypto.randomBytes(4).toString("hex")}`;
  await db.insert(reviewItems).values({
    id,
    itemType: d.itemType,
    skill: d.skill,
    grammarCode: d.grammarCode ?? null,
    frontJson: JSON.stringify({ label: d.frontLabel, prompt: d.frontPrompt }),
    backJson: JSON.stringify({ answer: d.backAnswer, en: d.backEn, vi: d.backVi }),
    fsrsStateJson: JSON.stringify(createEmptyCard(new Date())),
    nextReviewAt: now,
    createdAt: now,
  });
  return c.json({ ok: true, id });
});

export default agent;
