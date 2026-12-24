import { Hono } from "hono";
import crypto from "node:crypto";
import { z } from "zod";
import { getCollections } from "../db/client";
import { ensureDailyPlansForTrack, mapExamTrackRow } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

router.get("/exams", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const [prof, tracks, allPlans, allEx] = await Promise.all([
    col.learnerProfile.findOne({ id: 1 }),
    col.examTracks.find({}).sort({ sortOrder: 1 }).toArray(),
    col.examDailyPlans.find({}).toArray(),
    col.exercises.find({}, { projection: { id: 1, examId: 1 } }).toArray(),
  ]);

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
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = selectExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Thiếu examId" }, 400);
  }

  const { examId } = parsed.data;
  const target = await col.examTracks.findOne({ id: examId });
  if (!target) {
    return c.json({ error: "Không tìm thấy kỳ thi này" }, 404);
  }

  const now = new Date().toISOString();
  await col.examTracks.updateMany(
    { status: "active", id: { $ne: examId } },
    { $set: { status: "paused", updatedAt: now } }
  );
  await col.examTracks.updateOne(
    { id: examId },
    { $set: { status: "active", updatedAt: now } }
  );
  await col.learnerProfile.updateOne(
    { id: 1 },
    { $set: { activeExamId: examId, updatedAt: now } }
  );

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
  const col = await getCollections();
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

  const nextOrder = (await col.examTracks.countDocuments({})) + 1;
  const baseline =
    d.scaleMax <= 10
      ? Math.round(d.targetScore * 0.55 * 2) / 2
      : Math.round(d.targetScore * 0.55);

  if (d.activateNow) {
    await col.examTracks.updateMany(
      { status: "active" },
      { $set: { status: "paused", updatedAt: now } }
    );
  }

  await col.examTracks.insertOne({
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
    diagnosticDone: 1,
    estListening: baseline,
    estReading: baseline,
    estWriting: baseline,
    estSpeaking: baseline,
    estCore: d.examFamily === "aptis" ? baseline : 0,
    strategyTipVi:
      d.strategyTipVi || `Luyện đều mỗi ngày từ 30 phút cho lộ trình ${d.name}.`,
    sortOrder: nextOrder,
    daySyncedOn: null,
    createdAt: now,
    updatedAt: now,
  });

  await ensureDailyPlansForTrack(id, d.totalDays, d.examFamily);

  if (d.activateNow) {
    await col.learnerProfile.updateOne(
      { id: 1 },
      { $set: { activeExamId: id, updatedAt: now } }
    );
  }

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
  const col = await getCollections();
  const examId = c.req.param("id");
  const body = await c.req.json();
  const parsed = patchExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu cập nhật kỳ thi không hợp lệ" }, 400);
  }

  const existing = await col.examTracks.findOne({ id: examId });
  if (!existing) {
    return c.json({ error: "Không tìm thấy kỳ thi" }, 404);
  }

  const nextTotalDays = parsed.data.totalDays ?? existing.totalDays;
  const nextCurrentDay = Math.min(
    nextTotalDays,
    Math.max(1, parsed.data.currentDay ?? existing.currentDay)
  );

  const scheduleChanged =
    (parsed.data.sprintStartDate !== undefined &&
      parsed.data.sprintStartDate !== existing.sprintStartDate) ||
    nextTotalDays !== existing.totalDays;

  await col.examTracks.updateOne(
    { id: examId },
    {
      $set: {
        ...parsed.data,
        totalDays: nextTotalDays,
        currentDay: nextCurrentDay,
        ...(scheduleChanged && parsed.data.currentDay === undefined ? { daySyncedOn: null } : {}),
        updatedAt: new Date().toISOString(),
      },
    }
  );

  if (nextTotalDays > existing.totalDays) {
    await ensureDailyPlansForTrack(examId, nextTotalDays, existing.examFamily);
  }

  return c.json({ ok: true });
});

export default router;
