export type ExamFamily = "aptis" | "vstep" | "ielts" | "toeic" | "custom";

export type ExamStatus = "active" | "paused" | "ready" | "completed";

export type SkillType =
  | "vocab"
  | "grammar"
  | "listening"
  | "reading"
  | "writing"
  | "speaking";

export type SlotType = "morning" | "afternoon" | "evening" | "diagnostic" | "bonus";

export type SessionStatus = "pending" | "done" | "lite";

export type GrammarCode =
  | "G01"
  | "G02"
  | "G03"
  | "G04"
  | "G05"
  | "G06"
  | "G07"
  | "G08"
  | "G09"
  | "G10"
  | "G11";

export interface GrammarRuleDef {
  code: GrammarCode;
  nameVi: string;
  shortEn: string;
  shortVi: string;
  detailEn: string;
  detailVi: string;
  wrongExample: string;
  rightExample: string;
}

export interface ExamTrack {
  id: string;
  name: string;
  subtitle: string;
  examFamily: ExamFamily;
  status: ExamStatus;
  targetLabel: string;
  targetScore: number;
  scaleMax: number;
  scoreUnit: string;
  sprintStartDate: string;
  examTargetDate: string;
  examCenter: string;
  totalDays: number;
  currentDay: number;
  diagnosticDone: boolean;
  estListening: number;
  estReading: number;
  estWriting: number;
  estSpeaking: number;
  estCore: number;
  strategyTipVi: string;
  sortOrder: number;
  completedDaysCount?: number;
  totalMinutesSpent?: number;
  exerciseCount?: number;
  updatedAt: string;
}

export interface LearnerProfile {
  id: number;
  activeExamId: string;
  examTargetDate: string;
  examCenter: string;
  targetScore: number;
  sprintStartDate: string;
  currentDay: number;
  totalDays: number;
  diagnosticDone: boolean;
  estListening: number;
  estReading: number;
  estWriting: number;
  estSpeaking: number;
  estCore: number;
  dailyFloorMinutes: number;
  explainDefaultLang: "en" | "vi";
  updatedAt: string;
}

export interface DailyPlan {
  examId?: string;
  dayNumber: number;
  phase: number;
  topicEn: string;
  topicVi: string;
  morningStatus: SessionStatus;
  afternoonStatus: SessionStatus;
  eveningStatus: SessionStatus;
  liteMode: boolean;
  minutesSpent: number;
  bonusDrills: number;
  completedAt: string | null;
}

export interface ExerciseRecord {
  id: string;
  examId: string;
  dayNumber: number | null;
  slot: SlotType;
  skill: SkillType;
  part: string;
  level: "A2" | "B1" | "B2" | "C1";
  accent: "US" | "UK" | "AU" | null;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  content: Record<string, unknown>;
  audioUrl: string | null;
  source: string;
  createdAt: string;
}

export interface SubmissionRecord {
  id: string;
  examId?: string;
  exerciseId: string;
  exerciseTitle?: string;
  exerciseSkill?: SkillType;
  dayNumber: number | null;
  slot: SlotType;
  status: "auto_graded" | "pending_grading" | "graded";
  userAnswer: Record<string, unknown>;
  audioUrl: string | null;
  scoreVstep: number | null;
  cefrLevel?: string | null;
  grading: GradingPayload | null;
  durationSec: number;
  createdAt: string;
  gradedAt: string | null;
}

export interface GradingPayload {
  summaryEn: string;
  summaryVi: string;
  detailEn?: string;
  detailVi?: string;
  cefrLevel?: string;
  criteria?: Record<string, number>;
  grammarCodes?: GrammarCode[];
  inlineDiffs?: Array<{
    wrong: string;
    right: string;
    code?: GrammarCode;
    noteEn: string;
    noteVi: string;
  }>;
  upgrades?: Array<{
    a2: string;
    b2: string;
    noteEn: string;
    noteVi: string;
  }>;
  modelAnswerB2?: string;
}

export interface GrammarWeaknessStat {
  code: GrammarCode;
  /** Số lỗi CHƯA khắc phục */
  count: number;
  /** Số lỗi đã khắc phục (thẻ sửa lỗi nhớ vững ≥ 14 ngày, hoặc bạn xác nhận đã thuộc) */
  resolvedCount?: number;
  latestWrong?: string;
  latestFixed?: string;
  latestNoteEn?: string;
  latestNoteVi?: string;
}

export interface CoachNote {
  id: string;
  examId?: string;
  exerciseId: string | null;
  submissionId: string | null;
  titleVi: string;
  summaryEn: string;
  summaryVi: string;
  detailEn: string;
  detailVi: string;
  badge: string;
  createdAt: string;
}

export interface ContextualReviewSummary {
  /** Tổng số bài/đề đã từng làm có thể mở ôn lại theo ngữ cảnh */
  completedCount: number;
  /** Số đề đã làm nhưng CHƯA ôn lại lần nào sau lần làm gần nhất */
  unreviewedCount: number;
  /** Mã bài ưu tiên ôn nhất (bài mới làm hôm qua/sáng nay chưa ôn, hoặc bài gần nhất) */
  recommendedExerciseId: string | null;
  recommendedTitle: string | null;
  recommendedSkill: SkillType | null;
  /** Hôm nay đã làm ít nhất 1 đề thực chiến mới chưa */
  practicedTodayCount: number;
  /** Hôm nay đã hoàn thành phiên ôn bài cũ nào chưa */
  reviewedTodayCount: number;
}

export interface DashboardResponse {
  activeExam: ExamTrack;
  examTracks: ExamTrack[];
  globalTotalMinutes: number;
  totalReviewCards: number;
  profile: LearnerProfile;
  todayPlan: DailyPlan;
  allPlans: DailyPlan[];
  todayExercises: ExerciseRecord[];
  pendingSubmissions: SubmissionRecord[];
  recentGraded: SubmissionRecord[];
  dueReviewCount: number;
  /** Chuỗi ngày học LIÊN TIẾP (hôm nay chưa học thì chưa làm đứt chuỗi) */
  streakDays: number;
  /** Tổng số ngày có học (không cần liên tiếp) */
  activeDaysCount?: number;
  overdriveDays: number;
  totalMinutes: number;
  topGrammarWeaknesses: GrammarWeaknessStat[];
  grammarErrorTotals?: { unresolved: number; resolved: number };
  contentStock?: ContentStock;
  contextualReview?: ContextualReviewSummary;
  /** Ngày lịch (YYYY-MM-DD) server đã dùng để đồng bộ ngày học */
  calendarToday?: string;
  coachNotes: CoachNote[];
}

export interface ContentStockItem {
  skill: "vocab" | "grammar" | "listening" | "reading" | "writing" | "speaking";
  labelVi: string;
  total: number;
  /** Số bài CHƯA làm */
  fresh: number;
}

export interface ContentStock {
  items: ContentStockItem[];
  /** Số từ trong kho từ vựng chưa học */
  newWords: number;
}

export type NavSection =
  | "hub"
  | "dashboard"
  | "diagnostic"
  | "vocab_grammar"
  | "reading"
  | "listening"
  | "writing"
  | "speaking"
  | "review";
