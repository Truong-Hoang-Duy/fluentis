import { Hono } from "hono";
import { asc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../db/client";
import {
  coachNotes,
  examDailyPlans,
  examTracks,
  exercises,
  learnerProfile,
} from "../db/schema";
import { ensureDailyPlansForTrack, mapExamTrackRow } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

router.get("/exams", async (c) => {
  await seedDatabaseIfEmpty();
  const [prof] = await db.select().from(learnerProfile).where(eq(learnerProfile.id, 1));
  const tracks = await db.select().from(examTracks).orderBy(asc(examTracks.sortOrder));
  const allPlans = await db.select().from(examDailyPlans);
  const allEx = await db.select({ id: exercises.id, examId: exercises.examId }).from(exercises);

  return c.json({
    activeExamId: prof?.activeExamId ?? "aptis",
    tracks: tracks.map((t) => {
      const tPlans = allPlans.filter((p) => p.examId === t.id);
      const completedDaysCount = tPlans.filter(
        (p) =>
          p.morningStatus !== "pending" ||
          p.afternoonStatus !== "pending" ||
          p.eveningStatus !== "pending" ||
          p.minutesSpent > 0
      ).length;
      const totalMinutesSpent = tPlans.reduce((sum, p) => sum + p.minutesSpent, 0);
      const exerciseCount = allEx.filter((e) => e.examId === t.id).length;

      return {
        ...mapExamTrackRow(t),
        completedDaysCount,
        totalMinutesSpent,
        exerciseCount,
      };
    }),
  });
});

const selectExamSchema = z.object({
  examId: z.string().min(1),
});

router.post("/exams/select", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = selectExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Thiếu examId" }, 400);
  }

  const { examId } = parsed.data;
  const [target] = await db.select().from(examTracks).where(eq(examTracks.id, examId));
  if (!target) {
    return c.json({ error: "Không tìm thấy kỳ thi này" }, 404);
  }

  const now = new Date().toISOString();
  const allTracks = await db.select().from(examTracks);
  for (const tr of allTracks) {
    if (tr.id === examId) {
      await db
        .update(examTracks)
        .set({ status: "active", updatedAt: now })
        .where(eq(examTracks.id, tr.id));
    } else if (tr.status === "active") {
      await db
        .update(examTracks)
        .set({ status: "paused", updatedAt: now })
        .where(eq(examTracks.id, tr.id));
    }
  }

  await db
    .update(learnerProfile)
    .set({ activeExamId: examId, updatedAt: now })
    .where(eq(learnerProfile.id, 1));

  return c.json({ ok: true, activeExamId: examId });
});

const createExamSchema = z.object({
  name: z.string().min(2).max(60),
  subtitle: z.string().min(2).max(80).default("Lộ trình cá nhân"),
  examFamily: z.enum(["aptis", "vstep", "ielts", "toeic", "custom"]).default("custom"),
  targetLabel: z.string().min(1).max(40),
  targetScore: z.number().min(1).max(1000),
  scaleMax: z.number().min(4).max(1000),
  scoreUnit: z.string().min(1).max(16).default("điểm"),
  sprintStartDate: z.string().min(8),
  examTargetDate: z.string().min(8),
  examCenter: z.string().min(2).max(80).default("Trung tâm khảo thí"),
  totalDays: z.number().int().min(14).max(365).default(60),
  strategyTipVi: z.string().max(240).optional(),
  activateNow: z.boolean().default(true),
});

router.post("/exams", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = createExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Thông tin kỳ thi không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const slugBase = d.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  const id = `${slugBase || "exam"}-${crypto.randomBytes(2).toString("hex")}`;

  const existingTracks = await db.select().from(examTracks);
  const nextOrder = existingTracks.length + 1;
  const baseline =
    d.scaleMax <= 10
      ? Math.round(d.targetScore * 0.55 * 2) / 2
      : Math.round(d.targetScore * 0.55);

  if (d.activateNow) {
    for (const tr of existingTracks) {
      if (tr.status === "active") {
        await db
          .update(examTracks)
          .set({ status: "paused", updatedAt: now })
          .where(eq(examTracks.id, tr.id));
      }
    }
  }

  await db.insert(examTracks).values({
    id,
    name: d.name,
    subtitle: d.subtitle,
    examFamily: d.examFamily,
    status: d.activateNow ? "active" : "ready",
    targetLabel: d.targetLabel,
    targetScore: d.targetScore,
    scaleMax: d.scaleMax,
    scoreUnit: d.scoreUnit,
    sprintStartDate: d.sprintStartDate,
    examTargetDate: d.examTargetDate,
    examCenter: d.examCenter,
    totalDays: d.totalDays,
    currentDay: 1,
    diagnosticDone: 0,
    estListening: baseline,
    estReading: baseline,
    estWriting: baseline,
    estSpeaking: baseline,
    estCore: d.examFamily === "aptis" ? baseline : 0,
    strategyTipVi:
      d.strategyTipVi ||
      `Tận dụng Kho FSRS & Lỗi G01–G10 chung, kết hợp nhắn Antigravity tạo đề sát format ${d.name}.`,
    sortOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  });

  await ensureDailyPlansForTrack(id, d.totalDays, d.examFamily);

  // Khởi tạo bài đầu vào & đề mẫu khởi động cho kỳ thi mới
  await db
    .insert(exercises)
    .values({
      id: `diag-day0-${id}`,
      examId: id,
      dayNumber: 0,
      slot: "diagnostic",
      skill: "reading",
      part: `Chẩn đoán ${d.name}`,
      level: "B1",
      accent: null,
      title: `Kiểm tra đầu vào ${d.name} (15 phút)`,
      summaryVi: `Đánh giá năng lực khởi điểm cho kỳ thi ${d.name} (${d.targetLabel})`,
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        steps: [
          {
            key: "reading",
            titleVi: "Bước 1 · Đọc hiểu ngắn (1 câu)",
            passage:
              "Consistent daily practice with spaced repetition allows language learners to retain vocabulary far more effectively than last-minute cramming before an examination.",
            questions: [
              {
                id: "cdr1",
                prompt: "What helps learners retain vocabulary effectively?",
                options: [
                  "Studying only on the night before the exam.",
                  "Regular daily practice using spaced repetition.",
                  "Memorizing dictionaries without context.",
                  "Avoiding speaking practice altogether.",
                ],
                correctIndex: 1,
                evidence: "Consistent daily practice with spaced repetition",
                explainEn: "'Regular daily practice' matches 'consistent daily practice'.",
                explainVi: "Luyện tập đều đặn hằng ngày kèm lặp lại ngắt quãng giúp nhớ từ lâu hơn hẳn.",
              },
            ],
          },
          {
            key: "grammar",
            titleVi: "Bước 2 · Ngữ pháp nền (2 câu)",
            questions: [
              {
                id: "cdg1",
                code: "G01",
                prompt: "She _______ for this international certificate for two months.",
                options: ["prepares", "prepared", "has been preparing", "is prepare"],
                correctIndex: 2,
              },
              {
                id: "cdg2",
                code: "G05",
                prompt: "Success in standardized exams depends heavily _______ daily consistency.",
                options: ["in", "on", "at", "with"],
                correctIndex: 1,
              },
            ],
          },
          {
            key: "writing",
            titleVi: `Bước 3 · Viết đoạn ngắn chuẩn ${d.name} (60–100 từ)`,
            promptEn: `Write a short response (60–100 words) explaining why you are taking ${d.name} and how English will support your career or study goals.`,
            promptVi: `Viết đoạn ngắn (60–100 từ) nêu mục tiêu thi ${d.name} và cách tiếng Anh hỗ trợ công việc/học tập của bạn.`,
            minWords: 45,
          },
          {
            key: "speaking",
            titleVi: "Bước 4 · Phản xạ Nói (45s)",
            promptEn: "Describe your daily study routine and one English skill you want to improve most.",
            promptVi: "Mô tả thói quen học mỗi ngày và 1 kỹ năng tiếng Anh bạn muốn cải thiện nhất.",
          },
        ],
      }),
    })
    .onConflictDoNothing();

  if (d.activateNow) {
    await db
      .update(learnerProfile)
      .set({ activeExamId: id, updatedAt: now })
      .where(eq(learnerProfile.id, 1));
  }

  await db.insert(coachNotes).values({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: id,
    exerciseId: `diag-day0-${id}`,
    submissionId: null,
    titleVi: `Đã tạo lộ trình mới: ${d.name}`,
    summaryEn: `Created ${d.totalDays}-day track targeting ${d.targetLabel}. Ask Antigravity in chat to generate tailored ${d.name} drills anytime.`,
    summaryVi: `Đã khởi tạo lộ trình ${d.totalDays} ngày hướng tới ${d.targetLabel}. Bạn có thể nhắn Antigravity tạo đề chuyên biệt cho ${d.name} bất kỳ lúc nào.`,
    detailEn: `Track ID: ${id}. Shared FSRS vocabulary and grammar logs are automatically linked.`,
    detailVi: `Mã lộ trình: ${id}. Toàn bộ Kho thẻ FSRS và thống kê lỗi ngữ pháp G01–G10 đã được liên kết sẵn.`,
    badge: d.name,
    createdAt: now,
  });

  return c.json({ ok: true, id });
});

const patchExamSchema = z.object({
  name: z.string().min(2).max(60).optional(),
  subtitle: z.string().min(1).max(80).optional(),
  targetLabel: z.string().min(1).max(40).optional(),
  targetScore: z.number().min(0.5).max(1000).optional(),
  sprintStartDate: z.string().min(8).optional(),
  examTargetDate: z.string().min(8).optional(),
  examCenter: z.string().min(1).max(80).optional(),
  totalDays: z.number().int().min(14).max(365).optional(),
  currentDay: z.number().int().min(1).max(365).optional(),
  strategyTipVi: z.string().max(260).optional(),
});

router.patch("/exams/:id", async (c) => {
  await seedDatabaseIfEmpty();
  const examId = c.req.param("id");
  const body = await c.req.json();
  const parsed = patchExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu cập nhật kỳ thi không hợp lệ" }, 400);
  }

  const [existing] = await db.select().from(examTracks).where(eq(examTracks.id, examId));
  if (!existing) {
    return c.json({ error: "Không tìm thấy kỳ thi" }, 404);
  }

  const nextTotalDays = parsed.data.totalDays ?? existing.totalDays;
  const nextCurrentDay = Math.min(
    nextTotalDays,
    Math.max(1, parsed.data.currentDay ?? existing.currentDay)
  );

  // Đổi ngày bắt đầu / số ngày lộ trình → lần mở app tới sẽ tự tính lại ngày học theo lịch
  const scheduleChanged =
    (parsed.data.sprintStartDate !== undefined &&
      parsed.data.sprintStartDate !== existing.sprintStartDate) ||
    nextTotalDays !== existing.totalDays;

  await db
    .update(examTracks)
    .set({
      ...parsed.data,
      totalDays: nextTotalDays,
      currentDay: nextCurrentDay,
      ...(scheduleChanged && parsed.data.currentDay === undefined ? { daySyncedOn: null } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(examTracks.id, examId));

  if (nextTotalDays > existing.totalDays) {
    await ensureDailyPlansForTrack(examId, nextTotalDays, existing.examFamily);
  }

  return c.json({ ok: true });
});

export default router;
