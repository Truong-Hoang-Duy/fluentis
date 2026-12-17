import { useEffect, useState } from "react";

interface DualLangTextProps {
  en: string;
  vi: string;
  defaultLang?: "en" | "vi";
  compact?: boolean;
  onOpenDetail?: () => void;
  detailLabel?: string;
}

export function DualLangText({
  en,
  vi,
  defaultLang = "en",
  compact = false,
  onOpenDetail,
  detailLabel = "Chi tiết",
}: DualLangTextProps) {
  const [showVi, setShowVi] = useState(defaultLang === "vi");

  useEffect(() => {
    setShowVi(defaultLang === "vi");
  }, [defaultLang, en]);

  return (
    <div className="space-y-1.5">
      <p
        className={`leading-relaxed text-[var(--ink-primary)] ${
          compact ? "text-[12.5px] line-clamp-3" : "text-[13.5px]"
        }`}
      >
        {showVi ? vi : en}
      </p>
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowVi((prev) => !prev)}
          className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          title="Chuyển ngôn ngữ giải thích (EN / VI)"
        >
          {showVi ? "Xem bản EN" : "Dịch sang VI"}
        </button>
        {onOpenDetail && (
          <button
            type="button"
            onClick={onOpenDetail}
            className="cursor-pointer text-[11px] font-medium text-[var(--accent)] hover:underline"
          >
            {detailLabel}
          </button>
        )}
      </div>
    </div>
  );
}
