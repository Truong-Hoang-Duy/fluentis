import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../db/client";
import { coachNotes, exercises, submissions } from "../db/schema";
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
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const allRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "writing"))
    .orderBy(desc(exercises.createdAt));

  const trackRows = allRows.filter((r) => r.examId === track.id);
  const rows = trackRows.length > 0 ? trackRows : allRows;

  const allSubs = await db
    .select()
    .from(submissions)
    .orderBy(desc(submissions.createdAt));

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
    // Bài đã chấm gần nhất → dùng cho bước "Viết lại theo nhận xét"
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
  // Bài viết lại theo nhận xét của bài đã chấm trước đó (mã submission gốc)
  rewriteOf: z.string().min(1).optional(),
});

router.post("/practice/writing-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = writingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Bài viết quá ngắn hoặc thiếu dữ liệu" }, 400);
  }

  const d = parsed.data;
  const [ex] = await db.select().from(exercises).where(eq(exercises.id, d.exerciseId));
  if (!ex) return c.json({ error: "Không tìm thấy đề Writing" }, 404);

  const { track } = await getActiveExamTrack(ex.examId);
  const nowIso = new Date().toISOString();
  const subId = `sub-write-${crypto.randomBytes(4).toString("hex")}`;
  const isRewrite = Boolean(d.rewriteOf);

  await db.insert(submissions).values({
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

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: ex.id,
    submissionId: subId,
    titleVi: `${isRewrite ? "Đã nộp bài VIẾT LẠI" : "Đã nộp Writing"} (${track.name}) · ${ex.part}`,
    summaryEn: `Submitted ${d.wordCount} words for ${track.name}${
      isRewrite ? ` (rewrite of ${d.rewriteOf})` : ""
    }. Ask Antigravity in chat to grade on the ${track.targetLabel} rubric.`,
    summaryVi: `Đã nộp bài viết ${track.name} (${d.wordCount} từ)${
      isRewrite ? ` — bản viết lại của ${d.rewriteOf}` : ""
    }. Nhắn chat Antigravity: "Chấm bài vừa nộp" để nhận điểm (${track.targetLabel}), sửa lỗi Diff G01–G11 và nâng cấp câu B2.`,
    detailEn: `Submission ${subId} (${ex.title}) is waiting in queue for Antigravity grading.${
      isRewrite ? ` Compare it with ${d.rewriteOf} and say which feedback was applied.` : ""
    }`,
    detailVi: `Mã bài nộp ${subId} (${ex.title}) đang chờ Antigravity chấm trực tiếp theo tiêu chí ${track.name}.${
      isRewrite ? ` Đây là bản viết lại — hãy so với ${d.rewriteOf} và chỉ ra lỗi nào đã sửa được.` : ""
    }`,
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
