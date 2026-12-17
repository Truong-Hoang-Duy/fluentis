interface OverdriveRingProps {
  minutesSpent: number;
  floorMinutes: number;
  bonusDrills: number;
}

export function OverdriveRing({
  minutesSpent,
  floorMinutes,
  bonusDrills,
}: OverdriveRingProps) {
  const pct = Math.round((minutesSpent / Math.max(1, floorMinutes)) * 100);
  const basePct = Math.min(100, pct);
  const overdrivePct = Math.min(100, Math.max(0, pct - 100));

  const rInner = 28;
  const cInner = 2 * Math.PI * rInner;
  const rOuter = 35;
  const cOuter = 2 * Math.PI * rOuter;

  return (
    <div className="flex items-center gap-3">
      <div className="relative h-[82px] w-[82px] shrink-0">
        <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
          {/* Vòng nền trong (Sàn 40p) */}
          <circle
            cx="42"
            cy="42"
            r={rInner}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="5.5"
          />
          <circle
            cx="42"
            cy="42"
            r={rInner}
            fill="none"
            stroke="var(--success)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={cInner}
            strokeDashoffset={cInner * (1 - basePct / 100)}
            className="transition-all duration-500"
          />

          {/* Vòng ngoài màu vàng hổ phách chỉ sáng khi học vượt mức (>100%) */}
          {overdrivePct > 0 && (
            <>
              <circle
                cx="42"
                cy="42"
                r={rOuter}
                fill="none"
                stroke="var(--gold-soft)"
                strokeWidth="3.5"
              />
              <circle
                cx="42"
                cy="42"
                r={rOuter}
                fill="none"
                stroke="var(--gold)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={cOuter}
                strokeDashoffset={cOuter * (1 - overdrivePct / 100)}
                className="transition-all duration-500"
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-mono-num text-[14px] font-bold ${
              overdrivePct > 0 ? "text-[var(--gold)]" : "text-[var(--ink-primary)]"
            }`}
          >
            {pct}%
          </span>
        </div>
      </div>

      <div className="min-w-0 space-y-0.5">
        <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
          Hôm nay:{" "}
          <span className="font-mono-num">
            {minutesSpent}/{floorMinutes}p
          </span>
        </div>
        <div className="text-[11.5px] text-[var(--ink-secondary)]">
          {overdrivePct > 0
            ? `Vượt sàn +${minutesSpent - floorMinutes}p (${bonusDrills} bài thêm)`
            : pct >= 100
              ? "Đạt đủ sàn 3 phiên hôm nay"
              : `Còn ${Math.max(0, floorMinutes - minutesSpent)}p để đạt 100%`}
        </div>
      </div>
    </div>
  );
}
