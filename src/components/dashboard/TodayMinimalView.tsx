import { daysUntilDate } from "../../lib/examUtils";
import { GRAMMAR_TAXONOMY } from "../../lib/grammar";
import type {
  DashboardResponse,
  GrammarCode,
  SessionStatus,
} from "../../types/vstep";
import {
  IconAward,
  IconBookOpen,
  IconCheck,
  IconClock,
  IconCompass,
  IconFlame,
  IconPlay,
  IconRefresh,
  IconSparkles,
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
  steps: GuidedStep[];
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
  onOpenContextualReview: () => void;
  onOpenExamRoom: () => void;
  onOpenGuide: () => void;
  onOpenGrammarHandbook: () => void;
  onChangeDay: (day: number) => void;
  onInspectGrammar: (code: GrammarCode) => void;
  onLogOfflineMinutes: (minutes: number) => void;
}

const INTENSITY_META: Record<
  StudyIntensity,
  { totalMin: number; label: string; desc: string }
> = {
  lite: {
    totalMin: 30,
    label: "30 phút",
    desc: "Gọn nhẹ — 3 bước rõ ràng trong 1 lần ngồi, dễ duy trì mỗi ngày.",
  },
  standard: {
    totalMin: 60,
    label: "60 phút",
    desc: "Tiêu chuẩn — thêm thời gian luyện nghe, đọc và viết sâu hơn.",
  },
  intensive: {
    totalMin: 90,
    label: "90 phút",
    desc: "Tăng tốc — phủ đều cả 4 kỹ năng cho ngày rảnh hoặc giai đoạn nước rút.",
  },
};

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
  onOpenReview,
  onOpenContextualReview,
  onOpenExamRoom,
  onOpenGuide,
  onOpenGrammarHandbook,
  onChangeDay,
  onInspectGrammar,
}: TodayMinimalViewProps) {
  const {
    activeExam,
    todayPlan,
    dueReviewCount,
    streakDays,
    topGrammarWeaknesses,
    contextualReview,
  } = data;
  const meta = INTENSITY_META[intensity];
  const daysLeft = daysUntilDate(activeExam.examTargetDate);
  const isEvenDay = activeExam.currentDay % 2 === 0;

  const slotStatuses: Record<"morningStatus" | "afternoonStatus" | "eveningStatus", SessionStatus> =
    {
      morningStatus: todayPlan.morningStatus,
      afternoonStatus: todayPlan.afternoonStatus,
      eveningStatus: todayPlan.eveningStatus,
    };

  const doneCount = [
    todayPlan.morningStatus !== "pending",
    todayPlan.afternoonStatus !== "pending",
    todayPlan.eveningStatus !== "pending",
  ].filter(Boolean).length;

  const totalMinPlanned = steps.reduce((acc, s) => acc + s.minutes, 0);
  const sessionMinutesLive = Math.floor(sessionStudySeconds / 60);
  const displayedMinutes = Math.max(todayPlan.minutesSpent, sessionMinutesLive);
  const progressPct = Math.min(
    100,
    Math.max(
      Math.round((doneCount / 3) * 100),
      Math.round((displayedMinutes / Math.max(1, meta.totalMin)) * 100)
    )
  );

  return (
    <div className="thin-scroll h-full overflow-y-auto px-3.5 pt-4 pb-20 sm:px-6 sm:py-5 md:pb-6">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        {/* =====================================================================
            KHỐI 1: BÀI HỌC HÔM NAY (TRỌNG TÂM DUY NHẤT — 3 BƯỚC RÕ RÀNG)
           ===================================================================== */}
        <section className="card-elevated rounded-2xl p-5 sm:p-6">
          {/* Dòng trạng thái gọn trên cùng */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12px]"
                title="Đổi ngày học nếu muốn xem trước hoặc học bù"
              >
                <button
                  type="button"
                  disabled={activeExam.currentDay <= 1}
                  onClick={() => onChangeDay(activeExam.currentDay - 1)}
                  className="cursor-pointer rounded-full px-2 py-0.5 font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-30"
                >
                  ‹
                </button>
                <span className="font-mono-num px-1.5 font-bold text-[var(--ink-primary)]">
                  Ngày {activeExam.currentDay}
                </span>
                <button
                  type="button"
                  disabled={activeExam.currentDay >= activeExam.totalDays}
                  onClick={() => onChangeDay(activeExam.currentDay + 1)}
                  className="cursor-pointer rounded-full px-2 py-0.5 font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-30"
                >
                  ›
                </button>
              </div>

              <Badge tone="accent">
                <IconSparkles className="h-3 w-3" />
                <span>
                  {isEvenDay
                    ? "Nhịp học: Ôn bài cũ → Luyện đề Core & Nghe/Viết"
                    : "Nhịp học: Ôn bài cũ → Luyện đề Core & Đọc hiểu"}
                </span>
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={streakDays > 0 ? "gold" : "neutral"}>
                <IconFlame className="h-3.5 w-3.5" />
                <span>{streakDays} ngày liên tiếp</span>
              </Badge>
              <Badge tone="neutral">
                <IconClock className="h-3.5 w-3.5" />
                <span>
                  {displayedMinutes}/{meta.totalMin} phút · Còn {daysLeft} ngày thi
                </span>
              </Badge>
            </div>
          </div>

          {/* Tiêu đề + chọn thời gian + 1 nút Bắt đầu lớn */}
          <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="text-[20px] font-bold tracking-tight text-[var(--ink-primary)] sm:text-[22px]">
                {todayPlan.topicVi}
              </h1>
              <p className="text-[13px] text-[var(--ink-secondary)]">{meta.desc}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
                  Thời gian hôm nay:
                </span>
                <SegmentedControl
                  size="sm"
                  value={intensity}
                  onChange={onChangeIntensity}
                  items={[
                    { id: "lite", label: "🌱 30 phút" },
                    { id: "standard", label: "⚡ 60 phút" },
                    { id: "intensive", label: "🔥 90 phút" },
                  ]}
                />
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              leftIcon={<IconPlay />}
              onClick={() => onStartPeriod("all")}
              className="shrink-0"
            >
              {doneCount >= 3
                ? "Ôn lại bài hôm nay"
                : `Bắt đầu học ngay (${totalMinPlanned}p)`}
            </Button>
          </div>

          {/* Thanh tiến độ đơn giản */}
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>

          {/* Danh sách 3–4 bước làm tuần tự (không còn chia Sáng/Chiều/Tối gây áp lực) */}
          <div className="mt-5 space-y-2.5">
            {steps.map((step, idx) => {
              const slotDone = step.slotToMark
                ? slotStatuses[step.slotToMark] !== "pending"
                : false;

              return (
                <div
                  key={step.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition sm:flex-row sm:items-center ${
                    slotDone
                      ? "border-emerald-500/40 bg-[var(--success-soft)]/30"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45 hover:border-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenStep(step)}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left"
                  >
                    <span
                      className={`font-mono-num mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold ${
                        slotDone
                          ? "bg-[var(--success)] text-white"
                          : "bg-[var(--accent)] text-white"
                      }`}
                    >
                      {slotDone ? <IconCheck className="h-3.5 w-3.5" /> : idx + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                          {step.title}
                        </span>
                        <span className="font-mono-num rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                          ~{step.minutes} phút
                        </span>
                      </div>
                      {step.subtitle && (
                        <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                          {step.subtitle}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 pl-10 sm:pl-0">
                    <Button
                      variant={slotDone ? "secondary" : "soft"}
                      size="sm"
                      onClick={() => onOpenStep(step)}
                    >
                      {slotDone ? "Làm lại" : "Vào học →"}
                    </Button>

                    {step.slotToMark && (
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busy}
                        onClick={() =>
                          onToggleSlotQuick(
                            step.slotToMark!,
                            slotDone ? "pending" : "done"
                          )
                        }
                        title={slotDone ? "Bỏ đánh dấu xong" : "Đánh dấu đã hoàn thành"}
                      >
                        {slotDone ? "Hoàn tác" : "✓ Xong"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gợi ý Ôn lại ngay Chiều/Tối cùng ngày khi vừa giải đề mới xong */}
          {contextualReview &&
            contextualReview.practicedTodayCount > 0 &&
            contextualReview.unreviewedCount > 0 && (
              <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/40 bg-[var(--gold-soft)]/55 p-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--ink-primary)]">
                    <IconRefresh className="h-3.5 w-3.5 text-[var(--gold)]" />
                    <span>
                      Đã có {contextualReview.unreviewedCount} đề vừa làm sẵn sàng để ôn sâu!
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
                    Bạn có thể <strong>ôn lại & ghi từ vựng từ đoạn văn ngay chiều/tối nay</strong>, hoặc để dành làm Bước 1 vào <strong>sáng ngày mai</strong>.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onOpenContextualReview}
                  className="shrink-0"
                >
                  Ôn đề vừa làm ngay →
                </Button>
              </div>
            )}
        </section>

        {/* =====================================================================
            KHỐI 2: TIẾN ĐỘ APTIS B2 & LỐI TẮT GỌN
           ===================================================================== */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="card-elevated rounded-2xl p-4 sm:p-5 lg:col-span-7">
            <SkillProgress exam={activeExam} />
          </div>

          <div className="card-elevated flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 lg:col-span-5">
            <div>
              <h2 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                Lỗi hay gặp cần nhớ
              </h2>
              <div className="mt-2.5 space-y-2">
                {topGrammarWeaknesses.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--ink-muted)]">
                    Chưa có lỗi tồn đọng. Sau khi bài Viết/Nói được chấm, các lỗi cần sửa sẽ tự
                    động hiện ở đây.
                  </p>
                ) : (
                  topGrammarWeaknesses.slice(0, 3).map((w) => {
                    const rule = GRAMMAR_TAXONOMY[w.code];
                    return (
                      <button
                        key={w.code}
                        type="button"
                        onClick={() => onInspectGrammar(w.code)}
                        className="w-full cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-2.5 text-left transition hover:border-[var(--accent)]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="truncate font-semibold text-[var(--ink-primary)]">
                            {rule?.nameVi ?? w.code}
                          </span>
                          <Badge tone="danger">{w.count} lần</Badge>
                        </div>
                        {w.latestFixed && (
                          <div className="mt-1 truncate text-[11.5px] text-[var(--success)]">
                            ✓ {w.latestFixed}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[var(--ink-secondary)]">
                  Thẻ cần ôn lại:{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {dueReviewCount} thẻ
                  </strong>
                </span>
                <Button variant="soft" size="xs" onClick={onOpenReview}>
                  Ôn thẻ ngay →
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  variant="soft"
                  size="sm"
                  fullWidth
                  leftIcon={<IconBookOpen />}
                  onClick={onOpenGrammarHandbook}
                  className="col-span-2"
                >
                  Tài liệu Ngữ pháp & Cấu trúc
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  leftIcon={<IconCompass />}
                  onClick={onOpenGuide}
                >
                  Cẩm nang thi
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  leftIcon={<IconAward />}
                  onClick={onOpenExamRoom}
                >
                  Phòng thi thử
                </Button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
