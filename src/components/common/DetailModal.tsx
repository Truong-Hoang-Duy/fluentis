import { useEffect } from "react";
import { Badge, Button } from "../ui/Primitives";

interface DetailModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  badge?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function DetailModal({
  open,
  title,
  subtitle,
  badge,
  onClose,
  children,
}: DetailModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="popover-elevated animate-pop-in flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-bold text-[var(--ink-primary)]">{title}</h3>
              {badge && <Badge tone="accent">{badge}</Badge>}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">{subtitle}</p>
            )}
          </div>
          <Button variant="secondary" size="xs" onClick={onClose}>
            Đóng
          </Button>
        </div>
        <div className="thin-scroll overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      </div>
    </div>
  );
}
