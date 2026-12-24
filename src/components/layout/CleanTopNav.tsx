import type { ExamTrack } from "../../types/vstep";
import { BrandLogo } from "../common/BrandLogo";
import {
  IconAward,
  IconBookOpen,
  IconCompass,
  IconLayers,
  IconMoon,
  IconSidebarRight,
  IconSparkles,
  IconSun,
} from "../common/Icons";
import { Button, SegmentedControl } from "../ui/Primitives";

export type MainTab =
  | "today"
  | "practice"
  | "exam_room"
  | "review"
  | "guide"
  | "diagnostic";

interface CleanTopNavProps {
  activeTab: MainTab;
  activeExam: ExamTrack;
  dueReviewCount: number;
  pendingCount: number;
  darkMode: boolean;
  drawerOpen: boolean;
  guidedActive: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenExamSwitcher: () => void;
  onToggleTheme: () => void;
  onToggleDrawer: () => void;
}

export function CleanTopNav({
  activeTab,
  dueReviewCount,
  pendingCount,
  darkMode,
  drawerOpen,
  guidedActive,
  onSelectTab,
  onToggleTheme,
  onToggleDrawer,
}: CleanTopNavProps) {
  const navValue: "today" | "practice" | "exam_room" | "review" =
    activeTab === "guide" || activeTab === "diagnostic" ? "today" : activeTab;

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3.5 backdrop-blur-md select-none sm:px-5">
      {/* Trái: Logo + Nhãn mục tiêu */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => onSelectTab("today")}
          className="group cursor-pointer rounded-xl py-0.5 pr-1 focus-visible:ring-2 focus-visible:ring-[var(--accent)]/35 focus-visible:outline-none"
          title="Fluentis — Tự học Aptis ESOL B2"
        >
          <BrandLogo size="sm" />
        </button>

        <span className="hidden items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink-secondary)] sm:inline-flex">
          <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
          <span>Aptis ESOL General · B2</span>
        </span>
      </div>

      {/* Giữa: 4 tab chính */}
      <div className="hidden md:block">
        <SegmentedControl
          value={navValue}
          onChange={(next) => onSelectTab(next)}
          items={[
            {
              id: "today",
              label: guidedActive ? "Đang học" : "Hôm nay",
              icon: <IconSparkles className="h-3.5 w-3.5" />,
            },
            {
              id: "practice",
              label: "Luyện kỹ năng",
              icon: <IconBookOpen className="h-3.5 w-3.5" />,
            },
            {
              id: "exam_room",
              label: "Thi thử",
              icon: <IconAward className="h-3.5 w-3.5" />,
            },
            {
              id: "review",
              label: "Ôn thẻ",
              icon: <IconLayers className="h-3.5 w-3.5" />,
              badge: dueReviewCount > 0 ? dueReviewCount : undefined,
            },
          ]}
        />
      </div>

      {/* Phải: Cẩm nang, Sáng/Tối, Chấm bài */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          variant={activeTab === "guide" ? "soft" : "ghost"}
          size="xs"
          leftIcon={<IconCompass className="h-3.5 w-3.5" />}
          onClick={() => onSelectTab("guide")}
          title="Xem cấu trúc đề thi Aptis ESOL & mẹo làm bài"
          className="hidden sm:inline-flex"
        >
          Cẩm nang
        </Button>

        <Button
          variant="secondary"
          size="xs"
          onClick={onToggleTheme}
          title={darkMode ? "Giao diện Sáng" : "Giao diện Tối"}
          aria-label="Đổi giao diện Sáng / Tối"
          className="!px-2 !py-1.5"
        >
          {darkMode ? <IconSun /> : <IconMoon />}
        </Button>

        <Button
          variant={drawerOpen ? "soft" : "secondary"}
          size="sm"
          leftIcon={<IconSidebarRight />}
          onClick={onToggleDrawer}
          title="Xem danh sách bài chờ chấm & kết quả đã chấm (phím ])"
        >
          <span>Chấm bài</span>
          {pendingCount > 0 && (
            <span className="font-mono-num ml-0.5 rounded-full bg-[var(--gold)] px-1.5 text-[10px] font-bold text-white">
              {pendingCount}
            </span>
          )}
        </Button>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activeTab,
  dueReviewCount,
  onSelectTab,
}: {
  activeTab: MainTab;
  dueReviewCount: number;
  onSelectTab: (tab: MainTab) => void;
}) {
  const items: Array<{
    id: MainTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: "today", label: "Hôm nay", icon: <IconSparkles /> },
    { id: "practice", label: "Kỹ năng", icon: <IconBookOpen /> },
    { id: "exam_room", label: "Thi thử", icon: <IconAward /> },
    {
      id: "review",
      label: "Ôn thẻ",
      icon: <IconLayers />,
      badge: dueReviewCount > 0 ? dueReviewCount : undefined,
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2 backdrop-blur-md select-none md:hidden">
      {items.map((it) => {
        const active = activeTab === it.id;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onSelectTab(it.id)}
            className={`relative flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition ${
              active ? "text-[var(--accent)]" : "text-[var(--ink-muted)]"
            }`}
          >
            <span className="relative">
              {it.icon}
              {it.badge !== undefined && (
                <span className="font-mono-num absolute -top-1.5 -right-3 rounded-full bg-[var(--accent)] px-1 text-[9.5px] font-bold text-white">
                  {it.badge}
                </span>
              )}
            </span>
            <span>{it.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
