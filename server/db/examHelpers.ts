import { and, eq } from "drizzle-orm";
import { db } from "./client";
import { examDailyPlans, examTracks, learnerProfile } from "./schema";
import type { ExamFamily, ExamStatus, ExamTrack } from "../../src/types/vstep";
import { calendarPlanDay, isValidDateStr, todayLocalStr } from "../../src/lib/examUtils";

/** Ngày lịch của người học: ưu tiên ngày trình duyệt gửi lên (đúng múi giờ), không có thì lấy giờ máy chủ. */
export function resolveTodayStr(clientToday?: unknown): string {
  return isValidDateStr(clientToday) ? clientToday : todayLocalStr();
}

/**
 * Tự chuyển ngày học theo lịch (Ngày 1 = ngày bắt đầu lộ trình).
 * Chỉ đồng bộ 1 lần mỗi ngày lịch: nếu hôm nay bạn tự bấm ‹ › để xem ngày khác,
 * lựa chọn đó được giữ tới hết hôm nay; sang ngày mới sẽ tự về đúng ngày theo lịch.
 */
export async function syncTrackDayWithCalendar(
  track: ExamTrack,
  todayStr: string
): Promise<ExamTrack> {
  const [row] = await db
    .select({ daySyncedOn: examTracks.daySyncedOn })
    .from(examTracks)
    .where(eq(examTracks.id, track.id));
  if (row?.daySyncedOn === todayStr) return track;

  const day = calendarPlanDay(track.sprintStartDate, todayStr, track.totalDays);
  await db
    .update(examTracks)
    .set({ currentDay: day, daySyncedOn: todayStr })
    .where(eq(examTracks.id, track.id));
  return { ...track, currentDay: day };
}

export const DEFAULT_TOPICS_BY_FAMILY: Record<
  string,
  Array<{ en: string; vi: string }>
> = {
  aptis: [
    { en: "Club Membership & Community Events", vi: "Câu lạc bộ & Sự kiện cộng đồng (Tủ Aptis)" },
    { en: "Travel Club, Schedules & Fee Changes", vi: "CLB Du lịch, Đổi lịch & Thông báo phí" },
    { en: "Remote Work vs Office Environment", vi: "Làm việc từ xa & Môi trường công sở" },
    { en: "Fitness, Sports Club & Healthy Habits", vi: "CLB Thể thao & Thói quen sức khỏe" },
    { en: "Photography, Arts & Cultural Festivals", vi: "Nhiếp ảnh, Nghệ thuật & Lễ hội văn hóa" },
    { en: "Online Learning vs Classroom Study", vi: "Học trực tuyến & Học trên giảng đường" },
    { en: "Technology, Social Media & Privacy", vi: "Công nghệ, Mạng xã hội & Quyền riêng tư" },
    { en: "Environment, Cycling & Green Cities", vi: "Môi trường, Xe đạp & Đô thị xanh" },
    { en: "Customer Service, Complaints & Refunds", vi: "Dịch vụ khách hàng, Phản hồi & Hoàn phí" },
    { en: "Overcoming Challenges & Personal Growth", vi: "Vượt qua thử thách & Trải nghiệm cá nhân" },
  ],
  ielts: [
    { en: "Education Systems & Academic Research", vi: "Hệ thống giáo dục & Nghiên cứu học thuật" },
    { en: "Urbanization, Housing & Infrastructure", vi: "Đô thị hóa, Nhà ở & Hạ tầng" },
    { en: "Climate Change & Renewable Energy", vi: "Biến đổi khí hậu & Năng lượng tái tạo" },
    { en: "Artificial Intelligence & Future Jobs", vi: "Trí tuệ nhân tạo & Việc làm tương lai" },
    { en: "Public Health, Nutrition & Longevity", vi: "Y tế công cộng & Dinh dưỡng" },
    { en: "Globalization, Culture & Tourism", vi: "Toàn cầu hóa, Văn hóa & Du lịch" },
  ],
  default: [
    { en: "Daily Routine & Work-Life Balance", vi: "Thói quen hằng ngày & Công việc" },
    { en: "Communication, Emails & Meetings", vi: "Giao tiếp, Viết Email & Hội họp" },
    { en: "Travel, Transport & Accommodation", vi: "Du lịch, Di chuyển & Lưu trú" },
    { en: "Technology & Modern Lifestyle", vi: "Công nghệ & Đời sống hiện đại" },
    { en: "Health, Leisure & Community", vi: "Sức khỏe, Giải trí & Cộng đồng" },
    { en: "Environment & Sustainable Living", vi: "Môi trường & Sống bền vững" },
  ],
};

export function mapExamTrackRow(row: typeof examTracks.$inferSelect): ExamTrack {
  return {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    examFamily: (row.examFamily as ExamFamily) || "custom",
    status: (row.status as ExamStatus) || "ready",
    targetLabel: row.targetLabel,
    targetScore: row.targetScore,
    scaleMax: row.scaleMax,
    scoreUnit: row.scoreUnit,
    sprintStartDate: row.sprintStartDate,
    examTargetDate: row.examTargetDate,
    examCenter: row.examCenter,
    totalDays: row.totalDays,
    currentDay: row.currentDay,
    diagnosticDone: Boolean(row.diagnosticDone),
    estListening: row.estListening,
    estReading: row.estReading,
    estWriting: row.estWriting,
    estSpeaking: row.estSpeaking,
    estCore: row.estCore,
    strategyTipVi: row.strategyTipVi,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt,
  };
}

export async function getActiveExamTrack(requestedExamId?: string | null): Promise<{
  profile: typeof learnerProfile.$inferSelect;
  track: ExamTrack;
}> {
  const [profile] = await db.select().from(learnerProfile).where(eq(learnerProfile.id, 1));
  const targetId = requestedExamId || profile?.activeExamId || "aptis";

  let [trackRow] = await db.select().from(examTracks).where(eq(examTracks.id, targetId));
  if (!trackRow) {
    const allTracks = await db.select().from(examTracks);
    trackRow = allTracks[0];
  }

  return {
    profile,
    track: mapExamTrackRow(trackRow),
  };
}

export async function ensureDailyPlansForTrack(
  examId: string,
  totalDays: number,
  examFamily: string
) {
  const existing = await db
    .select({ dayNumber: examDailyPlans.dayNumber })
    .from(examDailyPlans)
    .where(eq(examDailyPlans.examId, examId));

  const existingSet = new Set(existing.map((r) => r.dayNumber));
  const topics =
    DEFAULT_TOPICS_BY_FAMILY[examFamily] ?? DEFAULT_TOPICS_BY_FAMILY.default;
  const third = Math.max(1, Math.floor(totalDays / 3));

  for (let day = 1; day <= totalDays; day++) {
    if (existingSet.has(day)) continue;
    const phase = day <= third ? 1 : day <= third * 2 ? 2 : 3;
    const topic = topics[(day - 1) % topics.length];
    await db
      .insert(examDailyPlans)
      .values({
        id: `${examId}:${day}`,
        examId,
        dayNumber: day,
        phase,
        topicEn: topic.en,
        topicVi: topic.vi,
        morningStatus: "pending",
        afternoonStatus: "pending",
        eveningStatus: "pending",
        liteMode: 0,
        minutesSpent: 0,
        bonusDrills: 0,
        completedAt: null,
      })
      .onConflictDoNothing();
  }
}

/**
 * Ghi nhận tiến độ của một buổi học.
 * Phút học KHÔNG còn được cộng ở đây theo kiểu ước lượng: phút học thật do đồng hồ học
 * phía trình duyệt đo (thời gian có thao tác) và gửi qua PATCH /api/daily/:day.
 * `addedMinutes` chỉ dùng cho trường hợp đặc biệt (mặc định 0).
 */
export async function recordStudyProgress(opts: {
  examId: string;
  dayNumber: number;
  addedMinutes?: number;
  markSlot?: "morning" | "afternoon" | "evening";
  forceBonusOnAlreadyDone?: boolean;
  /** Ghi nhận 1 "bài thêm" (VD: làm Phòng thi thử) mà không cộng phút. */
  addBonus?: boolean;
}) {
  const [plan] = await db
    .select()
    .from(examDailyPlans)
    .where(
      and(
        eq(examDailyPlans.examId, opts.examId),
        eq(examDailyPlans.dayNumber, opts.dayNumber)
      )
    );

  if (!plan) return;

  const nextMin = plan.minutesSpent + Math.max(0, opts.addedMinutes ?? 0);

  let nextMorning = plan.morningStatus;
  let nextAfternoon = plan.afternoonStatus;
  let nextEvening = plan.eveningStatus;
  // "Bài thêm" chỉ được tính khi làm thêm bài ở buổi đã hoàn thành (không tự cộng khi vượt mốc phút)
  let addBonus = opts.addBonus ? 1 : 0;

  if (opts.markSlot === "morning") {
    if (plan.morningStatus === "pending") nextMorning = "done";
    else if (opts.forceBonusOnAlreadyDone) addBonus = 1;
  } else if (opts.markSlot === "afternoon") {
    if (plan.afternoonStatus === "pending") nextAfternoon = "done";
    else if (opts.forceBonusOnAlreadyDone) addBonus = 1;
  } else if (opts.markSlot === "evening") {
    if (plan.eveningStatus === "pending") nextEvening = "done";
    else if (opts.forceBonusOnAlreadyDone) addBonus = 1;
  }

  const allDone =
    nextMorning !== "pending" &&
    nextAfternoon !== "pending" &&
    nextEvening !== "pending";

  await db
    .update(examDailyPlans)
    .set({
      minutesSpent: nextMin,
      morningStatus: nextMorning,
      afternoonStatus: nextAfternoon,
      eveningStatus: nextEvening,
      bonusDrills: plan.bonusDrills + addBonus,
      completedAt: allDone ? plan.completedAt ?? new Date().toISOString() : plan.completedAt,
    })
    .where(eq(examDailyPlans.id, plan.id));
}
