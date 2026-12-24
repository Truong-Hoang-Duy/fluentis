export interface LearnerProfileDoc {
  id: number;
  activeExamId: string;
  examTargetDate: string;
  examCenter: string;
  targetScore: number;
  sprintStartDate: string;
  currentDay: number;
  diagnosticDone: number;
  estListening: number;
  estReading: number;
  estWriting: number;
  estSpeaking: number;
  dailyFloorMinutes: number;
  explainDefaultLang: string;
  updatedAt: string;
}

export interface ExamTrackDoc {
  id: string;
  name: string;
  subtitle: string;
  examFamily: string;
  status: string;
  targetLabel: string;
  targetScore: number;
  scaleMax: number;
  scoreUnit: string;
  sprintStartDate: string;
  examTargetDate: string;
  examCenter: string;
  totalDays: number;
  currentDay: number;
  diagnosticDone: number;
  estListening: number;
  estReading: number;
  estWriting: number;
  estSpeaking: number;
  estCore: number;
  strategyTipVi: string;
  sortOrder: number;
  daySyncedOn?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExamDailyPlanDoc {
  id: string;
  examId: string;
  dayNumber: number;
  phase: number;
  topicEn: string;
  topicVi: string;
  morningStatus: string;
  afternoonStatus: string;
  eveningStatus: string;
  liteMode: number;
  minutesSpent: number;
  bonusDrills: number;
  completedAt: string | null;
}

export interface ExerciseDoc {
  id: string;
  examId: string;
  dayNumber: number | null;
  slot: string;
  skill: string;
  part: string;
  level: string;
  accent: string | null;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  contentJson: string;
  audioUrl: string | null;
  source: string;
  createdAt: string;
}

export interface SubmissionDoc {
  id: string;
  examId: string;
  exerciseId: string;
  dayNumber: number | null;
  slot: string;
  status: string;
  userAnswerJson: string;
  audioUrl: string | null;
  scoreVstep: number | null;
  cefrLevel: string | null;
  gradingJson: string | null;
  durationSec: number;
  createdAt: string;
  gradedAt: string | null;
}

export interface GrammarErrorLogDoc {
  id: string;
  code: string;
  submissionId: string | null;
  wrongSentence: string;
  fixedSentence: string;
  noteEn: string;
  noteVi: string;
  resolved: number;
  createdAt: string;
}

export interface ReviewItemDoc {
  id: string;
  itemType: string;
  skill: string;
  grammarCode: string | null;
  frontJson: string;
  backJson: string;
  fsrsStateJson: string;
  nextReviewAt: string;
  createdAt: string;
}

export interface CoachNoteDoc {
  id: string;
  examId: string;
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

export interface AppSettingDoc {
  key: string;
  value: string;
  updatedAt: string;
}
