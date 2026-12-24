import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./lib/api";
import { formatExamScoreFull } from "./lib/examUtils";
import type {
  CoachNote,
  DashboardResponse,
  GrammarCode,
  SessionStatus,
  SubmissionRecord,
} from "./types/vstep";
import {
  CleanTopNav,
  MobileBottomNav,
  type MainTab,
} from "./components/layout/CleanTopNav";
import {
  GuidedSessionBar,
  type GuidedStep,
  type PracticeFocus,
  type PracticeSkillTab,
  type SessionPeriod,
  type StudyIntensity,
} from "./components/layout/GuidedSessionBar";
import { useStudyClock } from "./lib/studyClock";
import { AntigravityPanel } from "./components/layout/AntigravityPanel";
import { ExamSwitcherModal } from "./components/dashboard/ExamSwitcherModal";
import { TodayMinimalView } from "./components/dashboard/TodayMinimalView";
import { DiagnosticView } from "./components/diagnostic/DiagnosticView";
import { PracticeHubView } from "./components/practice/PracticeHubView";
import { ExamSimulatorView } from "./components/exam/ExamSimulatorView";
import { ReviewView } from "./components/practice/ReviewView";
import { ExamGuideView } from "./components/guide/ExamGuideView";
import {
  GrammarDocNavContext,
  GrammarReferenceDrawer,
  type DocTarget,
} from "./components/guide/GrammarReferenceDrawer";
import { DetailModal } from "./components/common/DetailModal";
import { DualLangText } from "./components/common/DualLangText";
import { WordLookupProvider } from "./components/common/WordLookup";

/** Mục tiêu phút/ngày theo quỹ thời gian người học chọn (mặc định 30 phút/ngày) */
const INTENSITY_TOTAL_MIN: Record<StudyIntensity, number> = {
  lite: 30,
  standard: 60,
  intensive: 90,
};

function parseRouteFromPathname(pathname: string): {
  tab: MainTab;
  skill?: PracticeSkillTab;
  explicitRoute: boolean;
} {
  const clean = pathname.replace(/\/+$/, "").toLowerCase();
  if (clean === "/huong-dan" || clean === "/cam-nang" || clean === "/guide") {
    return { tab: "guide", explicitRoute: true };
  }
  if (clean === "/video") {
    return { tab: "practice", skill: "video", explicitRoute: true };
  }
  if (clean === "/luyen-tap" || clean === "/practice") {
    return { tab: "practice", explicitRoute: true };
  }
  if (clean === "/phong-thi" || clean === "/exam") {
    return { tab: "exam_room", explicitRoute: true };
  }
  if (clean === "/on-the" || clean === "/fsrs" || clean === "/review") {
    return { tab: "review", explicitRoute: true };
  }
  if (clean === "/dau-vao" || clean === "/diagnostic") {
    return { tab: "diagnostic", explicitRoute: true };
  }
  return { tab: "today", explicitRoute: false };
}

function tabToPathname(tab: MainTab, skill?: PracticeSkillTab): string {
  if (tab === "guide") return "/huong-dan";
  if (tab === "practice") return skill === "video" ? "/video" : "/luyen-tap";
  if (tab === "exam_room") return "/phong-thi";
  if (tab === "review") return "/on-the";
  if (tab === "diagnostic") return "/dau-vao";
  return "/";
}

export default function App() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [busy, setBusy] = useState(false);

  const initialRoute = useMemo(
    () =>
      typeof window !== "undefined"
        ? parseRouteFromPathname(window.location.pathname)
        : { tab: "today" as MainTab, explicitRoute: false },
    []
  );

  const [tab, setTab] = useState<MainTab>(initialRoute.tab);
  const [practiceSkill, setPracticeSkill] = useState<PracticeSkillTab>(
    initialRoute.skill ?? "grammar"
  );
  const [practiceFocus, setPracticeFocus] = useState<PracticeFocus | null>(null);

  // Mặc định 30 phút/ngày (lite) để người tự học mở lên là theo được ngay
  const [intensity, setIntensity] = useState<StudyIntensity>(() => {
    if (typeof window === "undefined") return "lite";
    const saved = window.localStorage.getItem("fluentis_aptis_intensity_v2");
    return saved === "standard" || saved === "intensive" ? saved : "lite";
  });

  const [darkMode, setDarkMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [examModalOpen, setExamModalOpen] = useState(false);

  const [guidedActive, setGuidedActive] = useState(false);
  const [guidedIdx, setGuidedIdx] = useState(0);

  const [docDrawerTarget, setDocDrawerTarget] = useState<DocTarget | null>(null);
  const [guideDocTarget, setGuideDocTarget] = useState<DocTarget | null>(null);
  const [inspectedNote, setInspectedNote] = useState<CoachNote | null>(null);
  const [inspectedSubmission, setInspectedSubmission] = useState<SubmissionRecord | null>(null);
  const [dynamicContext, setDynamicContext] = useState<{ title: string; prompt: string } | null>(
    null
  );

  const openDocDrawer = useCallback((target: DocTarget) => {
    setDocDrawerTarget(target);
  }, []);

  const openDocInGuide = useCallback((target: DocTarget) => {
    setDocDrawerTarget(null);
    setGuideDocTarget(target);
    setGuidedActive(false);
    setTab("guide");
  }, []);

  const handleInspectGrammar = useCallback((code: GrammarCode) => {
    setDocDrawerTarget({ code });
  }, []);

  const handleContextChange = useCallback((title: string, prompt: string) => {
    setDynamicContext({ title, prompt });
  }, []);

  const fetchDashboardWithRetry = useCallback(async (retries: number) => {
    setSyncing(true);
    try {
      const res = await api.getDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      if (retries > 0) {
        await new Promise((r) => window.setTimeout(r, 800));
        await fetchDashboardWithRetry(retries - 1);
        return;
      }
      setError(err instanceof Error ? err.message : "Không thể kết nối API Fluentis");
    } finally {
      setSyncing(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    await fetchDashboardWithRetry(0);
  }, [fetchDashboardWithRetry]);

  useEffect(() => {
    void fetchDashboardWithRetry(4);
  }, [fetchDashboardWithRetry]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const nextPath = tabToPathname(tab, practiceSkill);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ tab, practiceSkill }, "", nextPath);
    }
  }, [tab, practiceSkill]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPathname(window.location.pathname);
      setTab(parsed.tab);
      if (parsed.skill) setPracticeSkill(parsed.skill);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleChangeIntensity = useCallback(
    (next: StudyIntensity) => {
      setIntensity(next);
      window.localStorage.setItem("fluentis_aptis_intensity_v2", next);
      void api
        .updateProfile({ dailyFloorMinutes: INTENSITY_TOTAL_MIN[next] })
        .then(() => loadDashboard())
        .catch(() => {});
    },
    [loadDashboard]
  );

  useEffect(() => {
    if (!data) return;
    const target = INTENSITY_TOTAL_MIN[intensity];
    if (data.profile.dailyFloorMinutes !== target) {
      void api.updateProfile({ dailyFloorMinutes: target }).catch(() => {});
    }
  }, [data, intensity]);

  const clock = useStudyClock({
    examId: data?.activeExam.id ?? null,
    day: data?.activeExam.currentDay ?? null,
    enabled: Boolean(data) && tab !== "today",
  });

  const prevTabRef = useRef(tab);
  useEffect(() => {
    if (tab === "today" && prevTabRef.current !== "today") void loadDashboard();
    prevTabRef.current = tab;
  }, [tab, loadDashboard]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "]") {
        e.preventDefault();
        setDrawerOpen((v) => !v);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        void loadDashboard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, loadDashboard]);

  // Chu trình học mới: Ôn bài cũ & Ghi từ vựng từ đoạn văn ↔ Luyện đề thực chiến mỗi ngày
  const fullDaySteps = useMemo<GuidedStep[]>(() => {
    const day = data?.activeExam.currentDay ?? 1;
    const isEven = day % 2 === 0;
    const coreIsVocab = day % 3 === 0;
    const ctx = data?.contextualReview;
    const hasPastTests = (ctx?.completedCount ?? 0) > 0;
    const unreviewedCount = ctx?.unreviewedCount ?? 0;
    const recTitle = ctx?.recommendedTitle;

    const contextualReviewStep: GuidedStep = hasPastTests
      ? {
          id: "d-ctx-review",
          period: "morning",
          title:
            unreviewedCount > 0
              ? "Ôn lại đề cũ & Ghi từ vựng từ đoạn văn"
              : "Đọc ôn bài cũ & Kiểm tra từ vựng ngữ cảnh",
          subtitle: recTitle
            ? `Đọc lại "${recTitle}" → ghi & gõ từ trong câu gốc → kiểm tra nhanh.`
            : "Đọc lại đoạn văn đã học, ghi từ vựng B1–B2 trong bài rồi làm kiểm tra ngắn.",
          minutes: intensity === "lite" ? 10 : 15,
          target: "contextual_review",
          focus: "contextual_review",
          hint: "Bôi đen bất kỳ từ nào trong đoạn văn để ghi thêm vào sổ từ trước khi kiểm tra.",
          slotToMark: "morningStatus",
        }
      : {
          id: "d-ctx-review-after",
          period: "evening",
          title: "Ôn lại đề vừa làm (Chiều nay hoặc Sáng mai)",
          subtitle:
            "Sau khi nộp đề ở Bước 1–2: đọc lại đoạn văn, rút từ vựng trong bài và kiểm tra nhanh.",
          minutes: intensity === "lite" ? 8 : 15,
          target: "contextual_review",
          focus: "contextual_review",
          hint: "Có thể làm ngay chiều/tối nay sau khi giải đề, hoặc để sáng ngày mai mở đầu ngày mới.",
          slotToMark: "eveningStatus",
        };

    const coreExamStep: GuidedStep = coreIsVocab
      ? {
          id: "d-core-vocab",
          period: hasPastTests ? "afternoon" : "morning",
          title: "Luyện đề mỗi ngày · Từ vựng nối từ (5 chọn 10)",
          subtitle:
            "Giải 1 bộ nối từ đúng cấu trúc thi — có dịch tiếng Việt khi cần & giải thích cụm từ hay đi cùng nhau.",
          minutes: intensity === "lite" ? 10 : 15,
          target: "vocab",
          focus: "vocab_matching",
          hint: "Làm xong bấm vào thẻ Tài liệu dưới câu hỏi để xem lại cụm từ dễ nhầm.",
          slotToMark: hasPastTests ? "afternoonStatus" : "morningStatus",
        }
      : {
          id: "d-core-gram",
          period: hasPastTests ? "afternoon" : "morning",
          title: "Luyện đề mỗi ngày · 10 câu Core Ngữ pháp (A/B/C)",
          subtitle:
            "Mỗi câu chọn xong (đúng hay sai) đều trỏ thẳng tới bài Tài liệu các Thì & Cấu trúc.",
          minutes: intensity === "lite" ? 10 : 15,
          target: "grammar",
          focus: "grammar_mcq",
          hint: "Bấm 'Đọc bài giảng tại chỗ' ngay dưới câu hỏi để ôn lại đúng cấu trúc vừa gặp.",
          slotToMark: hasPastTests ? "afternoonStatus" : "morningStatus",
        };

    const readingExamStep: GuidedStep = {
      id: "d-read",
      period: hasPastTests ? "evening" : "afternoon",
      title: "Luyện đề Đọc hiểu thực chiến",
      subtitle:
        "Giải 1 đề đọc ngắn — nộp xong xem dẫn chứng tô sáng & dùng đoạn văn này để ôn từ vào buổi sau.",
      minutes: intensity === "lite" ? 10 : intensity === "standard" ? 18 : 25,
      target: "reading",
      focus: "reading",
      hint: "Đề bạn làm hôm nay sẽ tự động được trích từ vựng để ôn lại vào chiều nay hoặc sáng mai.",
      slotToMark: hasPastTests ? "eveningStatus" : "afternoonStatus",
    };

    const listeningExamStep: GuidedStep = {
      id: "d-listen",
      period: hasPastTests ? "evening" : "afternoon",
      title: "Luyện đề Nghe hiểu thực chiến (nghe 2 lượt)",
      subtitle:
        "Giải 1 đề nghe giọng Anh/Úc/Mỹ — nộp xong có transcript & liên kết cấu trúc để ôn lại.",
      minutes: intensity === "lite" ? 10 : intensity === "standard" ? 15 : 25,
      target: "listening",
      focus: isEven ? "listening_exam" : "listening_practice",
      hint: "Chú ý thông tin đổi ý sau 'but / actually / however' — đề nghe xong sẽ sẵn sàng để ôn từ.",
      slotToMark: hasPastTests ? "eveningStatus" : "afternoonStatus",
    };

    const productiveStep: GuidedStep = isEven
      ? {
          id: "d-write",
          period: "evening",
          title:
            day % 4 === 0
              ? "Thực hành đề Viết Email Part 4"
              : "Thực hành đề Viết ngắn Part 1–3",
          subtitle:
            "Áp dụng các cấu trúc & từ vựng vừa học vào bài viết CLB, gửi chấm để lấy nhận xét B2.",
          minutes: intensity === "standard" ? 15 : 30,
          target: "writing",
          focus: day % 4 === 0 ? "writing_part4" : "writing_parts123",
          hint: "Tra nhanh cấu trúc Email Trang trọng / Thân mật (G11) trong ngăn Tài liệu nếu quên.",
        }
      : {
          id: "d-speak",
          period: "evening",
          title: "Thực hành đề Nói Aptis (Part 1–4)",
          subtitle: "Thu âm phản xạ 1–2 phút theo gợi ý ý tưởng và gửi chấm phát âm.",
          minutes: intensity === "standard" ? 15 : 25,
          target: "speaking",
          focus: "speaking_studio",
          hint: "Dùng các từ nối đối lập 'whereas / in contrast' vừa ôn để ăn điểm B2.",
        };

    // Nếu là Ngày 1 chưa có bài cũ: Làm đề trước (Bước 1 & 2) -> Ôn bài vừa làm (Bước 3)
    if (!hasPastTests) {
      if (intensity === "lite") {
        return [coreExamStep, readingExamStep, contextualReviewStep];
      }
      return [
        coreExamStep,
        readingExamStep,
        { ...listeningExamStep, slotToMark: undefined },
        contextualReviewStep,
      ];
    }

    // Đã có bài cũ: Đầu ngày luôn mở bằng Ôn bài cũ & Ghi từ ngữ cảnh -> sau đó Luyện đề mới hôm nay
    const mainPassageOrAudio = isEven ? listeningExamStep : readingExamStep;
    if (intensity === "lite") {
      return [contextualReviewStep, coreExamStep, mainPassageOrAudio];
    }

    if (intensity === "standard") {
      return [
        contextualReviewStep,
        coreExamStep,
        { ...mainPassageOrAudio, slotToMark: undefined },
        { ...productiveStep, slotToMark: "eveningStatus" },
      ];
    }

    return [
      contextualReviewStep,
      coreExamStep,
      { ...readingExamStep, slotToMark: undefined },
      { ...listeningExamStep, slotToMark: undefined },
      { ...productiveStep, slotToMark: "eveningStatus" },
    ];
  }, [data?.activeExam.currentDay, data?.contextualReview, intensity]);

  const navigateToGuidedStep = useCallback((step: GuidedStep) => {
    if (step.target === "review") {
      setTab("review");
    } else {
      setPracticeSkill(step.target);
      setPracticeFocus(step.focus ?? null);
      setTab("practice");
    }
    setDynamicContext(null);
  }, []);

  const handleStartPeriod = useCallback(
    (_period: SessionPeriod) => {
      if (fullDaySteps.length === 0) return;
      setGuidedIdx(0);
      setGuidedActive(true);
      navigateToGuidedStep(fullDaySteps[0]);
    },
    [fullDaySteps, navigateToGuidedStep]
  );

  const handleNextGuidedStep = async () => {
    if (!data) return;
    const currentStep = fullDaySteps[guidedIdx];
    setBusy(true);
    try {
      if (currentStep?.slotToMark) {
        await api.updateDailyPlan(data.activeExam.currentDay, {
          examId: data.activeExam.id,
          [currentStep.slotToMark]: "done",
        });
      }

      if (guidedIdx < fullDaySteps.length - 1) {
        const nextIdx = guidedIdx + 1;
        setGuidedIdx(nextIdx);
        navigateToGuidedStep(fullDaySteps[nextIdx]);
      } else {
        setGuidedActive(false);
        setTab("today");
      }
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSlotQuick = async (
    slot: "morningStatus" | "afternoonStatus" | "eveningStatus",
    next: SessionStatus
  ) => {
    if (!data) return;
    setBusy(true);
    try {
      await api.updateDailyPlan(data.activeExam.currentDay, {
        examId: data.activeExam.id,
        [slot]: next,
      });
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleLogOfflineMinutes = async (minutes: number) => {
    if (!data || !Number.isFinite(minutes) || minutes < 1) return;
    setBusy(true);
    try {
      await api.updateDailyPlan(data.activeExam.currentDay, {
        examId: data.activeExam.id,
        addMinutes: Math.min(180, Math.round(minutes)),
      });
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleOpenStep = (step: GuidedStep) => {
    const idx = fullDaySteps.findIndex((s) => s.id === step.id);
    if (idx >= 0) {
      setGuidedIdx(idx);
      setGuidedActive(true);
    }
    navigateToGuidedStep(step);
  };

  const handleSelectMainTab = (next: MainTab) => {
    if (next === "today") setGuidedActive(false);
    setTab(next);
    setDynamicContext(null);
  };

  const handleSelectExam = async (examId: string) => {
    setBusy(true);
    try {
      setGuidedActive(false);
      await api.selectExam(examId);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  const handleChangeDay = async (nextDay: number) => {
    if (!data || nextDay < 1 || nextDay > data.activeExam.totalDays) return;
    setBusy(true);
    try {
      await api.updateProfile({ currentDay: nextDay });
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="text-[15px] font-semibold text-[var(--danger)]">
          Chưa kết nối được API cục bộ
        </div>
        <p className="max-w-md text-[13px] text-[var(--ink-secondary)]">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="btn-primary-depth cursor-pointer rounded-xl px-4 py-2 text-[13px] font-semibold text-white"
        >
          Thử kết nối lại
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-dvh items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang mở không gian tự học Aptis B2...
      </div>
    );
  }

  const { activeExam } = data;

  const contextTitle =
    dynamicContext?.title ??
    (tab === "today"
      ? `Aptis ESOL B2 · Ngày ${activeExam.currentDay}`
      : tab === "guide"
        ? "Cẩm nang đề thi Aptis ESOL B2"
        : tab === "exam_room"
          ? "Phòng thi thử Aptis ESOL"
          : tab === "review"
            ? "Kho thẻ ôn tập"
            : `Luyện kỹ năng (${practiceSkill})`);

  const contextPrompt =
    dynamicContext?.prompt ??
    `Đang học Aptis ESOL General B2, Ngày ${activeExam.currentDay}.`;

  return (
    <GrammarDocNavContext.Provider value={{ openDocDrawer, openDocInGuide }}>
    <WordLookupProvider onCardSaved={() => void loadDashboard()}>
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <CleanTopNav
        activeTab={tab}
        activeExam={activeExam}
        dueReviewCount={data.dueReviewCount}
        pendingCount={data.pendingSubmissions.length}
        darkMode={darkMode}
        drawerOpen={drawerOpen}
        guidedActive={guidedActive}
        onSelectTab={handleSelectMainTab}
        onOpenExamSwitcher={() => setExamModalOpen(true)}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onToggleDrawer={() => setDrawerOpen((o) => !o)}
      />

      {guidedActive && (
        <GuidedSessionBar
          dayNumber={activeExam.currentDay}
          periodLabel={`Mục tiêu ${INTENSITY_TOTAL_MIN[intensity]}p`}
          steps={fullDaySteps}
          currentIndex={guidedIdx}
          busy={busy}
          onJumpStep={(i) => {
            setGuidedIdx(i);
            navigateToGuidedStep(fullDaySteps[i]);
          }}
          onNextStep={() => void handleNextGuidedStep()}
          onExit={() => {
            setGuidedActive(false);
            setTab("today");
          }}
        />
      )}

      <main key={activeExam.id} className="min-h-0 flex-1 overflow-hidden">
        {tab === "today" && (
          <TodayMinimalView
            data={data}
            busy={busy}
            intensity={intensity}
            steps={fullDaySteps}
            sessionStudySeconds={clock.sessionSeconds}
            onChangeIntensity={handleChangeIntensity}
            onStartPeriod={handleStartPeriod}
            onToggleSlotQuick={(slot, next) => void handleToggleSlotQuick(slot, next)}
            onOpenStep={handleOpenStep}
            onOpenSkill={(sk) => {
              setPracticeSkill(sk);
              setPracticeFocus(null);
              handleSelectMainTab("practice");
            }}
            onOpenReview={() => handleSelectMainTab("review")}
            onOpenContextualReview={() => {
              setPracticeSkill("contextual_review");
              setPracticeFocus("contextual_review");
              handleSelectMainTab("practice");
            }}
            onOpenExamRoom={() => handleSelectMainTab("exam_room")}
            onOpenGuide={() => {
              setGuideDocTarget(null);
              handleSelectMainTab("guide");
            }}
            onOpenGrammarHandbook={() => {
              setGuideDocTarget({ code: "G01" });
              handleSelectMainTab("guide");
            }}
            onChangeDay={(d) => void handleChangeDay(d)}
            onInspectGrammar={handleInspectGrammar}
            onLogOfflineMinutes={(m) => void handleLogOfflineMinutes(m)}
          />
        )}

        {tab === "guide" && (
          <ExamGuideView
            activeExam={activeExam}
            initialDocTarget={guideDocTarget}
            onOpenSkill={(sk) => {
              setPracticeSkill(sk);
              setPracticeFocus(null);
              handleSelectMainTab("practice");
            }}
            onOpenExamRoom={() => handleSelectMainTab("exam_room")}
            onOpenReview={() => handleSelectMainTab("review")}
          />
        )}

        {tab === "practice" && (
          <PracticeHubView
            activeSkill={practiceSkill}
            focus={practiceFocus}
            preferredReviewExId={data.contextualReview?.recommendedExerciseId}
            currentDay={activeExam.currentDay}
            intensity={intensity}
            explainDefaultLang={data.profile.explainDefaultLang}
            onSelectSkill={(sk) => {
              setPracticeSkill(sk);
              setPracticeFocus(null);
            }}
            onInspectGrammar={handleInspectGrammar}
            onProgressUpdated={loadDashboard}
            onContextChange={handleContextChange}
          />
        )}

        {tab === "exam_room" && (
          <ExamSimulatorView
            activeExam={activeExam}
            onProgressUpdated={loadDashboard}
          />
        )}

        {tab === "review" && (
          <div className="mx-auto h-full max-w-5xl overflow-y-auto px-3 pb-16 sm:px-4 sm:py-2 md:overflow-hidden md:pb-2">
            <ReviewView
              explainDefaultLang={data.profile.explainDefaultLang}
              onProgressUpdated={loadDashboard}
              onContextChange={handleContextChange}
            />
          </div>
        )}

        {tab === "diagnostic" && (
          <div className="mx-auto h-full max-w-5xl overflow-y-auto pb-16 md:overflow-hidden md:pb-0">
            <DiagnosticView
              explainDefaultLang={data.profile.explainDefaultLang}
              gateNotice={null}
              onSubmitted={loadDashboard}
              onEnterRoadmap={() => setTab("today")}
            />
          </div>
        )}
      </main>

      <MobileBottomNav
        activeTab={tab}
        dueReviewCount={data.dueReviewCount}
        onSelectTab={handleSelectMainTab}
      />

      <AntigravityPanel
        open={drawerOpen}
        syncing={syncing}
        activeExam={activeExam}
        contextTitle={contextTitle}
        contextPrompt={contextPrompt}
        explainDefaultLang={data.profile.explainDefaultLang}
        pendingSubmissions={data.pendingSubmissions}
        recentGraded={data.recentGraded}
        coachNotes={data.coachNotes}
        onClose={() => setDrawerOpen(false)}
        onRefresh={loadDashboard}
        onOpenNoteDetail={setInspectedNote}
        onOpenSubmissionDetail={setInspectedSubmission}
        onToggleExplainDefault={async () => {
          const nextLang = data.profile.explainDefaultLang === "en" ? "vi" : "en";
          await api.updateProfile({ explainDefaultLang: nextLang });
          await loadDashboard();
        }}
      />

      <ExamSwitcherModal
        open={examModalOpen}
        activeExam={activeExam}
        examTracks={data.examTracks}
        globalTotalMinutes={data.globalTotalMinutes}
        totalReviewCards={data.totalReviewCards}
        onClose={() => setExamModalOpen(false)}
        onSelectExam={handleSelectExam}
        onReload={loadDashboard}
      />

      <GrammarReferenceDrawer
        target={docDrawerTarget}
        onClose={() => setDocDrawerTarget(null)}
        onSelectCategory={setDocDrawerTarget}
        onOpenFullGuide={openDocInGuide}
      />

      <DetailModal
        open={Boolean(inspectedNote)}
        title={inspectedNote?.titleVi ?? ""}
        badge={inspectedNote?.badge}
        onClose={() => setInspectedNote(null)}
      >
        {inspectedNote && (
          <DualLangText
            en={inspectedNote.detailEn}
            vi={inspectedNote.detailVi}
            defaultLang={data.profile.explainDefaultLang}
          />
        )}
      </DetailModal>

      <DetailModal
        open={Boolean(inspectedSubmission)}
        title={inspectedSubmission?.exerciseTitle ?? "Kết quả chấm bài"}
        badge={
          inspectedSubmission?.scoreVstep != null
            ? formatExamScoreFull(inspectedSubmission.scoreVstep, activeExam)
            : undefined
        }
        onClose={() => setInspectedSubmission(null)}
      >
        {inspectedSubmission?.grading && (
          <div className="space-y-4">
            <DualLangText
              en={inspectedSubmission.grading.detailEn ?? inspectedSubmission.grading.summaryEn}
              vi={inspectedSubmission.grading.detailVi ?? inspectedSubmission.grading.summaryVi}
              defaultLang={data.profile.explainDefaultLang}
            />

            {inspectedSubmission.grading.inlineDiffs &&
              inspectedSubmission.grading.inlineDiffs.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
                    Các lỗi cần sửa
                  </div>
                  {inspectedSubmission.grading.inlineDiffs.map((d, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-[12.5px]"
                    >
                      <div className="line-through text-[var(--danger)]">{d.wrong}</div>
                      <div className="mt-0.5 font-semibold text-[var(--success)]">{d.right}</div>
                      <div className="mt-1.5">
                        <DualLangText
                          en={d.noteEn}
                          vi={d.noteVi}
                          defaultLang={data.profile.explainDefaultLang}
                          compact
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

            {inspectedSubmission.grading.upgrades &&
              inspectedSubmission.grading.upgrades.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
                    Nâng cấp câu lên mức B2 (đã tự lưu vào Kho ôn thẻ)
                  </div>
                  {inspectedSubmission.grading.upgrades.map((u, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-1 rounded-xl border border-[var(--border-hairline)] px-3 py-2 text-[12.5px] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="text-[var(--ink-muted)]">{u.a2}</span>
                      <span className="font-semibold text-[var(--accent)]">→ {u.b2}</span>
                    </div>
                  ))}
                </div>
              )}
          </div>
        )}
      </DetailModal>
    </div>
    </WordLookupProvider>
    </GrammarDocNavContext.Provider>
  );
}
