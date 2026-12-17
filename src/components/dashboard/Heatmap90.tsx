import { useState } from "react";
import type { DailyPlan } from "../../types/vstep";

interface Heatmap90Props {
  plans: DailyPlan[];
  totalDays: number;
  currentDay: number;
  floorMinutes: number;
  onSelectDay: (day: number) => void;
}

function getTier(plan: DailyPlan, floorMinutes: number): 0 | 1 | 2 | 3 | 4 {
  if (plan.bonusDrills > 0 || plan.minutesSpent > floorMinutes) return 4;
  const doneCount = [plan.morningStatus, plan.afternoonStatus, plan.eveningStatus].filter(
    (s) => s === "done"
  ).length;
  const liteCount = [plan.morningStatus, plan.afternoonStatus, plan.eveningStatus].filter(
    (s) => s === "lite"
  ).length;

  if (doneCount === 3) return 3;
  if (doneCount >= 1) return 2;
  if (liteCount >= 1 || plan.minutesSpent > 0) return 1;
  return 0;
}

export function Heatmap90({
  plans,
  totalDays,
  currentDay,
  floorMinutes,
  onSelectDay,
}: Heatmap90Props) {
  const [hovered, setHovered] = useState<DailyPlan | null>(null);

  const infoPlan = hovered ?? plans.find((p) => p.dayNumber === currentDay) ?? plans[0];
  const visiblePlans = plans.slice(0, totalDays);
  const cols = Math.max(12, Math.min(30, Math.ceil(visiblePlans.length / 6)));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-[11.5px]">
        <span className="truncate font-medium text-[var(--ink-secondary)]">
          {infoPlan
            ? `Ngày ${infoPlan.dayNumber}/${totalDays} · ${infoPlan.minutesSpent}p${
                infoPlan.bonusDrills > 0 ? ` · Vượt mức +${infoPlan.bonusDrills}` : ""
              }`
            : `Lộ trình ${totalDays} ngày`}
        </span>
        <div className="flex shrink-0 items-center gap-1 text-[10px] text-[var(--ink-muted)]">
          <span>Ít</span>
          <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-200 dark:bg-emerald-950" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-400 dark:bg-emerald-700" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-600 dark:bg-emerald-500" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-600 ring-1 ring-amber-500" />
          <span>Vượt</span>
        </div>
      </div>

      {/* Tự động co giãn cột để luôn giữ tối đa 6 hàng gọn trong 100dvh */}
      <div
        className="grid gap-[4px]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {visiblePlans.map((plan) => {
          const tier = getTier(plan, floorMinutes);
          const isCurrent = plan.dayNumber === currentDay;

          const tierClass =
            tier === 4
              ? "bg-emerald-600 dark:bg-emerald-500 ring-1.5 ring-amber-400"
              : tier === 3
                ? "bg-emerald-600 dark:bg-emerald-500"
                : tier === 2
                  ? "bg-emerald-400 dark:bg-emerald-700"
                  : tier === 1
                    ? "bg-emerald-200 dark:bg-emerald-950"
                    : "bg-[var(--bg-subtle)] border border-[var(--border-hairline)]";

          return (
            <button
              key={plan.dayNumber}
              type="button"
              onMouseEnter={() => setHovered(plan)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectDay(plan.dayNumber)}
              className={`relative aspect-square w-full cursor-pointer rounded-[3.5px] transition ${tierClass} ${
                isCurrent ? "outline-2 outline-offset-1 outline-[var(--accent)]" : ""
              }`}
              title={`Ngày ${plan.dayNumber}: ${plan.topicVi} (${plan.minutesSpent}p)`}
            >
              {tier === 4 && (
                <span className="absolute inset-0 flex items-center justify-center text-[7px] font-bold text-amber-200">
                  ★
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
