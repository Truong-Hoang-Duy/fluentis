import type { ExamFamily, NavSection } from "../../types/vstep";

interface SideNavProps {
  active: NavSection;
  examName: string;
  examFamily: ExamFamily;
  examCount: number;
  mode: "full" | "compact" | "hidden";
  width: number;
  diagnosticDone: boolean;
  dueReviewCount: number;
  onSelect: (section: NavSection) => void;
  onStartResize: (e: React.MouseEvent) => void;
  onResetWidth: () => void;
}

export function SideNav({
  active,
  examName,
  examFamily,
  examCount,
  mode,
  width,
  diagnosticDone,
  dueReviewCount,
  onSelect,
  onStartResize,
  onResetWidth,
}: SideNavProps) {
  if (mode === "hidden") return null;

  const isCompact = mode === "compact";
  const isAptis = examFamily === "aptis";

  const navItems: Array<{
    id: NavSection;
    label: string;
    short: string;
    dividerAfter?: boolean;
  }> = [
    { id: "hub", label: "Màn hình Tổng", short: "HB", dividerAfter: true },
    { id: "dashboard", label: `Lộ trình ${examName.split(" ")[0]}`, short: "LT" },
    { id: "diagnostic", label: "Đầu vào", short: "ĐV" },
    {
      id: "vocab_grammar",
      label: isAptis ? "Core Từ & NP" : "Từ & Ngữ pháp",
      short: "TN",
    },
    {
      id: "reading",
      label: isAptis ? "Đọc (4 Parts)" : "Đọc hiểu",
      short: "ĐC",
    },
    {
      id: "listening",
      label: isAptis ? "Nghe (2 lần)" : "Nghe hiểu",
      short: "NG",
    },
    {
      id: "writing",
      label: isAptis ? "Viết (CLB)" : "Viết luận",
      short: "VT",
    },
    {
      id: "speaking",
      label: isAptis ? "Nói (Tranh)" : "Nói (Tối)",
      short: "NÓ",
    },
    { id: "review", label: "Kho FSRS chung", short: "LL" },
  ];

  return (
    <aside
      style={{ width: isCompact ? 56 : width }}
      className="relative flex shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-2.5 select-none"
    >
      <nav className="space-y-0.5">
        {navItems.map((item) => {
          const isActive = active === item.id;
          const isLocked =
            !diagnosticDone && item.id !== "hub" && item.id !== "diagnostic";
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                title={
                  isLocked
                    ? `${item.label} (Hoàn thành Đầu vào 15p để mở khóa)`
                    : item.label
                }
                className={`flex w-full cursor-pointer items-center rounded-lg transition ${
                  isCompact
                    ? "justify-center px-1 py-2 text-[11.5px]"
                    : "justify-between px-2.5 py-1.5 text-left text-[12.5px]"
                } ${
                  isActive
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : isLocked
                      ? "font-medium text-[var(--ink-muted)] opacity-60 hover:bg-[var(--bg-subtle)]"
                      : "font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {isCompact ? (
                  <span className="font-mono-num relative">
                    {item.short}
                    {item.id === "diagnostic" && !diagnosticDone && (
                      <span className="absolute -top-1 -right-2 h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
                    )}
                    {item.id === "review" && diagnosticDone && dueReviewCount > 0 && (
                      <span className="absolute -top-1 -right-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    )}
                  </span>
                ) : (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          isActive ? "bg-[var(--accent)]" : "bg-transparent"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {item.id === "hub" && (
                      <span className="font-mono-num shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                        {examCount}
                      </span>
                    )}

                    {item.id === "diagnostic" && !diagnosticDone && (
                      <span className="shrink-0 rounded bg-[var(--gold-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gold)]">
                        Làm ngay
                      </span>
                    )}

                    {isLocked && (
                      <span className="shrink-0 text-[10px] font-medium text-[var(--ink-muted)]">
                        Khóa
                      </span>
                    )}

                    {item.id === "review" && diagnosticDone && dueReviewCount > 0 && (
                      <span className="font-mono-num shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-primary)]">
                        {dueReviewCount}
                      </span>
                    )}
                  </>
                )}
              </button>
              {item.dividerAfter && (
                <div className="my-1.5 border-b border-[var(--border-hairline)]" />
              )}
            </div>
          );
        })}
      </nav>

      {!isCompact && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-[10.5px] leading-relaxed text-[var(--ink-muted)]">
          <div className="flex justify-between">
            <span>Thu menu</span>
            <kbd className="font-mono-num text-[var(--ink-primary)]">[</kbd>
          </div>
          <div className="flex justify-between">
            <span>Ẩn gia sư</span>
            <kbd className="font-mono-num text-[var(--ink-primary)]">]</kbd>
          </div>
          <div className="flex justify-between">
            <span>Tập trung</span>
            <kbd className="font-mono-num text-[var(--ink-primary)]">F</kbd>
          </div>
        </div>
      )}

      {/* Thanh kéo giãn độ rộng menu trái */}
      {!isCompact && (
        <div
          onMouseDown={onStartResize}
          onDoubleClick={onResetWidth}
          title="Kéo để chỉnh độ rộng menu (nhấp đúp để đặt lại)"
          className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize transition hover:bg-[var(--accent)]/25"
        />
      )}
    </aside>
  );
}
