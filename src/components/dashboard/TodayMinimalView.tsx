import { useState } from "react";
import { daysUntilDate } from "../../lib/examUtils";
import { GRAMMAR_TAXONOMY } from "../../lib/grammar";
import type {
  ContentStockItem,
  DashboardResponse,
  GrammarCode,
  SessionStatus,
} from "../../types/vstep";
import {
  IconAfternoon,
  IconAward,
  IconCheck,
  IconClock,
  IconCompass,
  IconFlame,
  IconMoon,
  IconPlay,
  IconSparkles,
  IconSunrise,
  IconVideo,
} from "../common/Icons";
import type {
  GuidedStep,
  PracticeSkillTab,
  SessionPeriod,
  StudyIntensity,
} from "../layout/GuidedSessionBar";
import { Badge, Button, SegmentedControl } from "../ui/Primitives";
import { SkillProgress } from "./SkillProgress";

interface TodayMinimalViewProps {
  data: DashboardResponse;
  busy: boolean;
  intensity: StudyIntensity;
  /** Danh sách bước học của hôm nay — dùng chung với thanh dẫn đường */
  steps: GuidedStep[];
  /** Số giây học thật đồng hồ đã đếm trong phiên mở app này */
  sessionStudySeconds: number;
  onChangeIntensity: (next: StudyIntensity) => void;
  onStartPeriod: (period: SessionPeriod) => void;
  onToggleSlotQuick: (
    slot: "morningStatus" | "afternoonStatus" | "eveningStatus",
    next: SessionStatus
  ) => void;
  onOpenStep: (step: GuidedStep) => void;
  onOpenSkill: (skill: PracticeSkillTab) => void;
  onOpenReview: () => void;
  onOpenExamRoom: () => void;
  onOpenGuide: () => void;
  onChangeDay: (day: number) => void;
  onInspectGrammar: (code: GrammarCode) => void;
  onLogOfflineMinutes: (minutes: number) => void;
}

const INTENSITY_PRESETS: Record<
  StudyIntensity,
  {
    totalMin: number;
    morningMin: number;
    afternoonMin: number;
    eveningMin: number;
    summaryVi: string;
  }
> = {
  intensive: {
    totalMin: 120,
    morningMin: 35,
    afternoonMin: 45,
    eveningMin: 40,
    summaryVi: "Chế độ Tăng tốc (120 phút/ngày: Sáng 35p · Chiều 45p · Tối 40p)",
  },
  standard: {
    totalMin: 90,
    morningMin: 25,
    afternoonMin: 35,
    eveningMin: 30,
    summaryVi: "Chế độ Tiêu chuẩn (90 phút/ngày: Sáng 25p · Chiều 35p · Tối 30p)",
  },
  lite: {
    totalMin: 45,
    morningMin: 12,
    afternoonMin: 18,
    eveningMin: 15,
    summaryVi: "Chế độ Ngày bận (45 phút/ngày: Sáng 12p · Chiều 18p · Tối 15p)",
  },
};

/** Số bài MỚI cần cho 7 ngày tới theo lịch học hiện tại */
const WEEKLY_NEED: Record<ContentStockItem["skill"], number> = {
  listening: 7,
  reading: 4,
  writing: 4,
  speaking: 7,
  grammar: 2,
  vocab: 2,
};
const WEEKLY_NEW_WORDS_NEED = 70;

export function TodayMinimalView({
  data,
  busy,
  intensity,
  steps,
  sessionStudySeconds,
  onChangeIntensity,
  onStartPeriod,
  onToggleSlotQuick,
  onOpenStep,
  onOpenSkill,
  onOpenReview,
  onOpenExamRoom,
  onOpenGuide,
  onChangeDay,
  onInspectGrammar,
  onLogOfflineMinutes,
}: TodayMinimalViewProps) {
  const {
    activeExam,
    todayPlan,
    dueReviewCount,
    streakDays,
    topGrammarWeaknesses,
  } = data;
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [offlineMinutes, setOfflineMinutes] = useState("30");

  const preset = INTENSITY_PRESETS[intensity];
  const daysLeft = daysUntilDate(activeExam.examTargetDate);
  const isEvenDay = activeExam.currentDay % 2 === 0;
  const isAptis = activeExam.examFamily === "aptis";

  const morningDone = todayPlan.morningStatus !== "pending";
  const afternoonDone = todayPlan.afternoonStatus !== "pending";
  const eveningDone = todayPlan.eveningStatus !== "pending";
  const doneCount = [morningDone, afternoonDone, eveningDone].filter(Boolean).length;
  const progressPct = Math.round((doneCount / 3) * 100);

  const nextRecommendedPeriod: "morning" | "afternoon" | "evening" = !morningDone
    ? "morning"
    : !afternoonDone
      ? "afternoon"
      : "evening";

  const nextCtaLabel =
    doneCount === 3
      ? "Ôn thêm 1 vòng tự chọn"
      : nextRecommendedPeriod === "morning"
        ? `Bắt đầu Buổi Sáng (${preset.morningMin} phút)`
        : nextRecommendedPeriod === "afternoon"
          ? `Tiếp tục Buổi Chiều (${preset.afternoonMin} phút)`
          : `Buổi Tối & ôn FSRS (${preset.eveningMin} phút)`;

  // ---------------------------------------------------------------------------
  // Kho bài còn MỚI (chưa làm) — báo trước khi cạn bài để không phải làm lại bài cũ
  // ---------------------------------------------------------------------------
  const stock = data.contentStock;
  const stockItems = stock?.items ?? [];
  const lowItems = stockItems.filter((it) => it.fresh < WEEKLY_NEED[it.skill]);
  const lowWords = (stock?.newWords ?? 0) < WEEKLY_NEW_WORDS_NEED;
  const stockLow = Boolean(stock) && (lowItems.length > 0 || lowWords);
  const weekFrom = activeExam.currentDay;
  const weekTo = Math.min(activeExam.totalDays, activeExam.currentDay + 6);

  const stockSummary = stockItems.map((it) => `${it.labelVi} ${it.fresh}`).join(" · ");
  const weeklyPrompt = [
    `Tạo bài cho 7 ngày tới (Ngày ${weekFrom}–${weekTo}) của lộ trình ${activeExam.name}, gắn dayNumber cho từng ngày và đẩy lên web bằng pnpm vstep push-exercise (làm đúng mục "Tạo bài theo tuần" trong skill vstep-coach):`,
    "- 7 bài Listening (5–8 câu/bài, maxExamPlays 2, trộn giọng UK/AU/US)",
    "- 4 bài Reading (xoay vòng Part 1–4 của Aptis)",
    "- 4 đề Writing đủ 4 Part (Part 4 có register \"informal\" cho email bạn và \"formal\" cho email quản lý)",
    "- 7 đề Speaking (Part 1–3 prepSeconds 0; Part 4 prepSeconds 60)",
    "- 2 bộ Core Grammar 10 câu (content.mcqItems) + 1 bài từ vựng có 2 bộ nối từ (content.matchingSets)",
    "- 1 gói 80–100 từ B1–B2 mới (content.wordList), không trùng từ đã có",
    `Kho hiện còn bài chưa làm: ${stockSummary}${stock ? ` · Từ mới ${stock.newWords}` : ""}.`,
  ].join("\n");

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(weeklyPrompt);
      setCopyToast("Đã copy — dán vào chat Antigravity (Cmd+V)");
    } catch {
      setCopyToast("Không copy được — hãy chọn & copy đoạn yêu cầu bên dưới");
    }
    setTimeout(() => setCopyToast(null), 3500);
  };

  const third = Math.max(1, Math.floor(activeExam.totalDays / 3));
  const roadmapStages = isAptis
    ? [
        {
          phase: 1,
          range: `Ngày 1–${third}`,
          title: "Chặng 1 · Nền từ vựng & Core",
          goal: "10–15 từ mới/ngày · Core ≥ 34 · đổi giọng văn email & khung tả tranh",
        },
        {
          phase: 2,
          range: `Ngày ${third + 1}–${third * 2}`,
          title: "Chặng 2 · Kéo Listening & Reading lên B2",
          goal: "Nghe ≥ 34 · Đọc ≥ 38 · Core ≥ 38 · Writing ≥ 34 nhờ viết lại theo nhận xét",
        },
        {
          phase: 3,
          range: `Ngày ${third * 2 + 1}–${activeExam.totalDays}`,
          title: "Chặng 3 · Thi thử bấm giờ",
          goal: "Đề chính thức mỗi 2 tuần · Writing ≥ 40 · Speaking bíp liên hoàn",
        },
      ]
    : [
        {
          phase: 1,
          range: `Ngày 1–${third}`,
          title: "Chặng 1 · Nền Tảng Từ & Ngữ Pháp",
          goal: "Vá lỗi G01–G11 & tích lũy từ cốt lõi",
        },
        {
          phase: 2,
          range: `Ngày ${third + 1}–${third * 2}`,
          title: "Chặng 2 · Tăng Tốc 4 Kỹ Năng",
          goal: "Luyện khung Viết & Nói chuẩn cấu trúc",
        },
        {
          phase: 3,
          range: `Ngày ${third * 2 + 1}–${activeExam.totalDays}`,
          title: "Chặng 3 · Thực Chiến Phòng Thi",
          goal: `Chạm đích ${activeExam.targetLabel}`,
        },
      ];

  const sessionCards: Array<{
    period: "morning" | "afternoon" | "evening";
    slotField: "morningStatus" | "afternoonStatus" | "eveningStatus";
    status: SessionStatus;
    badgeTime: string;
    minutes: number;
    title: string;
    note: string;
    accentIconBg: string;
    icon: React.ReactNode;
  }> = [
    {
      period: "morning",
      slotField: "morningStatus",
      status: todayPlan.morningStatus,
      badgeTime: `${preset.morningMin} phút · Từ mới & Nghe`,
      minutes: preset.morningMin,
      title: "Buổi Sáng · Từ mới, Core & Nghe",
      note: "Nạp từ mới khi đầu óc tỉnh táo, rồi luyện Core và nghe bài mới.",
      accentIconBg: "bg-amber-500/12 text-[var(--gold)]",
      icon: <IconSunrise />,
    },
    {
      period: "afternoon",
      slotField: "afternoonStatus",
      status: todayPlan.afternoonStatus,
      badgeTime: `${preset.afternoonMin} phút · Đọc & Viết`,
      minutes: preset.afternoonMin,
      title: isEvenDay ? "Buổi Chiều · Writing Part 4 & Viết lại" : "Buổi Chiều · Reading & Writing ngắn",
      note: isEvenDay
        ? "Viết cặp email đổi giọng văn, rồi viết lại một bài đã chấm theo nhận xét."
        : "Đọc một bài mới không mở bản dịch, rồi luyện Writing Part 1–3.",
      accentIconBg: "bg-indigo-500/12 text-[var(--accent)]",
      icon: <IconAfternoon />,
    },
    {
      period: "evening",
      slotField: "eveningStatus",
      status: todayPlan.eveningStatus,
      badgeTime: `${preset.eveningMin} phút · Nói & Ôn thẻ`,
      minutes: preset.eveningMin,
      title: "Buổi Tối · Speaking & ôn FSRS",
      note: "Nói có tiếng bíp như phòng thi, rồi quét sạch thẻ đến hạn trước khi ngủ.",
      accentIconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
      icon: <IconMoon />,
    },
  ];

  const sessionMinutesLive = Math.floor(sessionStudySeconds / 60);

  return (
    <div className="thin-scroll h-full overflow-y-auto px-3.5 pt-4 pb-20 sm:px-6 sm:py-5 md:pb-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        {/* =====================================================================
            1. HERO — NGÀY HỌC (TỰ CHUYỂN THEO LỊCH), CƯỜNG ĐỘ & TIẾN ĐỘ 3 BUỔI
           ===================================================================== */}
        <section className="card-elevated relative overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12px]"
                title="Ngày học tự chuyển theo lịch mỗi sáng. Bấm ‹ › chỉ để xem/làm bù ngày khác trong hôm nay."
              >
                <button
                  type="button"
                  disabled={activeExam.currentDay <= 1}
                  onClick={() => onChangeDay(activeExam.currentDay - 1)}
                  className="cursor-pointer rounded-full px-2 py-0.5 font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                >
                  ‹
                </button>
                <span className="font-mono-num px-1.5 font-bold text-[var(--ink-primary)]">
                  Ngày {activeExam.currentDay}/{activeExam.totalDays}
                </span>
                <button
                  type="button"
                  disabled={activeExam.currentDay >= activeExam.totalDays}
                  onClick={() => onChangeDay(activeExam.currentDay + 1)}
                  className="cursor-pointer rounded-full px-2 py-0.5 font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                >
                  ›
                </button>
              </div>

              <Badge tone="accent">
                <IconSparkles className="h-3 w-3" />
                <span>
                  {isEvenDay ? "Ngày chẵn · Nghe thi & Writing Part 4" : "Ngày lẻ · Core, Đọc & Writing ngắn"}
                </span>
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={streakDays > 0 ? "gold" : "neutral"}
                title={`Chuỗi ngày học liên tiếp · Tổng số ngày đã học: ${data.activeDaysCount ?? 0}`}
              >
                <IconFlame className="h-3.5 w-3.5" />
                <span>Chuỗi {streakDays} ngày liên tiếp</span>
              </Badge>
              <Badge
                tone="neutral"
                title="Phút học = thời gian bạn thật sự thao tác trong các màn học (không tính khi bỏ máy quá 5 phút)."
              >
                <IconClock className="h-3.5 w-3.5" />
                <span>
                  Đã học {todayPlan.minutesSpent}/{preset.totalMin}p (thật) · Còn {daysLeft} ngày thi
                </span>
              </Badge>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="text-[20px] font-bold tracking-tight text-[var(--ink-primary)] sm:text-[22px]">
                {todayPlan.topicVi}
              </h1>
              <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {preset.summaryVi}. Ngày học tự chuyển theo lịch; mỗi màn tự mở{" "}
                <strong>bài chưa làm</strong> trước.
                {sessionMinutesLive > 0 && (
                  <span className="text-[var(--ink-muted)]">
                    {" "}
                    Phiên này đã đếm {sessionMinutesLive} phút học thật.
                  </span>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[11.5px] font-semibold text-[var(--ink-muted)]">
                  Quỹ thời gian hôm nay:
                </span>
                <SegmentedControl
                  size="sm"
                  value={intensity}
                  onChange={onChangeIntensity}
                  items={[
                    { id: "intensive", label: "🔥 Tăng tốc 120p" },
                    { id: "standard", label: "⚡ Chuẩn 90p" },
                    { id: "lite", label: "🌱 Ngày bận 45p" },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="lg"
                leftIcon={<IconPlay />}
                onClick={() =>
                  onStartPeriod(doneCount === 3 ? "all" : nextRecommendedPeriod)
                }
              >
                {nextCtaLabel}
              </Button>
              <Button
                variant="soft"
                size="lg"
                leftIcon={<IconCompass />}
                onClick={onOpenGuide}
              >
                Cẩm nang dạng bài
              </Button>
            </div>
          </div>

          {/* Thanh tiến trình hoàn thành 3 buổi trong ngày */}
          <div className="mt-4 space-y-1.5 border-t border-[var(--border-hairline)] pt-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <div className="flex items-center gap-3 font-semibold">
                <span
                  className={
                    morningDone ? "text-[var(--success)]" : "text-[var(--ink-secondary)]"
                  }
                >
                  {morningDone ? "✓" : "○"} Sáng ({preset.morningMin}p)
                </span>
                <span
                  className={
                    afternoonDone
                      ? "text-[var(--success)]"
                      : "text-[var(--ink-secondary)]"
                  }
                >
                  {afternoonDone ? "✓" : "○"} Chiều ({preset.afternoonMin}p)
                </span>
                <span
                  className={
                    eveningDone ? "text-[var(--success)]" : "text-[var(--ink-secondary)]"
                  }
                >
                  {eveningDone ? "✓" : "○"} Tối ({preset.eveningMin}p)
                </span>
              </div>
              <span className="font-mono-num font-bold text-[var(--accent)]">
                {doneCount}/3 buổi · {preset.totalMin} phút/ngày
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
          </div>
        </section>

        {/* =====================================================================
            2. KHO BÀI CÒN MỚI + CẨM NANG (Video & tranh chuyển thành tuỳ chọn)
           ===================================================================== */}
        <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div
            className={`card-elevated flex flex-col gap-2.5 rounded-2xl p-3.5 ${
              stockLow ? "border-amber-500/50" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[var(--ink-primary)]">
                Kho bài còn mới (chưa làm)
              </h2>
              <Badge tone={stockLow ? "gold" : "success"}>
                {stockLow ? "Sắp cạn — cần tạo thêm" : "Đủ cho 7 ngày"}
              </Badge>
            </div>

            {stock ? (
              <div className="grid grid-cols-2 gap-1.5 text-[11.5px] sm:grid-cols-4">
                {stockItems.map((it) => {
                  const need = WEEKLY_NEED[it.skill];
                  const tone =
                    it.fresh === 0
                      ? "text-[var(--danger)]"
                      : it.fresh < need
                        ? "text-[var(--gold)]"
                        : "text-[var(--success)]";
                  return (
                    <div
                      key={it.skill}
                      className="rounded-lg bg-[var(--bg-subtle)]/70 px-2 py-1.5"
                      title={`Cần khoảng ${need} bài mới cho 7 ngày tới`}
                    >
                      <div className="truncate text-[var(--ink-muted)]">{it.labelVi}</div>
                      <div className={`font-mono-num font-bold ${tone}`}>
                        {it.fresh}/{it.total}
                      </div>
                    </div>
                  );
                })}
                <div
                  className="rounded-lg bg-[var(--bg-subtle)]/70 px-2 py-1.5"
                  title={`Cần khoảng ${WEEKLY_NEW_WORDS_NEED} từ mới cho 7 ngày tới`}
                >
                  <div className="truncate text-[var(--ink-muted)]">Từ mới chưa học</div>
                  <div
                    className={`font-mono-num font-bold ${
                      (stock.newWords ?? 0) === 0
                        ? "text-[var(--danger)]"
                        : lowWords
                          ? "text-[var(--gold)]"
                          : "text-[var(--success)]"
                    }`}
                  >
                    {stock.newWords}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[var(--ink-muted)]">Đang tính kho bài…</p>
            )}

            <p className="text-[11.5px] leading-snug text-[var(--ink-secondary)]">
              Làm lại bài cũ chỉ giúp nhớ đáp án, không làm bạn giỏi lên — và không được tính vào điểm
              ước tính. Mỗi Chủ nhật, nhờ Antigravity tạo bài cho 7 ngày tới.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant={stockLow ? "primary" : "soft"} size="xs" onClick={() => void handleCopyPrompt()}>
                Copy yêu cầu tạo bài 7 ngày (Ngày {weekFrom}–{weekTo})
              </Button>
              {copyToast && (
                <span className="text-[11px] font-semibold text-[var(--success)]">{copyToast}</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            <div
              onClick={onOpenGuide}
              className="card-elevated group flex cursor-pointer items-center gap-3.5 overflow-hidden rounded-2xl p-3.5 transition hover:border-[var(--accent)]"
            >
              <img
                src="/images/aptis/lecture-hall.jpg"
                alt="Cẩm nang dạng bài /huong-dan"
                className="h-18 w-24 shrink-0 rounded-xl object-cover transition duration-300 group-hover:scale-104"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Badge tone="gold" className="font-mono-num">
                    /huong-dan
                  </Badge>
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    5 Bài thi · 18 Phần
                  </span>
                </div>
                <h2 className="mt-1 truncate text-[14px] font-bold text-[var(--ink-primary)]">
                  Mô tả toàn bộ dạng bài sẽ ra & cách làm
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenSkill("video")}
              className="card-elevated flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
            >
              <IconVideo className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
              <span className="min-w-0 flex-1 text-[12px] text-[var(--ink-secondary)]">
                <strong className="text-[var(--ink-primary)]">Phòng Video & Tranh</strong> — tuỳ chọn
                cuối tuần (không còn trong lịch hằng ngày)
              </span>
              <span className="text-[var(--accent)]">→</span>
            </button>
          </div>
        </section>

        {/* =====================================================================
            3. BA THẺ BUỔI HỌC — DÙNG ĐÚNG DANH SÁCH BƯỚC CỦA LỊCH HÔM NAY
           ===================================================================== */}
        <section className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {sessionCards.map((card) => {
            const isDone = card.status === "done";
            const isLite = card.status === "lite";
            const completed = isDone || isLite;
            const isRecommended = !completed && nextRecommendedPeriod === card.period;
            const cardSteps = steps.filter((s) => s.period === card.period);

            return (
              <div
                key={card.period}
                className={`card-elevated flex flex-col justify-between rounded-2xl p-4 transition-all ${
                  completed
                    ? "border-emerald-500/45 bg-[var(--success-soft)]/25"
                    : isRecommended
                      ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/35"
                      : "hover:border-[var(--border-strong)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-xl ${card.accentIconBg}`}
                      >
                        {card.icon}
                      </div>
                      <div>
                        <h2 className="text-[14px] font-bold text-[var(--ink-primary)]">
                          {card.title}
                        </h2>
                        <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {card.badgeTime}
                        </div>
                      </div>
                    </div>

                    {completed ? (
                      <Badge tone="success">
                        <IconCheck className="h-3 w-3" />
                        <span>Xong</span>
                      </Badge>
                    ) : isRecommended ? (
                      <Badge tone="accent">Đến lượt</Badge>
                    ) : null}
                  </div>

                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                    {card.note}
                  </p>

                  <div className="mt-3 space-y-1.5">
                    {cardSteps.map((st, idx) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onOpenStep(st)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-3 py-2 text-left text-[12px] font-semibold text-[var(--ink-primary)] transition hover:border-[var(--accent)] hover:bg-[var(--bg-surface)]"
                        title={st.hint ?? st.title}
                      >
                        <span className="line-clamp-2">
                          {idx + 1}. {st.title}
                        </span>
                        <span className="font-mono-num ml-1 shrink-0 text-[11px] text-[var(--accent)]">
                          {st.minutes}p →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <Button
                    variant={completed ? "secondary" : isRecommended ? "primary" : "soft"}
                    size="sm"
                    onClick={() => onStartPeriod(card.period)}
                    className="flex-1"
                  >
                    {completed ? "Học lại buổi này" : `▶ Vào học (${card.minutes}p)`}
                  </Button>

                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={busy}
                    title="Chỉ đổi trạng thái buổi học — phút học vẫn tính theo thời gian thật"
                    onClick={() =>
                      onToggleSlotQuick(card.slotField, completed ? "pending" : "done")
                    }
                  >
                    {completed ? "Hoàn tác" : "✓ Xong"}
                  </Button>
                </div>
              </div>
            );
          })}
        </section>

        {/* =====================================================================
            4. BẢN ĐỒ 3 CHẶNG TỚI NGÀY THI
           ===================================================================== */}
        <section className="card-elevated rounded-2xl p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[var(--ink-primary)]">
              Bản đồ 3 chặng ({activeExam.name} → {activeExam.targetLabel})
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-[var(--ink-muted)]">
                Đang ở Chặng {todayPlan.phase}/3
              </span>
              <Button
                variant="secondary"
                size="xs"
                leftIcon={<IconAward />}
                onClick={onOpenExamRoom}
              >
                Phòng thi thử
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {roadmapStages.map((st) => {
              const active = todayPlan.phase === st.phase;
              const passed = todayPlan.phase > st.phase;
              return (
                <div
                  key={st.phase}
                  className={`rounded-xl border p-3 transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/55"
                      : passed
                        ? "border-emerald-500/35 bg-[var(--success-soft)]/40"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono-num font-bold text-[var(--accent)]">
                      {st.range}
                    </span>
                    {active && <Badge tone="accent">Đang chạy</Badge>}
                    {passed && <Badge tone="success">Đã qua</Badge>}
                  </div>
                  <div className="mt-1 text-[13px] font-bold text-[var(--ink-primary)]">
                    {st.title}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                    {st.goal}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =====================================================================
            5. ĐIỂM KỸ NĂNG · LỖI CÁ NHÂN (CÓ ĐẾM ĐÃ KHẮC PHỤC) · GHI PHÚT NGOÀI APP
           ===================================================================== */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="card-elevated rounded-2xl p-4 sm:p-5 lg:col-span-7">
            <SkillProgress exam={activeExam} />
          </div>

          <div className="card-elevated flex flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                  3 lỗi cá nhân ưu tiên sửa
                </h3>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {data.grammarErrorTotals
                    ? `Đã khắc phục ${data.grammarErrorTotals.resolved}/${
                        data.grammarErrorTotals.resolved + data.grammarErrorTotals.unresolved
                      }`
                    : "Bấm xem mẫu chuẩn"}
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {topGrammarWeaknesses.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--ink-muted)]">
                    Không còn lỗi ngữ pháp nào chưa khắc phục.
                  </p>
                ) : (
                  topGrammarWeaknesses.map((w) => {
                    const rule = GRAMMAR_TAXONOMY[w.code];
                    return (
                      <button
                        key={w.code}
                        type="button"
                        onClick={() => onInspectGrammar(w.code)}
                        className="w-full cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-3 text-left transition hover:border-[var(--accent)] hover:bg-[var(--bg-surface)]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            <strong className="font-mono-num mr-1.5 text-[var(--danger)]">
                              {w.code}
                            </strong>
                            {rule?.nameVi ?? w.code}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            <Badge tone="danger">{w.count} chưa sửa</Badge>
                            {(w.resolvedCount ?? 0) > 0 && (
                              <Badge tone="success">{w.resolvedCount} đã sửa</Badge>
                            )}
                          </span>
                        </div>
                        {w.latestFixed && (
                          <div className="mt-1 truncate text-[11.5px] font-medium text-[var(--success)]">
                            ✓ {w.latestFixed}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
              <p className="mt-2 text-[10.5px] leading-snug text-[var(--ink-muted)]">
                Một lỗi được tính là đã khắc phục khi thẻ sửa lỗi của nó nhớ vững ≥ 14 ngày (hoặc bạn bấm
                "Đã thuộc hẳn"). Chấm "Quên" sẽ mở lại lỗi.
              </p>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[var(--ink-secondary)]">
                  Kho FSRS đến hạn:{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {dueReviewCount} thẻ
                  </strong>
                </span>
                <Button variant="soft" size="xs" onClick={onOpenReview}>
                  Ôn thẻ ngay →
                </Button>
              </div>

              <form
                className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)]"
                onSubmit={(e) => {
                  e.preventDefault();
                  const m = Number(offlineMinutes);
                  if (Number.isFinite(m) && m >= 1) onLogOfflineMinutes(m);
                }}
              >
                <span>Học ngoài app (VD làm đề PDF):</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={offlineMinutes}
                  onChange={(e) => setOfflineMinutes(e.target.value)}
                  className="font-mono-num w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[12px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                />
                <span>phút</span>
                <Button variant="ghost" size="xs" type="submit" disabled={busy}>
                  Ghi
                </Button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
