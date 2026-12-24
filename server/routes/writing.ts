import { Hono } from "hono";
import crypto from "node:crypto";
import { z } from "zod";
import { getCollections } from "../db/client";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

router.get("/practice/writing", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const [allRows, allSubs] = await Promise.all([
    col.exercises.find({ skill: "writing" }).sort({ createdAt: -1 }).toArray(),
    col.submissions.find({}).sort({ createdAt: -1 }).toArray(),
  ]);

  const trackRows = allRows.filter((r) => r.examId === track.id);
  const rows = trackRows.length > 0 ? trackRows : allRows;

  const mapSubmission = (sub: (typeof allSubs)[number]) => ({
    id: sub.id,
    status: sub.status,
    userAnswer: safeJson<{
      text?: string;
      partsAnswer?: Record<string, string>;
      wordCount?: number;
      scaffoldLevel?: number;
      rewriteOf?: string | null;
    }>(sub.userAnswerJson, {}),
    scoreVstep: sub.scoreVstep,
    cefrLevel: sub.cefrLevel,
    grading: safeJson(sub.gradingJson, null),
    durationSec: sub.durationSec,
    createdAt: sub.createdAt,
    gradedAt: sub.gradedAt,
  });

  const items = rows.map((ex) => {
    const exSubs = allSubs.filter((s) => s.exerciseId === ex.id);
    const latestSub = exSubs[0] ?? null;
    const latestGraded = exSubs.find((s) => s.status === "graded") ?? null;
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
      attemptCount: exSubs.length,
      lastAttemptAt: latestSub?.createdAt ?? null,
      latestSubmission: latestSub ? mapSubmission(latestSub) : null,
      latestGraded: latestGraded ? mapSubmission(latestGraded) : null,
    };
  });

  return c.json({ exam: track, items });
});

const writingSubmitSchema = z.object({
  exerciseId: z.string().min(1),
  text: z.string().min(10),
  partsAnswer: z.record(z.string(), z.string()).optional(),
  wordCount: z.number().int().min(1),
  scaffoldLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
  durationSec: z.number().int().min(0).default(0),
  rewriteOf: z.string().min(1).optional(),
});

router.post("/practice/writing-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = writingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Bài viết quá ngắn hoặc thiếu dữ liệu" }, 400);
  }

  const d = parsed.data;
  const ex = await col.exercises.findOne({ id: d.exerciseId });
  if (!ex) return c.json({ error: "Không tìm thấy đề Writing" }, 404);

  const { track } = await getActiveExamTrack(ex.examId);
  const nowIso = new Date().toISOString();
  const subId = `sub-write-${crypto.randomBytes(4).toString("hex")}`;
  const isRewrite = Boolean(d.rewriteOf);

  await col.submissions.insertOne({
    id: subId,
    examId: track.id,
    exerciseId: ex.id,
    dayNumber: track.currentDay,
    slot: ex.slot === "afternoon" ? "afternoon" : "bonus",
    status: "pending_grading",
    userAnswerJson: JSON.stringify({
      text: d.text,
      partsAnswer: d.partsAnswer,
      wordCount: d.wordCount,
      scaffoldLevel: d.scaffoldLevel,
      rewriteOf: d.rewriteOf ?? null,
    }),
    audioUrl: null,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: null,
  });

  await col.coachNotes.insertOne({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: ex.id,
    submissionId: subId,
    titleVi: `${isRewrite ? "Đã nộp bài VIẾT LẠI" : "Đã nộp Writing"} (${track.name}) · ${ex.part}`,
    summaryEn: `Submitted ${d.wordCount} words. Ask in Gemini chat to grade and save to MongoDB.`,
    summaryVi: `Đã lưu bài viết (${d.wordCount} từ) vào MongoDB. Vào chat Gemini nhắn "Chấm bài vừa nộp" để chấm và lưu kết quả.`,
    detailEn: `Submission ${subId} (${ex.title}) saved.`,
    detailVi: `Mã bài nộp ${subId} (${ex.title}) đang chờ chấm trong chat Gemini.`,
    badge: isRewrite ? "Chờ chấm (viết lại)" : "Chờ chấm",
    createdAt: nowIso,
  });

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: ex.slot === "afternoon" ? "afternoon" : undefined,
  });

  return c.json({ ok: true, submissionId: subId });
});

export default router;
