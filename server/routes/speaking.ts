import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db } from "../db/client";
import { coachNotes, exercises, submissions } from "../db/schema";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

const RECORDINGS_DIR =
  process.env.VERCEL === "1"
    ? "/tmp/vstep-speaking-recordings"
    : path.resolve(process.cwd(), "data", "speaking-recordings");

function ensureRecordingsDir() {
  if (!fs.existsSync(RECORDINGS_DIR)) {
    fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
  }
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function resolveLocalRecordingPath(audioUrl: string | null | undefined): string | null {
  if (!audioUrl || !audioUrl.startsWith("/api/recordings/")) return null;
  const filename = path.basename(audioUrl.replace("/api/recordings/", ""));
  const full = path.join(RECORDINGS_DIR, filename);
  return fs.existsSync(full) ? full : null;
}

router.get("/practice/speaking", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const allRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.skill, "speaking"))
    .orderBy(desc(exercises.createdAt));

  const trackRows = allRows.filter((r) => r.examId === track.id);
  const rows = trackRows.length > 0 ? trackRows : allRows;

  const allSubs = await db
    .select()
    .from(submissions)
    .orderBy(desc(submissions.createdAt));

  const items = rows.map((ex) => {
    const history = allSubs
      .filter((s) => s.exerciseId === ex.id)
      .map((s) => ({
        id: s.id,
        status: s.status,
        userAnswer: safeJson<{ transcript?: string; mode?: string }>(s.userAnswerJson, {}),
        audioUrl: s.audioUrl,
        scoreVstep: s.scoreVstep,
        cefrLevel: s.cefrLevel,
        grading: safeJson(s.gradingJson, null),
        durationSec: s.durationSec,
        createdAt: s.createdAt,
        gradedAt: s.gradedAt,
      }));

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
      latestSubmission: history[0] ?? null,
      history,
    };
  });

  return c.json({ exam: track, items });
});

router.post("/practice/speaking-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const contentType = c.req.header("content-type") || "";

  let exerciseId = "";
  let transcript = "";
  let durationSec = 0;
  let mode = "practice";
  let audioUrl: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await c.req.formData();
    exerciseId = String(form.get("exerciseId") || "");
    transcript = String(form.get("transcript") || "");
    durationSec = Math.max(1, Number(form.get("durationSec") || 30));
    mode = String(form.get("mode") || "practice");
    const file = form.get("audio");

    if (file && file instanceof File && file.size > 0) {
      ensureRecordingsDir();
      const ext = file.type.includes("mp4") ? "m4a" : file.type.includes("ogg") ? "ogg" : "webm";
      const filename = `spk-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.${ext}`;
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(path.join(RECORDINGS_DIR, filename), buf);
      audioUrl = `/api/recordings/${filename}`;
    }
  } else {
    const body = await c.req.json();
    exerciseId = String(body.exerciseId || "");
    transcript = String(body.transcript || "");
    durationSec = Math.max(1, Number(body.durationSec || 30));
    mode = String(body.mode || "practice");
    audioUrl = body.audioUrl ? String(body.audioUrl) : null;

    if (!audioUrl && typeof body.audioBase64 === "string" && body.audioBase64.length > 0) {
      const mimeType = String(body.mimeType || "audio/webm");
      if (process.env.VERCEL === "1") {
        audioUrl = body.audioBase64.startsWith("data:")
          ? body.audioBase64
          : `data:${mimeType};base64,${body.audioBase64}`;
      } else {
        ensureRecordingsDir();
        const ext = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
        const rawBase64 = body.audioBase64.includes(",")
          ? body.audioBase64.split(",")[1]
          : body.audioBase64;
        const filename = `spk-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.${ext}`;
        fs.writeFileSync(path.join(RECORDINGS_DIR, filename), Buffer.from(rawBase64, "base64"));
        audioUrl = `/api/recordings/${filename}`;
      }
    }
  }

  if (!exerciseId) {
    return c.json({ error: "Thiếu exerciseId" }, 400);
  }

  const [ex] = await db.select().from(exercises).where(eq(exercises.id, exerciseId));
  if (!ex) {
    return c.json({ error: "Không tìm thấy đề Speaking" }, 404);
  }

  const { track } = await getActiveExamTrack(ex.examId);
  const nowIso = new Date().toISOString();
  const subId = `sub-spk-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id: subId,
    examId: track.id,
    exerciseId: ex.id,
    dayNumber: track.currentDay,
    slot: "evening",
    status: "pending_grading",
    userAnswerJson: JSON.stringify({
      transcript,
      mode,
      // Transcript do nhận dạng giọng nói của trình duyệt tạo ra: nó hay "đoán đúng" từ bị phát âm sai.
      // Khi chấm phát âm/độ trôi chảy, hãy NGHE file ghi âm (localAudioPath), đừng chỉ đọc transcript.
      transcriptSource: "browser-asr",
      gradingNoteVi:
        "Transcript tự động có thể che lỗi phát âm — chấm phát âm & độ trôi chảy dựa trên file ghi âm.",
    }),
    audioUrl,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec,
    createdAt: nowIso,
    gradedAt: null,
  });

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: ex.id,
    submissionId: subId,
    titleVi: `Đã thu Speaking (${track.name}) · ${ex.part}`,
    summaryEn: `Saved ${durationSec}s recording for ${track.name}. Ask Antigravity in chat to listen, grade (${track.targetLabel}), and build your B2 Shadowing script.`,
    summaryVi: `Đã lưu bản thu ${durationSec}s (${track.name}). Nhắn chat Antigravity: "Chấm bài nói vừa nộp" để AI nghe file chấm phát âm (${track.targetLabel}) & tạo bản Shadowing B2.`,
    detailEn: `Submission ${subId} (${ex.title}) with audio ${audioUrl ?? "text-only"} is waiting for Antigravity grading.`,
    detailVi: `Mã bài nói ${subId} (${ex.title}) đã lưu file thu âm để so sánh tiến bộ và chờ Antigravity nghe chấm trực tiếp.`,
    badge: "Chờ chấm nói",
    createdAt: nowIso,
  });

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "evening",
  });

  return c.json({ ok: true, submissionId: subId, audioUrl });
});

router.get("/recordings/:filename", (c) => {
  const filename = path.basename(c.req.param("filename"));
  const filePath = path.join(RECORDINGS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return c.json({ error: "Không tìm thấy file ghi âm" }, 404);
  }
  const buf = fs.readFileSync(filePath);
  const contentType = filename.endsWith(".m4a")
    ? "audio/mp4"
    : filename.endsWith(".ogg")
      ? "audio/ogg"
      : "audio/webm";

  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buf.byteLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400",
    },
  });
});

export default router;
