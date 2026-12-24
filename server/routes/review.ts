import { Hono } from "hono";
import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { z } from "zod";
import { getCollections } from "../db/client";
import type { ReviewItemDoc } from "../db/schema";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();
const scheduler = fsrs();

const RESOLVE_STABILITY_DAYS = 14;

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function setLinkedErrorResolved(row: ReviewItemDoc, resolved: boolean) {
  if (row.itemType !== "grammar" || !row.grammarCode) return;
  const front = safeJson<{ prompt?: string }>(row.frontJson, {});
  if (!front.prompt) return;
  const col = await getCollections();
  await col.grammarErrorLogs.updateMany(
    { code: row.grammarCode, wrongSentence: front.prompt },
    { $set: { resolved: resolved ? 1 : 0 } }
  );
}

function formatIntervalVi(nextDate: Date, now: Date): string {
  const diffMin = Math.max(1, Math.round((nextDate.getTime() - now.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút nữa`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ nữa`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} ngày nữa`;
}

router.get("/practice/review", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const nowIso = new Date().toISOString();

  const allRows = await col.reviewItems.find({}).sort({ nextReviewAt: 1 }).toArray();

  const mapped = allRows.map((r) => ({
    id: r.id,
    itemType: r.itemType as "vocab" | "grammar" | "upgrade" | "mistake",
    skill: r.skill,
    grammarCode: r.grammarCode,
    front: safeJson<{ label?: string; prompt?: string; sourceExerciseId?: string | null }>(
      r.frontJson,
      {}
    ),
    back: safeJson<{ answer?: string; en?: string; vi?: string }>(r.backJson, {}),
    fsrsState: safeJson<Record<string, unknown>>(r.fsrsStateJson, {}),
    nextReviewAt: r.nextReviewAt,
    isDue: r.nextReviewAt <= nowIso,
    createdAt: r.createdAt,
  }));

  const dueItems = mapped.filter((i) => i.isDue);
  const upcomingItems = mapped.filter((i) => !i.isDue);

  const counts = {
    total: mapped.length,
    due: dueItems.length,
    vocab: dueItems.filter((i) => i.itemType === "vocab").length,
    grammar: dueItems.filter((i) => i.itemType === "grammar").length,
    upgrade: dueItems.filter((i) => i.itemType === "upgrade").length,
    mistake: dueItems.filter((i) => i.itemType === "mistake").length,
  };

  return c.json({ dueItems, upcomingItems, counts });
});

const reviewAnswerSchema = z.object({
  id: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  addMinutes: z.number().int().min(0).max(15).default(0),
});

router.post("/practice/review-answer", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = reviewAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu chấm FSRS không hợp lệ" }, 400);
  }

  const { id, rating } = parsed.data;
  const row = await col.reviewItems.findOne({ id });
  if (!row) {
    return c.json({ error: "Không tìm thấy thẻ luyện lại" }, 404);
  }

  const now = new Date();
  const raw = safeJson<Record<string, unknown>>(row.fsrsStateJson, {});
  const card: Card = {
    ...createEmptyCard(now),
    ...raw,
    due: raw.due ? new Date(String(raw.due)) : now,
    last_review: raw.last_review ? new Date(String(raw.last_review)) : undefined,
  } as Card;

  const ratingMap = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  } as const;

  const outcome = scheduler.repeat(card, now)[ratingMap[rating]];
  const nextCard = outcome.card;
  const nextIso = nextCard.due.toISOString();

  await col.reviewItems.updateOne(
    { id },
    {
      $set: {
        fsrsStateJson: JSON.stringify(nextCard),
        nextReviewAt: nextIso,
      },
    }
  );

  let errorResolved: boolean | null = null;
  if (row.itemType === "grammar") {
    if (rating === 1) {
      await setLinkedErrorResolved(row, false);
      errorResolved = false;
    } else if (nextCard.stability >= RESOLVE_STABILITY_DAYS) {
      await setLinkedErrorResolved(row, true);
      errorResolved = true;
    }
  }

  const { track } = await getActiveExamTrack();
  const remainingDueCount = await col.reviewItems.countDocuments({
    nextReviewAt: { $lte: now.toISOString() },
  });
  if (remainingDueCount === 0) {
    await recordStudyProgress({
      examId: track.id,
      dayNumber: track.currentDay,
      markSlot: "evening",
    });
  }

  return c.json({
    ok: true,
    nextReviewAt: nextIso,
    nextLabelVi: formatIntervalVi(nextCard.due, now),
    reps: nextCard.reps,
    stabilityDays: Math.round(nextCard.stability * 10) / 10,
    errorResolved,
  });
});

router.delete("/practice/review/:id", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const id = c.req.param("id");
  const row = await col.reviewItems.findOne({ id });
  if (row) await setLinkedErrorResolved(row, true);
  await col.reviewItems.deleteOne({ id });
  return c.json({ ok: true });
});

router.get("/export/backup", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const [profile, tracks, plans, subs, errors, reviews, notes] = await Promise.all([
    col.learnerProfile.findOne({ id: 1 }),
    col.examTracks.find({}).sort({ sortOrder: 1 }).toArray(),
    col.examDailyPlans.find({}).sort({ dayNumber: 1 }).toArray(),
    col.submissions.find({}).sort({ createdAt: -1 }).toArray(),
    col.grammarErrorLogs.find({}).sort({ createdAt: -1 }).toArray(),
    col.reviewItems.find({}).sort({ createdAt: -1 }).toArray(),
    col.coachNotes.find({}).sort({ createdAt: -1 }).toArray(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Fluentis Aptis ESOL B2 (MongoDB)",
    profile,
    examTracks: tracks,
    examDailyPlans: plans,
    submissions: subs,
    grammarErrorLogs: errors,
    reviewItems: reviews,
    coachNotes: notes,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fluentis-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});

export default router;
