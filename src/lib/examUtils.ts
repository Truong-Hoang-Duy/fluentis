import type { ExamFamily, ExamTrack, SkillType } from "../types/vstep";

export type AptisCefr = "A0" | "A1" | "A2" | "B1" | "B2" | "C";

// Bảng ngưỡng điểm chuẩn Hội đồng Anh (British Council Aptis General 0–50 theo từng kỹ năng)
export const APTIS_SKILL_CUTOFFS: Record<
  "listening" | "reading" | "writing" | "speaking" | "core",
  { a1: number; a2: number; b1: number; b2: number; c: number }
> = {
  listening: { a1: 8, a2: 16, b1: 24, b2: 34, c: 42 },
  reading: { a1: 8, a2: 16, b1: 26, b2: 38, c: 46 },
  writing: { a1: 6, a2: 18, b1: 26, b2: 40, c: 48 },
  speaking: { a1: 4, a2: 16, b1: 26, b2: 41, c: 48 },
  core: { a1: 8, a2: 16, b1: 26, b2: 38, c: 45 },
};

// Phao Core (tie-breaker): British Council xác nhận điểm Core được xét khi điểm một kỹ năng
// nằm SÁT ngưỡng CEFR, nhưng KHÔNG công bố khoảng "sát ngưỡng" lẫn mức Core cần đạt.
// "+2 điểm khi Core ≥ 38" dưới đây chỉ là GIẢ ĐỊNH để ước tính — đừng coi là luật chính thức.
export const APTIS_CORE_TIEBREAK_ASSUMPTION = { minCore: 38, margin: 2 } as const;

export function getAptisSkillCefr(
  scoreOutOf50: number,
  skill: "listening" | "reading" | "writing" | "speaking" | "core" = "reading",
  coreScoreForTieBreak?: number
): AptisCefr {
  const cut = APTIS_SKILL_CUTOFFS[skill] ?? APTIS_SKILL_CUTOFFS.reading;
  const boost =
    skill !== "core" &&
    coreScoreForTieBreak !== undefined &&
    coreScoreForTieBreak >= APTIS_CORE_TIEBREAK_ASSUMPTION.minCore
      ? APTIS_CORE_TIEBREAK_ASSUMPTION.margin
      : 0;
  const effective = scoreOutOf50 + boost;

  if (effective >= cut.c) return "C";
  if (effective >= cut.b2) return "B2";
  if (effective >= cut.b1) return "B1";
  if (effective >= cut.a2) return "A2";
  if (effective >= cut.a1) return "A1";
  return "A0";
}

export function getAptisCefr(
  scoreOutOf50: number,
  skill?: SkillType
): "A1" | "A2" | "B1" | "B2" | "C" {
  const mappedSkill =
    skill === "listening" || skill === "reading" || skill === "writing" || skill === "speaking"
      ? skill
      : "core";
  const res = getAptisSkillCefr(scoreOutOf50, mappedSkill);
  return res === "A0" ? "A1" : res;
}

export function computeAptisOverallProfile(
  track: Pick<
    ExamTrack,
    "estListening" | "estReading" | "estWriting" | "estSpeaking" | "estCore"
  >
): {
  total200: number;
  /** Bậc tổng KHÔNG dựa vào phao Core (cách tính an toàn). */
  overallCefr: "A1" | "A2" | "B1" | "B2" | "C";
  /** Bậc tổng nếu giả định phao Core có hiệu lực (chỉ để tham khảo). */
  overallCefrWithCoreAssumption: "A1" | "A2" | "B1" | "B2" | "C";
  /** true nếu giả định phao Core làm thay đổi ít nhất một bậc kỹ năng. */
  coreAssumptionChangesResult: boolean;
  skillCefrs: {
    listening: AptisCefr;
    reading: AptisCefr;
    writing: AptisCefr;
    speaking: AptisCefr;
  };
  skillCefrsWithCoreAssumption: {
    listening: AptisCefr;
    reading: AptisCefr;
    writing: AptisCefr;
    speaking: AptisCefr;
  };
} {
  const total200 = Math.round(
    track.estListening + track.estReading + track.estWriting + track.estSpeaking
  );
  const skillCefrs = {
    listening: getAptisSkillCefr(track.estListening, "listening"),
    reading: getAptisSkillCefr(track.estReading, "reading"),
    writing: getAptisSkillCefr(track.estWriting, "writing"),
    speaking: getAptisSkillCefr(track.estSpeaking, "speaking"),
  };
  const skillCefrsWithCoreAssumption = {
    listening: getAptisSkillCefr(track.estListening, "listening", track.estCore),
    reading: getAptisSkillCefr(track.estReading, "reading", track.estCore),
    writing: getAptisSkillCefr(track.estWriting, "writing", track.estCore),
    speaking: getAptisSkillCefr(track.estSpeaking, "speaking", track.estCore),
  };

  const toNum = (lv: AptisCefr): number =>
    lv === "C" ? 5 : lv === "B2" ? 4 : lv === "B1" ? 3 : lv === "A2" ? 2 : 1;

  // British Council: bậc tổng = trung bình làm tròn của bậc 4 kỹ năng
  // (cách làm tròn khi đúng .5 không được công bố — ở đây làm tròn lên).
  const overallOf = (s: typeof skillCefrs): "A1" | "A2" | "B1" | "B2" | "C" => {
    const avgRank =
      (toNum(s.listening) + toNum(s.reading) + toNum(s.writing) + toNum(s.speaking)) / 4;
    const rounded = Math.round(avgRank);
    return rounded >= 5 ? "C" : rounded === 4 ? "B2" : rounded === 3 ? "B1" : rounded === 2 ? "A2" : "A1";
  };

  const overallCefr = overallOf(skillCefrs);
  const overallCefrWithCoreAssumption = overallOf(skillCefrsWithCoreAssumption);
  const coreAssumptionChangesResult =
    skillCefrs.listening !== skillCefrsWithCoreAssumption.listening ||
    skillCefrs.reading !== skillCefrsWithCoreAssumption.reading ||
    skillCefrs.writing !== skillCefrsWithCoreAssumption.writing ||
    skillCefrs.speaking !== skillCefrsWithCoreAssumption.speaking;

  return {
    total200,
    overallCefr,
    overallCefrWithCoreAssumption,
    coreAssumptionChangesResult,
    skillCefrs,
    skillCefrsWithCoreAssumption,
  };
}

/**
 * Trọng số cập nhật điểm ước tính từ một bài làm LẦN ĐẦU (bài chưa từng gặp).
 * Bài càng nhiều câu thì càng đáng tin: 5 câu → 0.1, 25 câu → 0.5, tối đa 0.6.
 * Làm lại bài đã gặp KHÔNG được cập nhật (tránh điểm "ảo" do thuộc đáp án).
 */
export function estimateUpdateWeight(itemCount: number): number {
  return Math.max(0.05, Math.min(0.6, itemCount / 50));
}

export function blendEstimate(
  current: number,
  observed: number,
  itemCount: number,
  scaleMax = 50
): number {
  const w = estimateUpdateWeight(itemCount);
  const raw = current * (1 - w) + observed * w;
  // Thang 0–10 / 0–9 (VSTEP, IELTS) làm tròn 0.5; thang 0–50 (Aptis) làm tròn số nguyên
  return scaleMax <= 10 ? Math.round(raw * 2) / 2 : Math.round(raw);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  return Number.isFinite(new Date(`${value}T00:00:00`).getTime());
}

/** Ngày lịch theo giờ máy người học (YYYY-MM-DD), không phải UTC. */
export function todayLocalStr(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Ngày học theo lịch: ngày bắt đầu = Ngày 1, giới hạn trong [1, totalDays]. */
export function calendarPlanDay(
  sprintStartDate: string,
  todayStr: string,
  totalDays: number
): number {
  const diff = daysBetweenDates(sprintStartDate, todayStr);
  return Math.max(1, Math.min(totalDays, diff + 1));
}

export function getVstepCefr(scoreOutOf10: number): string {
  if (scoreOutOf10 >= 8.5) return "C1";
  if (scoreOutOf10 >= 6.0) return "B2";
  if (scoreOutOf10 >= 4.0) return "B1";
  return "A2";
}

export function getIeltsCefr(band: number): string {
  if (band >= 7.0) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4.0) return "B1";
  return "A2";
}

export function getExamCefrBadge(
  score: number,
  examFamily: ExamFamily,
  skill?: SkillType
): string | null {
  if (examFamily === "aptis") return getAptisCefr(score, skill);
  if (examFamily === "vstep") return getVstepCefr(score);
  if (examFamily === "ielts") return getIeltsCefr(score);
  return null;
}

export function computeExamOverall(
  track: Pick<
    ExamTrack,
    "examFamily" | "scaleMax" | "estListening" | "estReading" | "estWriting" | "estSpeaking"
  >
): number {
  const avg =
    (track.estListening + track.estReading + track.estWriting + track.estSpeaking) / 4;
  if (track.scaleMax <= 10) {
    return Math.round(avg * 2) / 2;
  }
  return Math.round(avg);
}

export function formatScoreNumber(score: number, scaleMax: number): string {
  if (scaleMax <= 10) return score.toFixed(1);
  return String(Math.round(score));
}

export function formatExamScoreFull(
  score: number,
  track: Pick<ExamTrack, "examFamily" | "scaleMax" | "scoreUnit">,
  skill?: SkillType
): string {
  const num = formatScoreNumber(score, track.scaleMax);
  if (track.examFamily === "aptis") {
    return `${num}/50 (${getAptisCefr(score, skill)})`;
  }
  if (track.examFamily === "ielts") {
    return `Band ${num}`;
  }
  if (track.examFamily === "vstep") {
    return `${num}/10`;
  }
  return `${num} ${track.scoreUnit}`.trim();
}

export function computeQuizScoreForExam(
  correctCount: number,
  totalCount: number,
  track: Pick<ExamTrack, "examFamily" | "scaleMax">,
  skill?: SkillType
): { score: number; cefrLevel: string | null } {
  const ratio = Math.max(0, Math.min(1, correctCount / Math.max(1, totalCount)));
  const score =
    track.scaleMax <= 10
      ? Math.round(ratio * track.scaleMax * 2) / 2
      : Math.round(ratio * track.scaleMax);
  return {
    score,
    cefrLevel: getExamCefrBadge(score, track.examFamily, skill),
  };
}

export function daysBetweenDates(fromStr: string, toStr: string): number {
  const from = new Date(`${fromStr}T00:00:00`).getTime();
  const to = new Date(`${toStr}T00:00:00`).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.round((to - from) / 86400000);
}

export function daysUntilDate(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.ceil((target - today) / 86400000));
}

export function formatDateVi(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
