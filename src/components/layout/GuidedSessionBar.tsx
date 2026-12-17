import { Button } from "../ui/Primitives";

export type PracticeSkillTab =
  | "video"
  | "vocab"
  | "grammar"
  | "listening"
  | "reading"
  | "writing"
  | "speaking";

export type StudyIntensity = "intensive" | "standard" | "lite";

export type SessionPeriod = "morning" | "afternoon" | "evening" | "all";

/** Chế độ cụ thể sẽ mở trong màn luyện tập khi bấm vào một bước học */
export type PracticeFocus =
  | "vocab_new"
  | "vocab_matching"
  | "vocab_quiz"
  | "grammar_mcq"
  | "grammar_clinic"
  | "listening_practice"
  | "listening_exam"
  | "listening_dictation"
  | "reading"
  | "writing_parts123"
  | "writing_part4"
  | "writing_rewrite"
  | "speaking_studio"
  | "speaking_shadowing";

export interface GuidedStep {
  id: string;
  period: "morning" | "afternoon" | "evening";
  title: string;
  minutes: number;
  target: "review" | PracticeSkillTab;
  focus?: PracticeFocus;
  /** Gợi ý ngắn hiện trên thanh dẫn đường */
  hint?: string;
  slotToMark?: "morningStatus" | "afternoonStatus" | "eveningStatus";
}

interface GuidedSessionBarProps {
  dayNumber: number;
  periodLabel: string;
  steps: GuidedStep[];
  currentIndex: number;
  busy: boolean;
  onJumpStep: (index: number) => void;
  onNextStep: () => void;
  onExit: () => void;
}

export function GuidedSessionBar({
  dayNumber,
  periodLabel,
  steps,
  currentIndex,
  busy,
  onJumpStep,
  onNextStep,
  onExit,
}: GuidedSessionBarProps) {
  const current = steps[currentIndex];
  if (!current) return null;
  const isLast = currentIndex >= steps.length - 1;

  return (
    <div className="flex shrink-0 flex-col gap-1 border-b border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 rounded-lg bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-2xs">
            {periodLabel} · Ngày {dayNumber}
          </span>
          <span className="truncate text-[12.5px] font-bold text-[var(--ink-primary)]">
            Bước {currentIndex + 1}/{steps.length}: {current.title}
            <span className="font-mono-num ml-1.5 font-semibold text-[var(--ink-muted)]">
              (~{current.minutes}p)
            </span>
          </span>

          <div className="hidden items-center gap-1 md:flex">
            {steps.map((st, idx) => {
              const done = idx < currentIndex;
              const active = idx === currentIndex;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onJumpStep(idx)}
                  className={`font-mono-num cursor-pointer rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                    active
                      ? "bg-[var(--accent)] text-white shadow-2xs"
                      : done
                        ? "bg-[var(--success-soft)] text-[var(--success)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                  }`}
                  title={st.title}
                >
                  {done ? `✓ ${idx + 1}` : idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button variant="ghost" size="xs" onClick={onExit}>
            Đóng chuỗi
          </Button>
          <Button variant="primary" size="xs" disabled={busy} onClick={onNextStep}>
            {isLast ? `✓ Hoàn tất ${periodLabel}!` : "Xong bước này · Tiếp →"}
          </Button>
        </div>
      </div>

      <div className="truncate text-[11px] text-[var(--ink-secondary)]">
        {current.hint ? `${current.hint} · ` : ""}
        Phút học được tính theo thời gian bạn thật sự thao tác, không tính theo số bước đã bấm.
      </div>
    </div>
  );
}
