import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "../db/client";
import { exercises, submissions } from "../db/schema";
import { getActiveExamTrack } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

router.get("/exercises", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const skill = c.req.query("skill");
  const dayParam = c.req.query("day");

  const allRows = skill
    ? await db.select().from(exercises).where(eq(exercises.skill, skill)).orderBy(desc(exercises.createdAt))
    : dayParam
      ? await db.select().from(exercises).where(eq(exercises.dayNumber, Number(dayParam)))
      : await db.select().from(exercises).orderBy(desc(exercises.createdAt));

  const rows = allRows.filter((e) => e.examId === track.id);

  return c.json({
    exercises: rows.map((e) => ({
      id: e.id,
      examId: e.examId,
      dayNumber: e.dayNumber,
      slot: e.slot,
      skill: e.skill,
      part: e.part,
      level: e.level,
      accent: e.accent,
      title: e.title,
      summaryVi: e.summaryVi,
      estimatedMinutes: e.estimatedMinutes,
      content: JSON.parse(e.contentJson),
      audioUrl: e.audioUrl,
      source: e.source,
      createdAt: e.createdAt,
    })),
  });
});

const createSubmissionSchema = z.object({
  examId: z.string().optional(),
  exerciseId: z.string().min(1),
  dayNumber: z.number().int().nullable().optional(),
  slot: z.enum(["morning", "afternoon", "evening", "diagnostic", "bonus"]).default("bonus"),
  status: z.enum(["auto_graded", "pending_grading", "graded"]).default("pending_grading"),
  userAnswer: z.record(z.string(), z.unknown()),
  audioUrl: z.string().nullable().optional(),
  scoreVstep: z.number().min(0).max(1000).nullable().optional(),
  cefrLevel: z.string().nullable().optional(),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/submissions", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = createSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu nộp bài không hợp lệ" }, 400);
  }

  const { track } = await getActiveExamTrack(parsed.data.examId);
  const now = new Date().toISOString();
  const id = `sub-${crypto.randomBytes(4).toString("hex")}`;

  await db.insert(submissions).values({
    id,
    examId: track.id,
    exerciseId: parsed.data.exerciseId,
    dayNumber: parsed.data.dayNumber ?? null,
    slot: parsed.data.slot,
    status: parsed.data.status,
    userAnswerJson: JSON.stringify(parsed.data.userAnswer),
    audioUrl: parsed.data.audioUrl ?? null,
    scoreVstep: parsed.data.scoreVstep ?? null,
    cefrLevel: parsed.data.cefrLevel ?? null,
    gradingJson: null,
    durationSec: parsed.data.durationSec,
    createdAt: now,
    gradedAt: parsed.data.status === "auto_graded" ? now : null,
  });

  return c.json({ ok: true, id });
});

export default router;
