import { Hono } from "hono";
import { and, desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../db/client";
import { coachNotes, examTracks, exercises, submissions } from "../db/schema";
import { getActiveExamTrack } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

router.get("/diagnostic", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  let [diagExercise] = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.examId, track.id), eq(exercises.slot, "diagnostic")));

  if (!diagExercise) {
    [diagExercise] = await db
      .select()
      .from(exercises)
      .where(eq(exercises.id, "diag-day0-aptis"));
  }

  const [latestSub] = diagExercise
    ? await db
        .select()
        .from(submissions)
        .where(eq(submissions.exerciseId, diagExercise.id))
        .orderBy(desc(submissions.createdAt))
        .limit(1)
    : [];

  return c.json({
    exam: track,
    exercise: diagExercise
      ? {
          ...diagExercise,
          content: JSON.parse(diagExercise.contentJson),
        }
      : null,
    latestSubmission: latestSub
      ? {
          ...latestSub,
          userAnswer: JSON.parse(latestSub.userAnswerJson),
          grading: latestSub.gradingJson ? JSON.parse(latestSub.gradingJson) : null,
        }
      : null,
  });
});

const submitDiagSchema = z.object({
  exerciseId: z.string().optional(),
  readingAnswers: z.record(z.string(), z.number()),
  grammarAnswers: z.record(z.string(), z.number()),
  writingText: z.string(),
  speakingText: z.string(),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/diagnostic/submit", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = submitDiagSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu kiểm tra đầu vào không hợp lệ" }, 400);
  }

  const { track } = await getActiveExamTrack();
  const [diagEx] = parsed.data.exerciseId
    ? await db.select().from(exercises).where(eq(exercises.id, parsed.data.exerciseId))
    : await db
        .select()
        .from(exercises)
        .where(and(eq(exercises.examId, track.id), eq(exercises.slot, "diagnostic")));

  const exerciseId = diagEx?.id ?? "diag-day0-aptis";
  const now = new Date().toISOString();
  const subId = `sub-diag-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId,
    dayNumber: 0,
    slot: "diagnostic",
    status: "pending_grading",
    userAnswerJson: JSON.stringify(parsed.data),
    audioUrl: null,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec: parsed.data.durationSec,
    createdAt: now,
    gradedAt: null,
  });

  await db
    .update(examTracks)
    .set({ diagnosticDone: 1, updatedAt: now })
    .where(eq(examTracks.id, track.id));

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId,
    submissionId: subId,
    titleVi: `Đã nộp Đầu vào ${track.name} · Chờ Antigravity chấm`,
    summaryEn: `Your Day 0 diagnostic for ${track.name} is saved. Ask Antigravity in chat to grade it on the ${track.name} scale.`,
    summaryVi: `Bài đầu vào ${track.name} đã lưu. Hãy nhắn chat Antigravity: "Chấm bài đầu vào tôi vừa nộp" để nhận điểm nền (${track.targetLabel}) và Top lỗi ngữ pháp.`,
    detailEn: `Submission ID: ${subId} (${track.name}).`,
    detailVi: `Mã bài nộp: ${subId} (${track.name}). Antigravity sẽ chấm theo đúng thang điểm ${track.scaleMax} (${track.targetLabel}) và đẩy thẳng về web.`,
    badge: "Chờ chấm",
    createdAt: now,
  });

  return c.json({ ok: true, submissionId: subId });
});

export default router;
