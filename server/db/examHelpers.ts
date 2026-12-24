import { getCollections } from "./client";
import type { ExamTrackDoc } from "./schema";
import type { ExamFamily, ExamStatus, ExamTrack } from "../../src/types/vstep";
import { calendarPlanDay, isValidDateStr, todayLocalStr } from "../../src/lib/examUtils";

export function resolveTodayStr(clientToday?: unknown): string {
  return isValidDateStr(clientToday) ? clientToday : todayLocalStr();
}

export async function syncTrackDayWithCalendar(
  track: ExamTrack,
  todayStr: string
): Promise<ExamTrack> {
  const col = await getCollections();
  const row = await col.examTracks.findOne({ id: track.id });
  if (row?.daySyncedOn === todayStr) return track;

  const day = calendarPlanDay(track.sprintStartDate, todayStr, track.totalDays);
  await col.examTracks.updateOne(
    { id: track.id },
    { $set: { currentDay: day, daySyncedOn: todayStr } }
  );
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

export function mapExamTrackRow(row: ExamTrackDoc): ExamTrack {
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

export async function getActiveExamTrack(requestedExamId?: string | null) {
  const col = await getCollections();
  const profile = await col.learnerProfile.findOne({ id: 1 });
  const targetId = requestedExamId || profile?.activeExamId || "aptis";

  let trackRow = await col.examTracks.findOne({ id: targetId });
  if (!trackRow) {
    trackRow = await col.examTracks.findOne({}, { sort: { sortOrder: 1 } });
  }
  if (!trackRow || !profile) {
    throw new Error("Dữ liệu khởi tạo chưa sẵn sàng");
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
  const col = await getCollections();
  const existing = await col.examDailyPlans
    .find({ examId }, { projection: { dayNumber: 1 } })
    .toArray();

  const existingSet = new Set(existing.map((r) => r.dayNumber));
  const topics =
    DEFAULT_TOPICS_BY_FAMILY[examFamily] ?? DEFAULT_TOPICS_BY_FAMILY.default;
  const third = Math.max(1, Math.floor(totalDays / 3));

  const toInsert = [];
  for (let day = 1; day <= totalDays; day++) {
    if (existingSet.has(day)) continue;
    const phase = day <= third ? 1 : day <= third * 2 ? 2 : 3;
    const topic = topics[(day - 1) % topics.length];
    toInsert.push({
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
    });
  }

  if (toInsert.length > 0) {
    await col.examDailyPlans.insertMany(toInsert, { ordered: false }).catch(() => {});
  }
}

export async function recordStudyProgress(opts: {
  examId: string;
  dayNumber: number;
  addedMinutes?: number;
  markSlot?: "morning" | "afternoon" | "evening";
  forceBonusOnAlreadyDone?: boolean;
  addBonus?: boolean;
}) {
  const col = await getCollections();
  const plan = await col.examDailyPlans.findOne({
    examId: opts.examId,
    dayNumber: opts.dayNumber,
  });

  if (!plan) return;

  const nextMin = plan.minutesSpent + Math.max(0, opts.addedMinutes ?? 0);

  let nextMorning = plan.morningStatus;
  let nextAfternoon = plan.afternoonStatus;
  let nextEvening = plan.eveningStatus;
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

  await col.examDailyPlans.updateOne(
    { id: plan.id },
    {
      $set: {
        minutesSpent: nextMin,
        morningStatus: nextMorning,
        afternoonStatus: nextAfternoon,
        eveningStatus: nextEvening,
        bonusDrills: plan.bonusDrills + addBonus,
        completedAt: allDone ? plan.completedAt ?? new Date().toISOString() : plan.completedAt,
      },
    }
  );
}
