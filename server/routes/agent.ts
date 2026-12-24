import { Hono } from "hono";
import crypto from "node:crypto";
import { createEmptyCard } from "ts-fsrs";
import { z } from "zod";
import { getCollections } from "../db/client";
import { getActiveExamTrack, mapExamTrackRow } from "../db/examHelpers";
import { computeContentStock, getAttemptMap } from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import { resolveLocalRecordingPath } from "./speaking";
import { applyGradingResult } from "../services/gradingStore";

const agent = new Hono();

agent.use("*", async (_c, next) => {
  await seedDatabaseIfEmpty();
  await next();
});

agent.get("/status", async (c) => {
  const col = await getCollections();
  const { profile, track } = await getActiveExamTrack(c.req.query("examId"));
  const [allTracks, pending, todayPlan, errors, contentStock] = await Promise.all([
    col.examTracks.find({}).sort({ sortOrder: 1 }).toArray(),
    col.submissions.find({ status: "pending_grading" }).sort({ createdAt: -1 }).toArray(),
    col.examDailyPlans.findOne({ examId: track.id, dayNumber: track.currentDay }),
    col.grammarErrorLogs.find({ resolved: 0 }).toArray(),
    getAttemptMap().then((m) => computeContentStock(track.id, m)),
  ]);

  const errorCounts: Record<string, number> = {};
  for (const e of errors) {
    errorCounts[e.code] = (errorCounts[e.code] ?? 0) + 1;
  }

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
  const col = await getCollections();
  const [pending, allEx, allTracks] = await Promise.all([
    col.submissions.find({ status: "pending_grading" }).sort({ createdAt: -1 }).toArray(),
    col.exercises.find({}).toArray(),
    col.examTracks.find({}).toArray(),
  ]);

  const exMap = new Map(allEx.map((e) => [e.id, e]));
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
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = pushExerciseSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Schema đề không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const { track } = await getActiveExamTrack(parsed.data.examId);
  const now = new Date().toISOString();
  const id = parsed.data.id || `ex-${track.id}-${crypto.randomBytes(3).toString("hex")}`;

  await col.exercises.updateOne(
    { id },
    {
      $set: {
        examId: track.id,
        title: parsed.data.title,
        summaryVi: parsed.data.summaryVi,
        contentJson: JSON.stringify(parsed.data.content),
        audioUrl: parsed.data.audioUrl ?? null,
      },
      $setOnInsert: {
        id,
        dayNumber: parsed.data.dayNumber ?? null,
        slot: parsed.data.slot,
        skill: parsed.data.skill,
        part: parsed.data.part,
        level: parsed.data.level,
        accent: parsed.data.accent ?? null,
        estimatedMinutes: parsed.data.estimatedMinutes,
        source: "antigravity",
        createdAt: now,
      },
    },
    { upsert: true }
  );

  await col.coachNotes.insertOne({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: id,
    submissionId: null,
    titleVi: `Đề mới (${track.name}): ${parsed.data.title}`,
    summaryEn: `Added a new ${parsed.data.level} ${parsed.data.skill} drill.`,
    summaryVi: `Đã thêm bài ${track.name} · ${parsed.data.skill}: ${parsed.data.summaryVi}`,
    detailEn: `Exercise ID: ${id}.`,
    detailVi: `Mã đề: ${id}.`,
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

  try {
    const result = await applyGradingResult({
      submissionId: data.submissionId,
      score: numericScore,
      cefrLevel: data.cefrLevel,
      summaryEn: data.summaryEn,
      summaryVi: data.summaryVi,
      detailEn: data.detailEn,
      detailVi: data.detailVi,
      criteria: data.criteria,
      grammarErrors: data.grammarErrors,
      upgrades: data.upgrades,
      modelAnswerB2: data.modelAnswerB2,
      updateSkillEstimates: data.updateSkillEstimates,
      graderLabel: "Antigravity",
    });
    return c.json(result);
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Không thể chấm bài" },
      404
    );
  }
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
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = reviewItemSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Thẻ luyện lại không hợp lệ" }, 400);
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  const id = `rev-${crypto.randomBytes(4).toString("hex")}`;
  await col.reviewItems.insertOne({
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
