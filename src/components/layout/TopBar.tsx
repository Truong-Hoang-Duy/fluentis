import {
  computeExamOverall,
  daysUntilDate,
  formatExamScoreFull,
} from "../../lib/examUtils";
import type { DailyPlan, ExamTrack, LearnerProfile } from "../../types/vstep";
import {
  IconMaximize,
  IconMoon,
  IconSidebarLeft,
  IconSidebarRight,
  IconSun,
} from "../common/Icons";

interface TopBarProps {
  activeExam: ExamTrack;
  examTracks: ExamTrack[];
  isHubActive: boolean;
  profile: LearnerProfile;
  todayPlan: DailyPlan;
  darkMode: boolean;
  navMode: "full" | "compact" | "hidden";
  panelOpen: boolean;
  focusMode: boolean;
  pendingCount: number;
  onOpenHub: () => void;
  onQuickSwitchExam: (examId: string) => void;
  onToggleTheme: () => void;
  onCycleNav: () => void;
  onTogglePanel: () => void;
  onToggleFocus: () => void;
  onChangeDay: (nextDay: number) => void;
}

export function TopBar({
  activeExam,
  examTracks,
  isHubActive,
  profile,
  todayPlan,
  darkMode,
  navMode,
  panelOpen,
  focusMode,
  pendingCount,
  onOpenHub,
  onQuickSwitchExam,
  onToggleTheme,
  onCycleNav,
  onTogglePanel,
  onToggleFocus,
  onChangeDay,
}: TopBarProps) {
  const overall = computeExamOverall(activeExam);
  const remainingDays = daysUntilDate(activeExam.examTargetDate);
  const isOverdrive =
    todayPlan.bonusDrills > 0 || todayPlan.minutesSpent > profile.dailyFloorMinutes;

  const slots: Array<{ key: string; label: string; status: string }> = [
    { key: "m", label: "Sáng", status: todayPlan.morningStatus },
    { key: "a", label: "Chiều", status: todayPlan.afternoonStatus },
    { key: "e", label: "Tối", status: todayPlan.eveningStatus },
  ];

  const navBtnLabel =
    navMode === "full" ? "Thu menu" : navMode === "compact" ? "Ẩn menu" : "Mở menu";

  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3">
      {/* Trái: Nút thu menu + Thương hiệu ExamHub + Chọn nhanh kỳ thi + Ngày lộ trình */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onCycleNav}
          className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
          title={`${navBtnLabel} ([)`}
          aria-label={navBtnLabel}
        >
          <IconSidebarLeft />
          <span className="hidden sm:inline">
            {navMode === "hidden" ? "Mở" : navMode === "compact" ? "Gọn" : "Thu"}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenHub}
          title="Về Màn hình Tổng (Exam Hub)"
          className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-0.5 text-[13.5px] font-bold tracking-tight transition ${
            isHubActive
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          }`}
        >
          <span>
            EXAM<span className="text-[var(--accent)]">HUB</span>
          </span>
        </button>

        <select
          aria-label="Chuyển kỳ thi đang học"
          value={activeExam.id}
          onChange={(e) => onQuickSwitchExam(e.target.value)}
          className="cursor-pointer rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--accent)] outline-none"
        >
          {examTracks.map((tr) => (
            <option key={tr.id} value={tr.id}>
              {tr.name} · {tr.targetLabel}
            </option>
          ))}
        </select>

        <div className="h-3.5 w-px bg-[var(--border-hairline)]" />

        <div className="flex items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11.5px]">
          <button
            type="button"
            disabled={activeExam.currentDay <= 1}
            onClick={() => onChangeDay(activeExam.currentDay - 1)}
            className="cursor-pointer px-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
            title="Ngày trước"
          >
            ‹
          </button>
          <span className="font-mono-num whitespace-nowrap font-semibold text-[var(--ink-primary)]">
            Ngày {activeExam.currentDay}/{activeExam.totalDays}
          </span>
          <button
            type="button"
            disabled={activeExam.currentDay >= activeExam.totalDays}
            onClick={() => onChangeDay(activeExam.currentDay + 1)}
            className="cursor-pointer px-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
            title="Ngày tiếp"
          >
            ›
          </button>
        </div>

        <span className="hidden truncate text-[11.5px] text-[var(--ink-secondary)] xl:inline">
          {activeExam.examTargetDate.slice(0, 7)} ·{" "}
          <strong className="font-mono-num text-[var(--ink-primary)]">
            còn {remainingDays} ngày
          </strong>
        </span>
      </div>

      {/* Giữa: 3 phiên gọn */}
      <div className="hidden items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 lg:flex">
        {slots.map((s) => {
          const done = s.status === "done";
          const lite = s.status === "lite";
          return (
            <span
              key={s.key}
              className={`flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                done
                  ? "bg-[var(--success-soft)] text-[var(--success)]"
                  : lite
                    ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                    : "text-[var(--ink-secondary)]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  done
                    ? "bg-[var(--success)]"
                    : lite
                      ? "bg-[var(--gold)]"
                      : "bg-[var(--border-strong)]"
                }`}
              />
              {s.label}
            </span>
          );
        })}
        {isOverdrive && (
          <span className="rounded-md bg-[var(--gold-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--gold)]">
            +{todayPlan.bonusDrills}
          </span>
        )}
      </div>

      {/* Phải: Dự đoán theo thang kỳ thi + Tập trung (F) + Sáng/Tối + Gia sư (]) */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          title={`Điểm ước tính hiện tại của ${activeExam.name}`}
          className="flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11.5px]"
        >
          <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
            {formatExamScoreFull(overall, activeExam)}
          </span>
          <span className="hidden text-[var(--ink-muted)] sm:inline">
            → {activeExam.targetLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleFocus}
          className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[11.5px] font-medium transition ${
            focusMode
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          }`}
          title="Ẩn cả 2 thanh bên để khung học chiếm 100% màn hình (phím F)"
        >
          <IconMaximize />
          <span className="hidden md:inline">{focusMode ? "Thoát" : "Tập trung"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex cursor-pointer items-center justify-center rounded-md border border-[var(--border-hairline)] p-1.5 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          title={darkMode ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
          aria-label="Đổi giao diện Sáng / Tối"
        >
          {darkMode ? <IconSun /> : <IconMoon />}
        </button>

        <button
          type="button"
          onClick={onTogglePanel}
          className={`relative flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[11.5px] font-medium transition ${
            panelOpen
              ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              : "border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          }`}
          title="Ẩn/mở Góc Gia Sư bên phải (phím ])"
        >
          <IconSidebarRight />
          <span className="hidden sm:inline">{panelOpen ? "Gia sư" : "Mở gia sư"}</span>
          {!panelOpen && pendingCount > 0 && (
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
          )}
        </button>
      </div>
    </header>
  );
}
