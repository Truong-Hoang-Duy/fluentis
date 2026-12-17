import {
  APTIS_SKILL_CUTOFFS,
  computeAptisOverallProfile,
  computeExamOverall,
  formatExamScoreFull,
  formatScoreNumber,
  getAptisSkillCefr,
} from "../../lib/examUtils";
import type { ExamTrack } from "../../types/vstep";

interface SkillProgressProps {
  exam: ExamTrack;
}

export function SkillProgress({ exam }: SkillProgressProps) {
  const isAptis = exam.examFamily === "aptis";
  const aptisProfile = isAptis ? computeAptisOverallProfile(exam) : null;

  const skills = isAptis
    ? [
        {
          key: "core" as const,
          label: "Core NP & Từ (mục tiêu ≥38)",
          score: exam.estCore || 22,
          b2Cut: APTIS_SKILL_CUTOFFS.core.b2,
          color: "bg-sky-600 dark:bg-sky-400",
        },
        {
          key: "listening" as const,
          label: "Listening (B2 ≥34 · C ≥42)",
          score: exam.estListening,
          b2Cut: APTIS_SKILL_CUTOFFS.listening.b2,
          color: "bg-indigo-600 dark:bg-indigo-400",
        },
        {
          key: "reading" as const,
          label: "Reading (B2 ≥38)",
          score: exam.estReading,
          b2Cut: APTIS_SKILL_CUTOFFS.reading.b2,
          color: "bg-emerald-600 dark:bg-emerald-400",
        },
        {
          key: "writing" as const,
          label: "Writing CLB (B2 ≥40)",
          score: exam.estWriting,
          b2Cut: APTIS_SKILL_CUTOFFS.writing.b2,
          color: "bg-amber-600 dark:bg-amber-400",
        },
        {
          key: "speaking" as const,
          label: "Speaking Tranh (B2 ≥41)",
          score: exam.estSpeaking,
          b2Cut: APTIS_SKILL_CUTOFFS.speaking.b2,
          color: "bg-violet-600 dark:bg-violet-400",
        },
      ]
    : [
        {
          key: "listening" as const,
          label: "Nghe (US/UK/AU)",
          score: exam.estListening,
          b2Cut: exam.targetScore,
          color: "bg-indigo-600 dark:bg-indigo-400",
        },
        {
          key: "reading" as const,
          label: "Đọc hiểu",
          score: exam.estReading,
          b2Cut: exam.targetScore,
          color: "bg-emerald-600 dark:bg-emerald-400",
        },
        {
          key: "writing" as const,
          label: "Viết luận",
          score: exam.estWriting,
          b2Cut: exam.targetScore,
          color: "bg-amber-600 dark:bg-amber-400",
        },
        {
          key: "speaking" as const,
          label: "Nói (Phiên Tối)",
          score: exam.estSpeaking,
          b2Cut: exam.targetScore,
          color: "bg-violet-600 dark:bg-violet-400",
        },
      ];

  const overall = computeExamOverall(exam);
  const gap = Math.max(0, exam.targetScore - overall);
  const visualMax = exam.examFamily === "vstep" ? 8.0 : exam.scaleMax;

  return (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">
          {isAptis ? "Thang chuẩn Hội đồng Anh" : `Năng lực ${exam.name}`}
        </h3>
        <span className="font-mono-num shrink-0 text-[11px] text-[var(--ink-muted)]">
          Đích {exam.targetLabel}
        </span>
      </div>

      {/* Các thanh kỹ năng (mỗi kỹ năng Aptis có vạch ngưỡng B2 riêng biệt: 34 / 38 / 40 / 41) */}
      <div className="flex flex-1 flex-col justify-evenly py-0.5">
        {skills.map((item) => {
          const widthPct = Math.min(100, (item.score / visualMax) * 100);
          const cutLeftPct = Math.min(96, Math.max(10, (item.b2Cut / visualMax) * 100));
          const safeLevel =
            isAptis && item.key !== "core" ? getAptisSkillCefr(item.score, item.key) : null;
          const levelWithCore =
            isAptis && item.key !== "core"
              ? getAptisSkillCefr(item.score, item.key, exam.estCore)
              : null;
          const rightText = isAptis
            ? item.key === "core"
              ? `${Math.round(item.score)}/50${item.score >= 38 ? " ★" : ""}`
              : `${Math.round(item.score)}/50 · ${safeLevel}${
                  levelWithCore && levelWithCore !== safeLevel
                    ? ` (→${levelWithCore} nếu tính phao)`
                    : ""
                }`
            : formatScoreNumber(item.score, exam.scaleMax);

          return (
            <div key={item.label} className="space-y-0.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="truncate font-medium text-[var(--ink-secondary)]">
                  {item.label}
                </span>
                <span className="font-mono-num shrink-0 font-semibold text-[var(--ink-primary)]">
                  {rightText}
                </span>
              </div>
              <div className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  title={`Mốc B2: ${item.b2Cut}/${exam.scaleMax}`}
                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-[var(--ink-primary)]/45"
                  style={{ left: `${cutLeftPct}%` }}
                />
                <div
                  className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-2 text-[11.5px] text-[var(--ink-secondary)]">
        {isAptis && aptisProfile ? (
          <>
            <div className="flex items-center justify-between">
              <span>
                Tổng 4 kỹ năng:{" "}
                <strong className="font-mono-num text-[var(--ink-primary)]">
                  {aptisProfile.total200}/200
                </strong>
              </span>
              <span className="font-mono-num font-bold text-[var(--accent)]">
                Overall CEFR: {aptisProfile.overallCefr}
                {aptisProfile.overallCefrWithCoreAssumption !== aptisProfile.overallCefr &&
                  ` (→${aptisProfile.overallCefrWithCoreAssumption} nếu tính phao)`}
              </span>
            </div>
            <div className="mt-0.5 line-clamp-2 text-[10.5px] text-[var(--ink-muted)]">
              Bậc tổng = trung bình làm tròn bậc 4 kỹ năng. Phao Core (+2 khi Core ≥38) chỉ là{" "}
              <strong>giả định</strong> — British Council không công bố khoảng sát ngưỡng.
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span>
                Hiện tại:{" "}
                <strong className="font-mono-num text-[var(--ink-primary)]">
                  {formatExamScoreFull(overall, exam)}
                </strong>
              </span>
              <span className="font-mono-num font-semibold text-[var(--accent)]">
                {gap > 0
                  ? `Cần +${formatScoreNumber(gap, exam.scaleMax)} tới đích`
                  : `Đạt đích ${exam.targetLabel}`}
              </span>
            </div>
            <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--ink-muted)]">
              {exam.strategyTipVi}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
