import { Hono } from "hono";
import crypto from "node:crypto";
import { z } from "zod";
import { getCollections } from "../db/client";
import { getActiveExamTrack } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

router.get("/diagnostic", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  let diagExercise = await col.exercises.findOne({ examId: track.id, slot: "diagnostic" });
  if (!diagExercise) {
    diagExercise = await col.exercises.findOne({ id: "diag-day0-aptis" });
  }

  const latestSub = diagExercise
    ? await col.submissions.findOne(
        { exerciseId: diagExercise.id },
        { sort: { createdAt: -1 } }
      )
    : null;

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
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = submitDiagSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu kiểm tra đầu vào không hợp lệ" }, 400);
  }

  const { track } = await getActiveExamTrack();
  const diagEx = parsed.data.exerciseId
    ? await col.exercises.findOne({ id: parsed.data.exerciseId })
    : await col.exercises.findOne({ examId: track.id, slot: "diagnostic" });

  const exerciseId = diagEx?.id ?? "diag-day0-aptis";
  const now = new Date().toISOString();
  const subId = `sub-diag-${crypto.randomBytes(4).toString("hex")}`;

  await col.submissions.insertOne({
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

  await col.examTracks.updateOne(
    { id: track.id },
    { $set: { diagnosticDone: 1, updatedAt: now } }
  );

  await col.coachNotes.insertOne({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId,
    submissionId: subId,
    titleVi: `Đã nộp bài đầu vào ${track.name}`,
    summaryEn: `Your Day 0 diagnostic for ${track.name} is saved.`,
    summaryVi: `Bài đầu vào ${track.name} đã lưu thành công. Bạn có thể bấm chấm miễn phí ngay hoặc vào thẳng Ngày 1.`,
    detailEn: `Submission ID: ${subId}.`,
    detailVi: `Mã bài nộp: ${subId}.`,
    badge: "Đầu vào",
    createdAt: now,
  });

  return c.json({ ok: true, submissionId: subId });
});

export default router;
