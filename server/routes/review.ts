import { Hono } from "hono";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { z } from "zod";
import { db } from "../db/client";
import {
  coachNotes,
  examDailyPlans,
  examTracks,
  grammarErrorLogs,
  learnerProfile,
  reviewItems,
  submissions,
} from "../db/schema";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();
const scheduler = fsrs();

/** Thẻ sửa lỗi nhớ vững ít nhất chừng này ngày (độ ổn định FSRS) → coi lỗi gốc là đã khắc phục. */
const RESOLVE_STABILITY_DAYS = 14;

/**
 * Đồng bộ trạng thái "đã khắc phục" của lỗi ngữ pháp gốc theo thẻ FSRS tương ứng.
 * Thẻ và lỗi gốc được nối với nhau qua mã lỗi + câu sai (front.prompt = wrongSentence).
 */
async function setLinkedErrorResolved(
  row: typeof reviewItems.$inferSelect,
  resolved: boolean
) {
  if (row.itemType !== "grammar" || !row.grammarCode) return;
  const front = safeJson<{ prompt?: string }>(row.frontJson, {});
  if (!front.prompt) return;
  await db
    .update(grammarErrorLogs)
    .set({ resolved: resolved ? 1 : 0 })
    .where(
      and(
        eq(grammarErrorLogs.code, row.grammarCode),
        eq(grammarErrorLogs.wrongSentence, front.prompt)
      )
    );
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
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
  const nowIso = new Date().toISOString();

  const allRows = await db
    .select()
    .from(reviewItems)
    .orderBy(reviewItems.nextReviewAt);

  const mapItem = (r: (typeof allRows)[number]) => ({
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
  });

  const mapped = allRows.map(mapItem);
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
  // Giữ để tương thích ngược — phút học nay do đồng hồ học phía trình duyệt đo
  addMinutes: z.number().int().min(0).max(15).default(0),
});

router.post("/practice/review-answer", async (c) => {
  await seedDatabaseIfEmpty();
  const body = await c.req.json();
  const parsed = reviewAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu chấm FSRS không hợp lệ" }, 400);
  }

  const { id, rating } = parsed.data;
  const [row] = await db.select().from(reviewItems).where(eq(reviewItems.id, id));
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

  await db
    .update(reviewItems)
    .set({
      fsrsStateJson: JSON.stringify(nextCard),
      nextReviewAt: nextIso,
    })
    .where(eq(reviewItems.id, id));

  // Lỗi ngữ pháp gốc: nhớ vững ≥ 14 ngày → đã khắc phục; chấm "Quên" → mở lại lỗi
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

  // Quét sạch thẻ đến hạn → đánh dấu xong Buổi Tối (không cộng phút: đồng hồ học tự đo)
  const { track } = await getActiveExamTrack();
  const remainingDue = await db
    .select({ id: reviewItems.id })
    .from(reviewItems)
    .where(lte(reviewItems.nextReviewAt, now.toISOString()));
  if (remainingDue.length === 0) {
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
  const id = c.req.param("id");
  const [row] = await db.select().from(reviewItems).where(eq(reviewItems.id, id));
  // Bạn tự xác nhận "đã thuộc hẳn" → lỗi gốc của thẻ sửa lỗi được tính là đã khắc phục
  if (row) await setLinkedErrorResolved(row, true);
  await db.delete(reviewItems).where(eq(reviewItems.id, id));
  return c.json({ ok: true });
});

router.get("/export/backup", async (c) => {
  await seedDatabaseIfEmpty();
  const [profile] = await db.select().from(learnerProfile).where(eq(learnerProfile.id, 1));
  const tracks = await db.select().from(examTracks).orderBy(asc(examTracks.sortOrder));
  const plans = await db.select().from(examDailyPlans).orderBy(asc(examDailyPlans.dayNumber));
  const subs = await db.select().from(submissions).orderBy(desc(submissions.createdAt));
  const errors = await db.select().from(grammarErrorLogs).orderBy(desc(grammarErrorLogs.createdAt));
  const reviews = await db.select().from(reviewItems).orderBy(desc(reviewItems.createdAt));
  const notes = await db.select().from(coachNotes).orderBy(desc(coachNotes.createdAt));

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "ExamHub Multi-Exam (Aptis · VSTEP · IELTS)",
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
      "Content-Disposition": `attachment; filename="examhub-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});

export default router;
