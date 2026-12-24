import type {
  DashboardResponse,
  ExamFamily,
  ExamTrack,
  ExerciseRecord,
  SessionStatus,
} from "../types/vstep";
import type { CoreGrammarMcqItem } from "./coreGrammarBank";
import { todayLocalStr } from "./examUtils";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(body || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface VocabCardItem {
  id: string;
  kind: "word" | "phrase";
  term: string;
  pos: string;
  phonetic: string;
  a2Equivalent: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  tipEn: string;
  tipVi: string;
  /** Có khi lấy từ kho "Từ mới hôm nay" */
  sourceExerciseId?: string;
}

export interface PoolWordRecord extends VocabCardItem {
  sourceExerciseId: string;
  learnedAt?: string;
}

export interface NewWordsResponse {
  batch: PoolWordRecord[];
  freshTotal: number;
  learnedTotal: number;
  recent: PoolWordRecord[];
}

export interface MockResultRecord {
  id: string;
  paper: string;
  official: boolean;
  testName: string | null;
  correctCount: number;
  totalCount: number;
  fresh: boolean;
  score: number | null;
  cefrLevel: string | null;
  durationSec: number;
  createdAt: string;
}

/** Thông tin số lần đã làm — dùng để chọn bài CHƯA làm trước */
export interface AttemptFields {
  attemptCount?: number;
  lastAttemptAt?: string | null;
}

export interface VocabMatchingSet {
  id: string;
  taskTitle: string;
  instructionVi: string;
  wordBank: string[];
  /** Nghĩa tiếng Việt cho từng từ trong ngân hàng 10 từ (bấm vào để xem khi chưa biết) */
  wordBankVi?: Record<string, string>;
  /** Phiên âm quốc tế (IPA Anh-Anh) cho từng từ trong ngân hàng 10 từ */
  wordBankIpa?: Record<string, string>;
  pairs: Array<{
    id: string;
    prompt: string;
    /** Dịch nghĩa tiếng Việt cho câu/cụm câu hỏi (giữ nguyên chỗ trống để không lộ đáp án) */
    promptVi?: string;
    correctWord: string;
    explainEn: string;
    explainVi: string;
  }>;
}

export interface GrammarDrillItem {
  id: string;
  code: string;
  wrong: string;
  fixed: string;
  bugToken: string;
  fixOptions: string[];
  correctOptionIndex: number;
  explainEn: string;
  explainVi: string;
}

export interface ReadingOrderingTask {
  title: string;
  topicVi: string;
  firstSentenceFixed: string;
  jumbledSentences: Array<{
    id: string;
    textEn: string;
    textVi: string;
  }>;
  correctOrder: string[];
  explainEn: string;
  explainVi: string;
}

export interface ReadingPassageRecord extends AttemptFields {
  id: string;
  examId?: string;
  dayNumber: number | null;
  slot: string;
  skill: string;
  part: string;
  level: string;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  content: {
    orderingTask?: ReadingOrderingTask;
    paragraphs: Array<{ id: string; label: string; textEn: string; textVi: string }>;
    keyPhrases?: Array<{
      phrase: string;
      meaningVi: string;
      noteEn: string;
      noteVi: string;
    }>;
    questions: Array<{
      id: string;
      paragraphId: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      evidence: string;
      paraphrase?: { inText: string; inAnswer: string };
      explainEn: string;
      explainVi: string;
    }>;
  };
  createdAt: string;
  completed: boolean;
  latestScore: number | null;
  latestCefr?: string | null;
  latestAnswers: Record<string, number> | null;
  lastCompletedAt: string | null;
  rereadCount: number;
  lastRereadAt: string | null;
  savedWords: Array<{
    id: string;
    front: { label?: string; prompt?: string; sourceExerciseId?: string | null };
    back: { answer?: string; en?: string; vi?: string };
  }>;
}

export interface ListeningExerciseRecord extends AttemptFields {
  id: string;
  examId?: string;
  dayNumber: number | null;
  slot: string;
  skill: string;
  part: string;
  level: string;
  accent: string | null;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  audioUrl: string;
  content: {
    maxExamPlays?: number;
    accentNoteVi?: string;
    segments: Array<{
      speaker: string;
      accent: "US" | "UK" | "AU";
      gender: "female" | "male";
      textEn: string;
      textVi: string;
    }>;
    dictationIndices?: number[];
    questions: Array<{
      id: string;
      segmentIndex: number;
      prompt: string;
      options: string[];
      correctIndex: number;
      paraphrase?: { inText: string; inAnswer: string };
      explainEn: string;
      explainVi: string;
    }>;
  };
  createdAt: string;
  completed: boolean;
  latestScore: number | null;
  latestCefr?: string | null;
  dictationCount: number;
}

export interface AptisWritingPartSpec {
  id: string;
  label: string;
  promptEn?: string;
  hintVi: string;
  minWords: number;
  maxWords: number;
  placeholder?: string;
  questions?: string[];
  /** Giọng văn bắt buộc của phần này (Part 4.1 informal · 4.2 formal) */
  register?: "formal" | "informal";
}

export interface WritingSubmissionInfo {
  id: string;
  status: "auto_graded" | "pending_grading" | "graded";
  userAnswer: {
    text?: string;
    partsAnswer?: Record<string, string>;
    wordCount?: number;
    scaffoldLevel?: number;
    rewriteOf?: string | null;
  };
  scoreVstep: number | null;
  cefrLevel?: string | null;
  grading: {
    summaryEn: string;
    summaryVi: string;
    detailEn?: string;
    detailVi?: string;
    cefrLevel?: string;
    criteria?: Record<string, number>;
    inlineDiffs?: Array<{
      wrong: string;
      right: string;
      code?: string;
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
  } | null;
  durationSec: number;
  createdAt: string;
  gradedAt: string | null;
}

export interface WritingExerciseRecord extends AttemptFields {
  id: string;
  examId?: string;
  dayNumber: number | null;
  slot: string;
  skill: string;
  part: string;
  level: string;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  content: {
    templateId?: string;
    minWords: number;
    safeWords: number;
    suggestedMinutes: number;
    minParagraphs: number;
    promptEn: string;
    promptVi: string;
    aptisParts?: AptisWritingPartSpec[];
    guidedSections?: Array<{
      step: string;
      hintVi: string;
      starterEn: string;
    }>;
    outlineBullets?: string[];
    targetVocab?: string[];
  };
  createdAt: string;
  latestSubmission: WritingSubmissionInfo | null;
  /** Bài đã chấm gần nhất (để viết lại theo nhận xét) */
  latestGraded?: WritingSubmissionInfo | null;
}

export interface SpeakingSubmissionItem {
  id: string;
  status: "auto_graded" | "pending_grading" | "graded";
  userAnswer: { transcript?: string; localFile?: string; sizeBytes?: number };
  audioUrl: string | null;
  scoreVstep: number | null;
  cefrLevel?: string | null;
  grading: WritingExerciseRecord["latestSubmission"] extends infer T
    ? T extends { grading: infer G }
      ? G
      : never
    : never;
  durationSec: number;
  createdAt: string;
  gradedAt: string | null;
}

export interface SpeakingVisualScene {
  id: string;
  label: string;
  captionVi: string;
  imageUrl?: string;
}

export interface SpeakingExerciseRecord {
  id: string;
  examId?: string;
  dayNumber: number | null;
  slot: string;
  skill: string;
  part: string;
  level: string;
  title: string;
  summaryVi: string;
  estimatedMinutes: number;
  content: {
    partType?:
      | "part1"
      | "part2"
      | "part3"
      | "aptis_part2"
      | "aptis_part3"
      | "aptis_part4";
    prepSeconds?: number;
    speakSeconds?: number;
    topic?: string;
    visualScenes?: SpeakingVisualScene[];
    questions?: string[];
    situationEn?: string;
    situationVi?: string;
    options?: string[];
    mindMapCenter?: string;
    mindMapBranches?: string[];
    followUpQuestions?: string[];
    ideaHints?: string[];
  };
  createdAt: string;
  latestSubmission: SpeakingSubmissionItem | null;
  history: SpeakingSubmissionItem[];
}

export interface ReviewCardRecord {
  id: string;
  itemType: "vocab" | "grammar" | "upgrade" | "mistake";
  skill: string;
  grammarCode: string | null;
  front: { label?: string; prompt?: string; sourceExerciseId?: string | null };
  back: { answer?: string; en?: string; vi?: string };
  nextReviewAt: string;
  isDue: boolean;
  createdAt: string;
}

export interface ContextualPassageBlock {
  id: string;
  label: string;
  textEn: string;
  textVi: string;
}

export interface ContextualVocabItem {
  id: string;
  term: string;
  matchedSurface: string;
  pos: string;
  /** Phiên âm quốc tế (IPA Anh-Anh) */
  phonetic?: string;
  meaningVi: string;
  contextSentenceEn: string;
  contextSentenceVi: string;
  noteEn: string;
  noteVi: string;
  fromUserSelection: boolean;
  /** true nếu đây là từ từng làm nhầm ở bài nối từ / trắc nghiệm */
  fromMistake?: boolean;
}

export interface ContextualQuestionItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  userAnswerIndex: number | null;
  wasWrong: boolean;
  code?: string | null;
  evidence?: string;
  paraphrase?: { inText: string; inAnswer: string };
  explainEn: string;
  explainVi: string;
}

export interface ContextualReviewPack {
  exerciseId: string;
  skill: "reading" | "listening" | "grammar" | "vocab";
  part: string;
  level: string;
  title: string;
  summaryVi: string;
  audioUrl?: string | null;
  lastAttemptAt: string;
  lastScoreFormatted: string | null;
  reviewedCount: number;
  lastReviewedAt: string | null;
  needsReview: boolean;
  passages: ContextualPassageBlock[];
  vocabItems: ContextualVocabItem[];
  questions: ContextualQuestionItem[];
}

export interface WordLookupResult {
  word: string;
  phonetic: string;
  posVi: string;
  meaningVi: string;
  meaningsByPos: Array<{ posVi: string; terms: string[] }>;
  definitionEn: string;
  exampleEn: string;
  source: "local" | "online" | "hybrid";
  hasMeaningVi?: boolean;
  /** Cụm từ / collocation cố định được phát hiện trong câu ngữ cảnh chứa từ vừa bấm */
  contextPhrase?: {
    phrase: string;
    meaningVi: string;
    ipa?: string;
  };
}

export interface ContextualReviewResponse {
  exam: ExamTrack;
  packs: ContextualReviewPack[];
  dictionaryHints: Array<{
    id: string;
    term: string;
    pos: string;
    phonetic?: string;
    meaningVi: string;
  }>;
}

export interface ReviewQueueResponse {
  dueItems: ReviewCardRecord[];
  upcomingItems: ReviewCardRecord[];
  counts: {
    total: number;
    due: number;
    vocab: number;
    grammar: number;
    upgrade: number;
    mistake: number;
  };
}

export const api = {
  // Gửi kèm ngày lịch theo giờ máy để server tự chuyển ngày học đúng múi giờ
  getDashboard: () =>
    request<DashboardResponse>(`/api/dashboard?today=${encodeURIComponent(todayLocalStr())}`),

  // Multi-Exam Hub APIs
  getExams: () =>
    request<{ activeExamId: string; tracks: ExamTrack[] }>("/api/exams"),

  selectExam: (examId: string) =>
    request<{ ok: boolean; activeExamId: string }>("/api/exams/select", {
      method: "POST",
      body: JSON.stringify({ examId }),
    }),

  createExam: (payload: {
    name: string;
    subtitle?: string;
    examFamily: ExamFamily;
    targetLabel: string;
    targetScore: number;
    scaleMax: number;
    scoreUnit: string;
    sprintStartDate: string;
    examTargetDate: string;
    examCenter: string;
    totalDays: number;
    strategyTipVi?: string;
    activateNow?: boolean;
  }) =>
    request<{ ok: boolean; id: string }>("/api/exams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateExam: (
    examId: string,
    payload: {
      name?: string;
      subtitle?: string;
      targetLabel?: string;
      targetScore?: number;
      sprintStartDate?: string;
      examTargetDate?: string;
      examCenter?: string;
      totalDays?: number;
      currentDay?: number;
      strategyTipVi?: string;
    }
  ) =>
    request<{ ok: boolean }>(`/api/exams/${encodeURIComponent(examId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateDailyPlan: (
    day: number,
    payload: {
      examId?: string;
      morningStatus?: SessionStatus;
      afternoonStatus?: SessionStatus;
      eveningStatus?: SessionStatus;
      liteMode?: boolean;
      addMinutes?: number;
      addBonusDrill?: boolean;
    }
  ) =>
    request<{ ok: boolean }>(`/api/daily/${day}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateProfile: (payload: {
    currentDay?: number;
    examTargetDate?: string;
    explainDefaultLang?: "en" | "vi";
    /** Mục tiêu phút/ngày theo cường độ đang chọn (120 / 90 / 45) */
    dailyFloorMinutes?: number;
  }) =>
    request<{ ok: boolean }>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ ...payload, today: todayLocalStr() }),
    }),

  getDiagnostic: () =>
    request<{
      exam: ExamTrack;
      exercise: ExerciseRecord | null;
      latestSubmission: {
        id: string;
        status: string;
        scoreVstep: number | null;
        cefrLevel?: string | null;
        userAnswer: Record<string, unknown>;
        grading: Record<string, unknown> | null;
        createdAt: string;
      } | null;
    }>("/api/diagnostic"),

  submitDiagnostic: (payload: {
    exerciseId?: string;
    readingAnswers: Record<string, number>;
    grammarAnswers: Record<string, number>;
    writingText: string;
    speakingText: string;
    durationSec: number;
  }) =>
    request<{ ok: boolean; submissionId: string }>("/api/diagnostic/submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getExercises: (skill?: string) =>
    request<{ exercises: ExerciseRecord[] }>(
      skill ? `/api/exercises?skill=${encodeURIComponent(skill)}` : "/api/exercises"
    ),

  // Practice APIs
  getVocabGrammar: () =>
    request<{
      exam: ExamTrack;
      currentDay: number;
      vocabExercises: Array<
        ExerciseRecord &
          AttemptFields & {
            content: {
              cards?: VocabCardItem[];
              matchingSets?: VocabMatchingSet[];
            };
            attemptedSetTitles?: string[];
          }
      >;
      grammarExercises: Array<
        ExerciseRecord &
          AttemptFields & {
            content: { drills?: GrammarDrillItem[]; mcqItems?: CoreGrammarMcqItem[] };
          }
      >;
      savedVocabCount: number;
    }>("/api/practice/vocab-grammar"),

  /** Tra nghĩa tiếng Việt + phiên âm IPA kiểu eJOY (có nhận diện cụm từ đi kèm trong câu ngữ cảnh) */
  lookupWord: (word: string, context?: string) =>
    request<WordLookupResult>(
      `/api/practice/lookup?word=${encodeURIComponent(word.trim())}${
        context?.trim() ? `&context=${encodeURIComponent(context.trim())}` : ""
      }`
    ),

  /** Từ mới hôm nay: tối đa `limit` từ CHƯA học + các từ đã học 7 ngày qua (để ôn nhanh) */
  getNewWords: (limit: number) =>
    request<NewWordsResponse>(
      `/api/practice/new-words?limit=${encodeURIComponent(String(Math.max(0, limit)))}`
    ),

  submitMockResult: (payload: {
    paper: "core" | "reading" | "listening";
    correctCount: number;
    totalCount: number;
    sourceExerciseIds: string[];
    durationSec: number;
    official?: boolean;
    testName?: string;
    detail?: Record<string, unknown>;
  }) =>
    request<{
      ok: boolean;
      submissionId: string;
      score: number;
      cefrLevel: string | null;
      scoreFormatted: string;
      fresh: boolean;
      countedInEstimate: boolean;
    }>("/api/practice/mock-result", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMockResults: () =>
    request<{ exam: ExamTrack; results: MockResultRecord[] }>("/api/practice/mock-results"),

  completeVocabMatching: (payload: {
    exerciseId: string;
    taskTitle: string;
    correctCount: number;
    totalCount: number;
    missedPairs: Array<{
      prompt: string;
      correctWord: string;
      explainEn: string;
      explainVi: string;
    }>;
    durationSec: number;
  }) =>
    request<{
      ok: boolean;
      submissionId: string;
      score: number;
      cefrLevel: string | null;
      scoreFormatted: string;
      savedMistakesCount: number;
      firstAttempt: boolean;
      countedInEstimate: boolean;
    }>("/api/practice/vocab-matching-complete", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  rateFsrsCard: (payload: {
    cardKey: string;
    itemType?: "vocab" | "grammar" | "upgrade" | "mistake";
    skill?: string;
    grammarCode?: string | null;
    frontLabel: string;
    frontPrompt: string;
    backAnswer: string;
    backEn: string;
    backVi: string;
    rating: 1 | 2 | 3 | 4;
    addMinutes?: number;
  }) =>
    request<{ ok: boolean; id: string; nextReviewAt: string; nextLabelVi: string }>(
      "/api/practice/fsrs-rate",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  saveReviewCard: (payload: {
    itemType: "vocab" | "grammar" | "upgrade" | "mistake";
    skill: string;
    grammarCode?: string | null;
    frontLabel: string;
    frontPrompt: string;
    meaningVi?: string;
    backAnswer: string;
    backEn: string;
    backVi: string;
    sourceExerciseId?: string;
  }) =>
    request<{ ok: boolean; id: string }>("/api/practice/save-card", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getContextualReview: () =>
    request<ContextualReviewResponse>("/api/practice/contextual-review"),

  completeContextualReview: (payload: {
    exerciseId: string;
    practicedTerms: Array<{
      id: string;
      term: string;
      meaningVi: string;
      contextSentenceEn: string;
      rating: 1 | 2 | 3 | 4;
    }>;
    quizCorrect: number;
    quizTotal: number;
    durationSec: number;
  }) =>
    request<{ ok: boolean; savedFsrsCount: number }>(
      "/api/practice/contextual-review-complete",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  completeGrammarDrill: (payload: {
    exerciseId: string;
    /** "clinic" = sửa lỗi câu (ghi lỗi cá nhân) · "mcq" = trắc nghiệm Core A/B/C */
    kind?: "clinic" | "mcq";
    correctCount: number;
    totalCount: number;
    answers?: Record<string, number>;
    missedItems: Array<{
      code: string;
      wrong: string;
      fixed: string;
      explainEn: string;
      explainVi: string;
    }>;
    durationSec: number;
  }) =>
    request<{
      ok: boolean;
      submissionId: string;
      scoreVstep: number;
      cefrLevel?: string | null;
      scoreFormatted?: string;
      loggedMistakes: number;
      firstAttempt: boolean;
      countedInEstimate: boolean;
    }>("/api/practice/grammar-complete", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getReadingPassages: () =>
    request<{ exam: ExamTrack; passages: ReadingPassageRecord[] }>("/api/practice/reading"),

  submitReading: (payload: {
    exerciseId: string;
    answers: Record<string, number>;
    orderedIds?: string[];
    durationSec: number;
    autoSaveMistakes?: boolean;
    /** Đã mở bản dịch trong lúc làm → không tính vào điểm ước tính */
    assisted?: boolean;
  }) =>
    request<{
      ok: boolean;
      submissionId: string;
      correctCount: number;
      totalCount: number;
      orderingCorrect?: number;
      orderingTotal?: number;
      scoreVstep: number;
      cefrLevel?: string | null;
      scoreFormatted?: string;
      savedMistakesCount: number;
      firstAttempt: boolean;
      countedInEstimate: boolean;
    }>("/api/practice/reading-submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logReadingReread: (exerciseId: string, recalledCount: number, durationSec = 0) =>
    request<{ ok: boolean }>("/api/practice/reading-reread", {
      method: "POST",
      body: JSON.stringify({ exerciseId, recalledCount, durationSec }),
    }),

  // Listening APIs
  getListeningExercises: () =>
    request<{ exam: ExamTrack; items: ListeningExerciseRecord[] }>("/api/practice/listening"),

  submitListening: (payload: {
    exerciseId: string;
    mode: "practice" | "vlu_exam" | "aptis_exam";
    answers: Record<string, number>;
    durationSec: number;
    autoSaveMistakes?: boolean;
  }) =>
    request<{
      ok: boolean;
      submissionId: string;
      correctCount: number;
      totalCount: number;
      scoreVstep: number;
      cefrLevel?: string | null;
      scoreFormatted?: string;
      savedMistakesCount: number;
      firstAttempt: boolean;
      countedInEstimate: boolean;
    }>("/api/practice/listening-submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  completeDictation: (payload: {
    exerciseId: string;
    accuracyPct: number;
    endingSlips: number;
    durationSec?: number;
  }) =>
    request<{ ok: boolean }>("/api/practice/dictation-complete", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Writing APIs
  getWritingExercises: () =>
    request<{ exam: ExamTrack; items: WritingExerciseRecord[] }>("/api/practice/writing"),

  submitWriting: (payload: {
    exerciseId: string;
    text: string;
    partsAnswer?: Record<string, string>;
    wordCount: number;
    scaffoldLevel: 1 | 2 | 3;
    durationSec: number;
    /** Mã bài đã chấm mà bài này viết lại theo nhận xét */
    rewriteOf?: string;
  }) =>
    request<{ ok: boolean; submissionId: string }>("/api/practice/writing-submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Speaking APIs
  getSpeakingExercises: () =>
    request<{ exam: ExamTrack; items: SpeakingExerciseRecord[] }>("/api/practice/speaking"),

  submitSpeaking: (payload: {
    exerciseId: string;
    transcript: string;
    audioBase64: string;
    mimeType: string;
    durationSec: number;
  }) =>
    request<{ ok: boolean; submissionId: string; audioUrl: string }>(
      "/api/practice/speaking-submit",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Shared Review 4-in-1 FSRS APIs
  getReviewQueue: () => request<ReviewQueueResponse>("/api/practice/review"),

  answerReviewCard: (payload: {
    id: string;
    rating: 1 | 2 | 3 | 4;
    addMinutes?: number;
  }) =>
    request<{
      ok: boolean;
      nextReviewAt: string;
      nextLabelVi: string;
      reps: number;
      stabilityDays?: number;
      /** true: lỗi gốc vừa được tính là đã khắc phục · false: vừa mở lại · null: không đổi */
      errorResolved?: boolean | null;
    }>(
      "/api/practice/review-answer",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  deleteReviewCard: (id: string) =>
    request<{ ok: boolean }>(`/api/practice/review/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
