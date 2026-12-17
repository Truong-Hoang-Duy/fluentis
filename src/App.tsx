import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./lib/api";
import { formatExamScoreFull } from "./lib/examUtils";
import { GRAMMAR_TAXONOMY } from "./lib/grammar";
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

/** Mục tiêu phút/ngày của từng cường độ (dùng để tính "Overdrive" = vượt mục tiêu) */
const INTENSITY_TOTAL_MIN: Record<StudyIntensity, number> = {
  intensive: 120,
  standard: 90,
  lite: 45,
};
import { AntigravityPanel } from "./components/layout/AntigravityPanel";
import { ExamSwitcherModal } from "./components/dashboard/ExamSwitcherModal";
import { TodayMinimalView } from "./components/dashboard/TodayMinimalView";
import { DiagnosticView } from "./components/diagnostic/DiagnosticView";
import { PracticeHubView } from "./components/practice/PracticeHubView";
import { ExamSimulatorView } from "./components/exam/ExamSimulatorView";
import { ReviewView } from "./components/practice/ReviewView";
import { ExamGuideView } from "./components/guide/ExamGuideView";
import { DetailModal } from "./components/common/DetailModal";
import { DualLangText } from "./components/common/DualLangText";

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
    initialRoute.skill ?? "vocab"
  );
  // Chế độ cụ thể cần mở trong màn luyện tập (VD: viết lại bài đã chấm, nghe chế độ thi...)
  const [practiceFocus, setPracticeFocus] = useState<PracticeFocus | null>(null);
  const [intensity, setIntensity] = useState<StudyIntensity>(() => {
    if (typeof window === "undefined") return "intensive";
    const saved = window.localStorage.getItem("examhub_intensity");
    return saved === "standard" || saved === "lite" ? saved : "intensive";
  });
  const [darkMode, setDarkMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [examModalOpen, setExamModalOpen] = useState(false);

  // Chuỗi học dẫn đường theo từng buổi Sáng / Chiều / Tối hoặc cả ngày
  const [guidedActive, setGuidedActive] = useState(false);
  const [guidedPeriod, setGuidedPeriod] = useState<SessionPeriod>("morning");
  const [guidedIdx, setGuidedIdx] = useState(0);

  const [diagGateNotice, setDiagGateNotice] = useState<string | null>(null);
  const autoCheckedExamRef = useRef<string | null>(null);

  const [inspectedGrammar, setInspectedGrammar] = useState<GrammarCode | null>(null);
  const [inspectedNote, setInspectedNote] = useState<CoachNote | null>(null);
  const [inspectedSubmission, setInspectedSubmission] = useState<SubmissionRecord | null>(null);
  const [dynamicContext, setDynamicContext] = useState<{ title: string; prompt: string } | null>(
    null
  );

  const handleContextChange = useCallback((title: string, prompt: string) => {
    setDynamicContext({ title, prompt });
  }, []);

  const loadDashboard = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await api.getDashboard();
      setData(res);
      setError(null);
      if (autoCheckedExamRef.current !== res.activeExam.id) {
        autoCheckedExamRef.current = res.activeExam.id;
        const currentUrlRoute = parseRouteFromPathname(window.location.pathname);
        if (!res.activeExam.diagnosticDone && currentUrlRoute.tab !== "guide") {
          setTab("diagnostic");
          setDiagGateNotice(
            `Hoàn thành bài Đầu vào ${res.activeExam.name} (15 phút) để đo điểm nền — lộ trình Ngày 1 sẽ mở khóa ngay khi bạn nộp bài!`
          );
        } else {
          if (currentUrlRoute.explicitRoute) {
            setTab(currentUrlRoute.tab);
            if (currentUrlRoute.skill) setPracticeSkill(currentUrlRoute.skill);
          } else {
            setTab("today");
          }
          setDiagGateNotice(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối API Fluentis");
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  // Đồng bộ 2 chiều với đường dẫn trình duyệt (/huong-dan, /video, /luyen-tap, /phong-thi, /on-the)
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

  const handleChangeIntensity = useCallback((next: StudyIntensity) => {
    setIntensity(next);
    window.localStorage.setItem("examhub_intensity", next);
    void api
      .updateProfile({ dailyFloorMinutes: INTENSITY_TOTAL_MIN[next] })
      .then(() => loadDashboard())
      .catch(() => {});
  }, [loadDashboard]);

  // Đồng bộ mục tiêu phút/ngày trên server với cường độ đang chọn (để "Overdrive" có ý nghĩa)
  useEffect(() => {
    if (!data) return;
    const target = INTENSITY_TOTAL_MIN[intensity];
    if (data.profile.dailyFloorMinutes !== target) {
      void api.updateProfile({ dailyFloorMinutes: target }).catch(() => {});
    }
  }, [data, intensity]);

  // Đồng hồ học thật: chỉ đếm khi đang ở màn học và có thao tác
  const clock = useStudyClock({
    examId: data?.activeExam.id ?? null,
    day: data?.activeExam.currentDay ?? null,
    enabled: Boolean(data) && tab !== "today",
  });

  // Quay về màn Hôm nay → tải lại để thấy phút học & tiến độ mới nhất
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

  // Lịch học mỗi ngày (120p ở chế độ Tăng tốc; 90p/45p co giãn theo tỉ lệ).
  // Phân bổ trung bình/ngày: Từ mới 15 · Ôn FSRS 15 · Core 10 (ngày lẻ) · Listening 15 · Reading 15
  // · Writing 30 · Speaking 25. Video & tranh không còn trong lịch hằng ngày (tuỳ chọn cuối tuần).
  const fullDaySteps = useMemo<GuidedStep[]>(() => {
    const day = data?.activeExam.currentDay ?? 1;
    const isEven = day % 2 === 0;
    const coreIsVocab = day % 4 === 3; // ngày lẻ xen kẽ: Core Grammar ↔ Core Vocab
    const due = data?.dueReviewCount ?? 0;
    const scale = intensity === "intensive" ? 1 : intensity === "standard" ? 0.75 : 0.4;
    const sc = (m: number) => Math.max(4, Math.round(m * scale));

    const newWordsStep: GuidedStep = {
      id: "m-vocab-new",
      period: "morning",
      title: "Từ mới hôm nay (B1–B2): nghe · gõ lại · chấm độ nhớ",
      minutes: sc(15),
      target: "vocab",
      focus: "vocab_new",
      hint: "Gõ lại từng từ 1 lần rồi tự đặt 1 câu thật về bản thân",
    };
    const fsrsStep: GuidedStep = {
      id: "e-fsrs",
      period: "evening",
      title: due > 0 ? `Ôn FSRS: quét sạch ${due} thẻ đến hạn` : "Ôn FSRS (không còn thẻ đến hạn)",
      minutes: sc(15),
      target: "review",
      hint: "Gõ đáp án trước khi lật thẻ — nhớ chủ động mới hiệu quả",
      slotToMark: "eveningStatus",
    };

    if (!isEven) {
      return [
        newWordsStep,
        coreIsVocab
          ? {
              id: "m-core-vocab",
              period: "morning",
              title: "Core Vocab: 1 bộ nối từ (5 chọn 10) chưa làm",
              minutes: sc(10),
              target: "vocab",
              focus: "vocab_matching",
              hint: "Lần làm đầu tiên mới được tính vào điểm Core ước tính",
            }
          : {
              id: "m-core-gram",
              period: "morning",
              title: "Core Grammar: 1 bộ trắc nghiệm A/B/C chưa làm",
              minutes: sc(10),
              target: "grammar",
              focus: "grammar_mcq",
              hint: "Lần làm đầu tiên mới được tính vào điểm Core ước tính",
            },
        {
          id: "m-listen",
          period: "morning",
          title: "Listening luyện tập: 1 bài mới (được nghe lại, 0.85x) + chép chính tả",
          minutes: sc(10),
          target: "listening",
          focus: "listening_practice",
          slotToMark: "morningStatus",
        },
        {
          id: "a-read",
          period: "afternoon",
          title: "Reading: 1 bài chưa làm — không mở bản dịch khi đang làm",
          minutes: sc(30),
          target: "reading",
          focus: "reading",
          hint: "Mở bản dịch trước khi nộp → bài không được tính vào điểm ước tính",
        },
        {
          id: "a-write-short",
          period: "afternoon",
          title: "Writing Part 1–3: trả lời ngắn · điền form · 3 tin nhắn chat",
          minutes: sc(15),
          target: "writing",
          focus: "writing_parts123",
          slotToMark: "afternoonStatus",
        },
        {
          id: "e-speak",
          period: "evening",
          title: "Speaking Part 1–3: nghe bíp là nói ngay, không có thời gian chuẩn bị",
          minutes: sc(25),
          target: "speaking",
          focus: "speaking_studio",
          hint: "Nộp bản ghi để Antigravity nghe chấm phát âm",
        },
        fsrsStep,
      ];
    }

    return [
      newWordsStep,
      {
        id: "m-listen-exam",
        period: "morning",
        title: "Listening chế độ thi: 2 lượt nghe, không tua → điền từ khóa sau khi nộp",
        minutes: sc(20),
        target: "listening",
        focus: "listening_exam",
        hint: "Đọc câu hỏi và các phương án TRƯỚC khi bấm nghe",
        slotToMark: "morningStatus",
      },
      {
        id: "a-write-p4",
        period: "afternoon",
        title: "Writing Part 4: email bạn thân (~50 từ) + email quản lý (120–150 từ)",
        minutes: sc(30),
        target: "writing",
        focus: "writing_part4",
        hint: "Xem bảng 'Giọng văn' — sửa hết cảnh báo trước khi nộp",
      },
      {
        id: "a-rewrite",
        period: "afternoon",
        title: "Viết lại 1 bài đã chấm theo nhận xét (chưa có bài chấm → nhờ Antigravity chấm trước)",
        minutes: sc(15),
        target: "writing",
        focus: "writing_rewrite",
        slotToMark: "afternoonStatus",
      },
      {
        id: "e-shadow",
        period: "evening",
        title: "Shadowing B2 (0.85x → 1.0x) từ bài mẫu đã chấm",
        minutes: sc(10),
        target: "speaking",
        focus: "speaking_shadowing",
      },
      {
        id: "e-speak",
        period: "evening",
        title: "Speaking Part 2–4: tả / so sánh tranh hoặc nói dài 2 phút",
        minutes: sc(15),
        target: "speaking",
        focus: "speaking_studio",
        hint: "Part 2–3 không có thời gian chuẩn bị; Part 4 có 60 giây",
      },
      fsrsStep,
    ];
  }, [data?.activeExam.currentDay, data?.dueReviewCount, intensity]);

  const activeSteps = useMemo(() => {
    if (guidedPeriod === "all") return fullDaySteps;
    return fullDaySteps.filter((s) => s.period === guidedPeriod);
  }, [fullDaySteps, guidedPeriod]);

  const periodLabel =
    guidedPeriod === "morning"
      ? "Buổi Sáng"
      : guidedPeriod === "afternoon"
        ? "Buổi Chiều"
        : guidedPeriod === "evening"
          ? "Buổi Tối"
          : "Chuỗi Cả Ngày";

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
    (period: SessionPeriod) => {
      const list =
        period === "all" ? fullDaySteps : fullDaySteps.filter((s) => s.period === period);
      if (list.length === 0) return;
      setGuidedPeriod(period);
      setGuidedIdx(0);
      setGuidedActive(true);
      navigateToGuidedStep(list[0]);
    },
    [fullDaySteps, navigateToGuidedStep]
  );

  const handleNextGuidedStep = async () => {
    if (!data) return;
    const currentStep = activeSteps[guidedIdx];
    setBusy(true);
    try {
      // Chỉ đánh dấu buổi đã xong — KHÔNG cộng phút theo kế hoạch (đồng hồ học tự đo thời gian thật)
      if (currentStep?.slotToMark) {
        await api.updateDailyPlan(data.activeExam.currentDay, {
          examId: data.activeExam.id,
          [currentStep.slotToMark]: "done",
        });
      }

      if (guidedIdx < activeSteps.length - 1) {
        const nextIdx = guidedIdx + 1;
        setGuidedIdx(nextIdx);
        navigateToGuidedStep(activeSteps[nextIdx]);
      } else {
        setGuidedActive(false);
        setTab("today");
      }
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  // Đánh dấu nhanh 1 buổi xong / hoàn tác — chỉ đổi trạng thái, không cộng phút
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

  // Ghi phút học NGOÀI app (VD: làm đề PDF chính thức trên giấy) — bạn tự nhập, có ghi rõ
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

  // Mở một bước học từ thẻ buổi học trên màn Hôm nay (đúng chế độ của bước đó)
  const handleOpenStep = (step: GuidedStep) => {
    if (data && !data.activeExam.diagnosticDone) {
      handleSelectMainTab(step.target === "review" ? "review" : "practice");
      return;
    }
    navigateToGuidedStep(step);
  };

  const handleSelectMainTab = (next: MainTab) => {
    if (
      data &&
      !data.activeExam.diagnosticDone &&
      next !== "diagnostic" &&
      next !== "guide"
    ) {
      setTab("diagnostic");
      setDiagGateNotice(
        `Hãy hoàn thành bài Đầu vào ${data.activeExam.name} (15 phút) trước khi mở khóa các chế độ học!`
      );
      return;
    }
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
        Đang mở không gian học...
      </div>
    );
  }

  const { activeExam } = data;
  const grammarRule = inspectedGrammar ? GRAMMAR_TAXONOMY[inspectedGrammar] : null;

  const contextTitle =
    dynamicContext?.title ??
    (tab === "today"
      ? `${activeExam.name} · Ngày ${activeExam.currentDay}/${activeExam.totalDays}`
      : tab === "guide"
        ? `Cẩm nang đề thi & Cách học · ${activeExam.name}`
        : tab === "exam_room"
          ? `Phòng thi chuẩn máy tính · ${activeExam.name}`
          : tab === "review"
            ? "Kho thẻ ôn tập FSRS dùng chung"
            : `${activeExam.name} · Luyện phản xạ (${practiceSkill})`);

  const contextPrompt =
    dynamicContext?.prompt ??
    `Kiểm tra tiến độ ${activeExam.name} (mục tiêu ${activeExam.targetLabel}, Ngày ${activeExam.currentDay}/${activeExam.totalDays}) và tạo thêm đề luyện sát format đi thi giúp tôi.`;

  return (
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
          periodLabel={periodLabel}
          steps={activeSteps}
          currentIndex={guidedIdx}
          busy={busy}
          onJumpStep={(i) => {
            setGuidedIdx(i);
            navigateToGuidedStep(activeSteps[i]);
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
            onOpenExamRoom={() => handleSelectMainTab("exam_room")}
            onOpenGuide={() => handleSelectMainTab("guide")}
            onChangeDay={(d) => void handleChangeDay(d)}
            onInspectGrammar={setInspectedGrammar}
            onLogOfflineMinutes={(m) => void handleLogOfflineMinutes(m)}
          />
        )}

        {tab === "guide" && (
          <ExamGuideView
            activeExam={activeExam}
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
            currentDay={activeExam.currentDay}
            intensity={intensity}
            explainDefaultLang={data.profile.explainDefaultLang}
            onSelectSkill={(sk) => {
              setPracticeSkill(sk);
              setPracticeFocus(null);
            }}
            onInspectGrammar={setInspectedGrammar}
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
              gateNotice={
                !activeExam.diagnosticDone
                  ? diagGateNotice ??
                    `Hoàn thành bài Đầu vào ${activeExam.name} 15 phút để mở khóa lộ trình Ngày 1!`
                  : null
              }
              onSubmitted={loadDashboard}
              onEnterRoadmap={() => {
                setDiagGateNotice(null);
                setTab("today");
              }}
            />
          </div>
        )}
      </main>

      {/* Thanh điều hướng dưới đáy cho Điện thoại (< md) */}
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

      <DetailModal
        open={Boolean(grammarRule)}
        title={grammarRule ? `${grammarRule.code} · ${grammarRule.nameVi}` : ""}
        subtitle="Lỗi ngữ pháp nền dùng chung cho mọi kỳ thi"
        badge="Ngữ pháp"
        onClose={() => setInspectedGrammar(null)}
      >
        {grammarRule && (
          <div className="space-y-4">
            <DualLangText
              en={grammarRule.detailEn}
              vi={grammarRule.detailVi}
              defaultLang={data.profile.explainDefaultLang}
            />
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-xl border border-red-500/30 bg-[var(--danger-soft)] p-3">
                <div className="text-[11px] font-semibold uppercase text-[var(--danger)]">
                  Câu sai thường gặp
                </div>
                <p className="mt-1 text-[13px] text-[var(--ink-primary)]">
                  {grammarRule.wrongExample}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-[var(--success-soft)] p-3">
                <div className="text-[11px] font-semibold uppercase text-[var(--success)]">
                  Cách viết chuẩn B2
                </div>
                <p className="mt-1 text-[13px] text-[var(--ink-primary)]">
                  {grammarRule.rightExample}
                </p>
              </div>
            </div>
          </div>
        )}
      </DetailModal>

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
                    Nâng cấp A2 → B2 (đã tự động lưu vào Kho FSRS chung)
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
  );
}
