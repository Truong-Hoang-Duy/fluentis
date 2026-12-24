import { useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  type ListeningExerciseRecord,
  type MockResultRecord,
  type SpeakingExerciseRecord,
  type VocabMatchingSet,
  type WritingExerciseRecord,
} from "../../lib/api";
import {
  APTIS_CORE_GRAMMAR_BANK,
  BUILTIN_CORE_MCQ_EXERCISE_ID,
  type CoreGrammarMcqItem,
} from "../../lib/coreGrammarBank";
import { formatDateVi, getAptisSkillCefr } from "../../lib/examUtils";
import { pickNextExercise } from "../../lib/exercisePicker";
import { playNeuralSpeech, stopActiveSpeech } from "../../lib/audio";
import type { ExamTrack } from "../../types/vstep";
import { IconVolume } from "../common/Icons";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";
import { Badge, Button, Dropdown, SegmentedControl } from "../ui/Primitives";

/** Mã nguồn của đề Reading 4 Parts dựng sẵn (để biết lần làm đầu hay làm lại) */
const BUILTIN_MOCK_READING_ID = "builtin-mock-reading-1";
const PAPER_SECONDS = { core: 25 * 60, reading: 35 * 60, listening: 20 * 60 } as const;
const PAPER_LABEL_VI: Record<string, string> = {
  core: "Core",
  reading: "Reading",
  listening: "Listening",
};
import { APTIS_MOCK_READING_4PARTS } from "./aptisOfficialMockData";
import { AptisSpeakingExamRunner } from "./AptisSpeakingExamRunner";

type PaperType = "lobby" | "core" | "reading" | "listening" | "writing" | "speaking";

interface ExamSimulatorViewProps {
  activeExam: ExamTrack;
  onProgressUpdated: () => void;
}

function formatExamTimer(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function countWords(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function ExamSimulatorView({
  activeExam,
  onProgressUpdated,
}: ExamSimulatorViewProps) {
  const [paper, setPaper] = useState<PaperType>("lobby");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [finished, setFinished] = useState(false);
  const [flaggedKeys, setFlaggedKeys] = useState<Set<string>>(() => new Set());

  // Loaded DB sets
  const [matchingSets, setMatchingSets] = useState<VocabMatchingSet[]>([]);
  const [listeningItems, setListeningItems] = useState<ListeningExerciseRecord[]>([]);
  const [writingItems, setWritingItems] = useState<WritingExerciseRecord[]>([]);
  const [speakingItems, setSpeakingItems] = useState<SpeakingExerciseRecord[]>([]);

  // Đề Core lấy từ bộ CHƯA làm trong DB (không dùng lại đúng 10 câu đang luyện hằng ngày)
  const [coreBank, setCoreBank] = useState<CoreGrammarMcqItem[]>(APTIS_CORE_GRAMMAR_BANK);
  const [coreSourceIds, setCoreSourceIds] = useState<string[]>([BUILTIN_CORE_MCQ_EXERCISE_ID]);
  const [coreAllFresh, setCoreAllFresh] = useState(true);
  const [listeningAllFresh, setListeningAllFresh] = useState(true);

  // Lưu kết quả thi thử + lịch sử + nhập điểm đề chính thức
  const [mockHistory, setMockHistory] = useState<MockResultRecord[]>([]);
  const [mockSaveMsg, setMockSaveMsg] = useState<string | null>(null);
  const mockSavedRef = useRef(false);
  const [officialForm, setOfficialForm] = useState({
    testName: "British Council Aptis practice test",
    coreCorrect: "",
    coreTotal: "50",
    readingCorrect: "",
    readingTotal: "",
    listeningCorrect: "",
    listeningTotal: "25",
  });
  const [officialMsg, setOfficialMsg] = useState<string | null>(null);
  const [officialBusy, setOfficialBusy] = useState(false);

  // Core Exam State (Part 1 Grammar A/B/C + Part 2 Vocab Matching)
  const [coreTab, setCoreTab] = useState<"grammar" | "vocab">("grammar");
  const [coreQIdx, setCoreQIdx] = useState(0);
  const [coreGrammarAns, setCoreGrammarAns] = useState<Record<string, number>>({});
  const [coreVocabSetIdx, setCoreVocabSetIdx] = useState(0);
  const [coreVocabAns, setCoreVocabAns] = useState<Record<string, string>>({});

  // Reading 4-Part Exam State
  const [readPart, setReadPart] = useState<1 | 2 | 3 | 4>(1);
  const [rp1Ans, setRp1Ans] = useState<Record<string, number>>({});
  const [rp2Order, setRp2Order] = useState<string[]>(() =>
    APTIS_MOCK_READING_4PARTS.part2.jumbled.map((j) => j.id)
  );
  const [rp3Ans, setRp3Ans] = useState<Record<string, string>>({});
  const [rp4Ans, setRp4Ans] = useState<Record<string, string>>({});

  // Listening 2-Play Exam State
  const [listExIdx, setListExIdx] = useState(0);
  const [listPlays, setListPlays] = useState<Record<string, number>>({});
  const [listAns, setListAns] = useState<Record<string, number>>({});
  const [listPlaying, setListPlaying] = useState(false);
  // Chế độ ẩn câu hỏi khi thi Nghe: "audio_question" (ẩn chữ câu hỏi, chỉ bấm nghe đọc câu hỏi) | "after_play" (ẩn hoàn toàn câu hỏi & đáp án cho tới khi nghe xong ít nhất 1 lượt) | "standard"
  // Mặc định "standard": đề thật cho xem câu hỏi & phương án TRƯỚC khi bấm nghe
  const [listBlindMode, setListBlindMode] = useState<
    "audio_question" | "after_play" | "standard"
  >("standard");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Writing Clean Exam State
  const [selectedWritingId, setSelectedWritingId] = useState("");
  const [writePartIdx, setWritePartIdx] = useState(0);
  const [writePartsAns, setWritePartsAns] = useState<Record<string, string>>({});
  const [writeFreeText, setWriteFreeText] = useState("");
  const [writeSubmittedMsg, setWriteSubmittedMsg] = useState<string | null>(null);

  const loadMockHistory = async () => {
    try {
      const res = await api.getMockResults();
      setMockHistory(res.results);
    } catch {
      /* bỏ qua */
    }
  };

  useEffect(() => {
    void api.getVocabGrammar().then((r) => {
      const sources: string[] = [];
      let fresh = true;

      // Bộ trắc nghiệm Core: ưu tiên bộ chưa làm
      const mcqSets = r.grammarExercises.filter((e) => (e.content.mcqItems ?? []).length > 0);
      const pick = pickNextExercise(mcqSets, activeExam.currentDay);
      if (pick.item) {
        setCoreBank((pick.item.content.mcqItems ?? []) as CoreGrammarMcqItem[]);
        sources.push(pick.item.id);
        fresh = pick.isFresh;
      } else {
        sources.push(BUILTIN_CORE_MCQ_EXERCISE_ID);
      }

      // Bộ nối từ: CHỈ lấy bộ chưa làm (tối đa 3) để đề còn "mới"; hết bộ mới mới dùng lại bộ cũ
      const allSets = r.vocabExercises.flatMap((ex) =>
        (ex.content.matchingSets ?? []).map((s) => ({
          exId: ex.id,
          set: s,
          attempted: (ex.attemptedSetTitles ?? []).includes(s.taskTitle),
        }))
      );
      const freshSets = allSets.filter((x) => !x.attempted);
      const chosen = (freshSets.length > 0 ? freshSets : allSets).slice(0, 3);
      setMatchingSets(chosen.map((x) => x.set));
      for (const x of chosen) {
        sources.push(`${x.exId}::${x.set.taskTitle}`);
        if (x.attempted) fresh = false;
      }

      setCoreSourceIds(sources);
      setCoreAllFresh(fresh);
    });
    void api.getListeningExercises().then((r) => {
      setListeningItems(r.items);
      setListeningAllFresh(r.items.every((i) => (i.attemptCount ?? 0) === 0));
    });
    void api.getWritingExercises().then((r) => {
      setWritingItems(r.items);
      if (r.items[0]) setSelectedWritingId(r.items[0].id);
    });
    void api.getSpeakingExercises().then((r) => setSpeakingItems(r.items));
    void loadMockHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown clock for active exam paper
  useEffect(() => {
    if (paper === "lobby" || paper === "speaking" || finished || secondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setFinished(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, paper, secondsLeft]);

  const toggleFlag = (key: string) => {
    setFlaggedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const startPaper = (next: PaperType) => {
    setFinished(false);
    setFlaggedKeys(new Set());
    setWriteSubmittedMsg(null);
    setMockSaveMsg(null);
    mockSavedRef.current = false;
    if (next === "core") {
      setSecondsLeft(25 * 60);
      setCoreTab("grammar");
      setCoreQIdx(0);
      setCoreGrammarAns({});
      setCoreVocabAns({});
    } else if (next === "reading") {
      setSecondsLeft(35 * 60);
      setReadPart(1);
      setRp1Ans({});
      setRp2Order(APTIS_MOCK_READING_4PARTS.part2.jumbled.map((j) => j.id));
      setRp3Ans({});
      setRp4Ans({});
    } else if (next === "listening") {
      setSecondsLeft(20 * 60);
      setListExIdx(0);
      setListPlays({});
      setListAns({});
    } else if (next === "writing") {
      setSecondsLeft(50 * 60);
      setWritePartIdx(0);
      setWritePartsAns({});
      setWriteFreeText("");
    }
    setPaper(next);
  };

  // Scoring calculations
  const coreResult = useMemo(() => {
    const gCorrect = coreBank.filter((q) => coreGrammarAns[q.id] === q.correctIndex).length;
    const allPairs = matchingSets.flatMap((s) => s.pairs);
    const vCorrect = allPairs.filter((p) => coreVocabAns[p.id] === p.correctWord).length;
    const total = coreBank.length + allPairs.length;
    const correct = gCorrect + vCorrect;
    const score50 = Math.round((correct / Math.max(1, total)) * 50);
    return { gCorrect, gTotal: coreBank.length, vCorrect, vTotal: allPairs.length, score50 };
  }, [coreBank, coreGrammarAns, coreVocabAns, matchingSets]);

  const readingResult = useMemo(() => {
    const p1 = APTIS_MOCK_READING_4PARTS.part1.gaps.filter(
      (g) => rp1Ans[g.id] === g.correctIndex
    ).length;
    const p2 = APTIS_MOCK_READING_4PARTS.part2.correctOrder.filter(
      (id, idx) => rp2Order[idx] === id
    ).length;
    const p3 = APTIS_MOCK_READING_4PARTS.part3.questions.filter(
      (q) => rp3Ans[q.id] === q.correctPerson
    ).length;
    const p4 = APTIS_MOCK_READING_4PARTS.part4.paragraphs.filter(
      (p) => rp4Ans[p.id] === p.correctHeading
    ).length;
    const total = 5 + 5 + 7 + 5; // 22 items
    const correct = p1 + p2 + p3 + p4;
    const score50 = Math.round((correct / total) * 50);
    const cefr = getAptisSkillCefr(score50, "reading");
    return { p1, p2, p3, p4, correct, total, score50, cefr };
  }, [rp1Ans, rp2Order, rp3Ans, rp4Ans]);

  const listeningResult = useMemo(() => {
    const allQs = listeningItems.flatMap((ex) =>
      ex.content.questions.map((q) => ({ key: `${ex.id}:${q.id}`, correct: q.correctIndex }))
    );
    const correct = allQs.filter((q) => listAns[q.key] === q.correct).length;
    const total = Math.max(1, allQs.length);
    const score50 = Math.round((correct / total) * 50);
    const cefr = getAptisSkillCefr(score50, "listening");
    return { correct, total, score50, cefr };
  }, [listAns, listeningItems]);

  const handleFinishPaper = async () => {
    stopActiveSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      setListPlaying(false);
    }
    if (paper === "writing") {
      const ex = writingItems.find((w) => w.id === selectedWritingId) ?? writingItems[0];
      if (ex) {
        const parts = ex.content.aptisParts;
        const combined =
          parts && parts.length > 0
            ? parts
                .map((p) => `[${p.label}]\n${(writePartsAns[p.id] ?? "").trim()}`)
                .join("\n\n")
            : writeFreeText;
        if (countWords(combined) >= 10) {
          const res = await api.submitWriting({
            exerciseId: ex.id,
            text: combined,
            partsAnswer: parts ? writePartsAns : undefined,
            wordCount: countWords(combined),
            scaffoldLevel: 3,
            durationSec: Math.max(0, 50 * 60 - secondsLeft),
          });
          setWriteSubmittedMsg(
            `Đã thu bài Writing (${res.submissionId}). Mở ngăn kéo Gia sư AI hoặc sang chat nhắn: "Chấm bài viết vừa nộp"!`
          );
          onProgressUpdated();
        } else {
          setWriteSubmittedMsg("Bài viết dưới 10 từ nên chưa thể gửi chấm.");
        }
      }
    }
    // Core / Reading / Listening: kết quả được lưu ở effect bên dưới (kể cả khi hết giờ tự nộp)
    setFinished(true);
  };

  // Lưu kết quả thi thử 1 lần mỗi lượt thi. Chỉ đề CHƯA từng gặp mới được tính vào điểm ước tính.
  useEffect(() => {
    if (!finished || mockSavedRef.current) return;
    if (paper !== "core" && paper !== "reading" && paper !== "listening") return;
    mockSavedRef.current = true;

    const payload =
      paper === "core"
        ? {
            paper: "core" as const,
            correctCount: coreResult.gCorrect + coreResult.vCorrect,
            totalCount: Math.max(1, coreResult.gTotal + coreResult.vTotal),
            sourceExerciseIds: coreSourceIds,
          }
        : paper === "reading"
          ? {
              paper: "reading" as const,
              correctCount: readingResult.correct,
              totalCount: readingResult.total,
              sourceExerciseIds: [BUILTIN_MOCK_READING_ID],
            }
          : {
              paper: "listening" as const,
              correctCount: listeningResult.correct,
              totalCount: listeningResult.total,
              sourceExerciseIds: listeningItems.map((i) => i.id),
            };

    void api
      .submitMockResult({
        ...payload,
        durationSec: Math.max(0, PAPER_SECONDS[paper] - secondsLeft),
      })
      .then((res) => {
        setMockSaveMsg(
          res.countedInEstimate
            ? `Đã lưu kết quả ${res.scoreFormatted} vào lịch sử thi thử — đề mới nên ĐÃ tính vào điểm ước tính.`
            : `Đã lưu kết quả ${res.scoreFormatted} vào lịch sử — đề có câu bạn đã gặp khi luyện tập nên KHÔNG tính vào điểm ước tính.`
        );
        void loadMockHistory();
        onProgressUpdated();
      })
      .catch(() => setMockSaveMsg("Không lưu được kết quả thi thử — kiểm tra kết nối API."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, paper]);

  // Nhập điểm đề thi thử CHÍNH THỨC (VD: bản PDF của British Council, tự chấm bằng đáp án)
  const handleSubmitOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (officialBusy) return;
    const sections: Array<{ paper: "core" | "reading" | "listening"; c: string; t: string }> = [
      { paper: "core", c: officialForm.coreCorrect, t: officialForm.coreTotal },
      { paper: "reading", c: officialForm.readingCorrect, t: officialForm.readingTotal },
      { paper: "listening", c: officialForm.listeningCorrect, t: officialForm.listeningTotal },
    ];
    const valid = sections
      .map((s) => ({ ...s, correct: Number(s.c), total: Number(s.t) }))
      .filter(
        (s) =>
          s.c.trim() !== "" &&
          Number.isFinite(s.correct) &&
          Number.isFinite(s.total) &&
          s.total >= 1 &&
          s.correct >= 0 &&
          s.correct <= s.total
      );
    if (valid.length === 0) {
      setOfficialMsg("Nhập ít nhất 1 phần: số câu đúng / tổng số câu (số câu đúng không lớn hơn tổng).");
      return;
    }
    setOfficialBusy(true);
    try {
      const saved: string[] = [];
      for (const s of valid) {
        const res = await api.submitMockResult({
          paper: s.paper,
          correctCount: Math.round(s.correct),
          totalCount: Math.round(s.total),
          sourceExerciseIds: [],
          durationSec: 0,
          official: true,
          testName: officialForm.testName.trim() || "Official practice test",
        });
        saved.push(`${PAPER_LABEL_VI[s.paper]} ${res.scoreFormatted}`);
      }
      setOfficialMsg(`Đã lưu & cập nhật điểm ước tính: ${saved.join(" · ")}`);
      setOfficialForm((f) => ({ ...f, coreCorrect: "", readingCorrect: "", listeningCorrect: "" }));
      void loadMockHistory();
      onProgressUpdated();
    } catch {
      setOfficialMsg("Không lưu được — kiểm tra kết nối API.");
    } finally {
      setOfficialBusy(false);
    }
  };

  // =========================================================================
  // 1. SẢNH CHỌN PHÒNG THI GIẢ LẬP (LOBBY)
  // =========================================================================
  if (paper === "lobby") {
    const readingMockDone = mockHistory.some((m) => m.paper === "reading" && !m.official);
    const cards: Array<{
      id: PaperType;
      title: string;
      time: string;
      cut: string;
      desc: string;
      warnVi?: string;
    }> = [
      {
        id: "core",
        title: "1. Core Test (Grammar & Vocabulary)",
        time: "25 phút",
        cut: "Mục tiêu ≥ 38/50",
        desc: "Part 1: Trắc nghiệm Grammar 3 đáp án A/B/C & Hội thoại · Part 2: Nối từ Vocab 5 chọn 10.",
        warnVi: coreAllFresh
          ? undefined
          : "Đề có câu bạn đã gặp khi luyện → kết quả chỉ để tham khảo, KHÔNG tính vào điểm ước tính.",
      },
      {
        id: "reading",
        title: "2. Reading Official 4 Parts",
        time: "35 phút",
        cut: "Chuẩn B2 ≥ 38/50",
        desc: "Đủ 4 phần chuẩn phần mềm thi: Điền từ dropdown trong câu (P1) → Xếp câu (P2) → Ghép 4 người A/B/C/D (P3) → Chọn Tiêu đề đầu đoạn (P4).",
        warnVi: readingMockDone
          ? "Bạn đã làm đề Reading dựng sẵn này → làm lại KHÔNG tính vào điểm ước tính. Dùng đề PDF chính thức để đo lại."
          : undefined,
      },
      {
        id: "listening",
        title: "3. Listening Official (2-Play Locked)",
        time: "20 phút",
        cut: "Chuẩn B2 ≥ 34/50 · C ≥ 42/50",
        desc: "Khóa tua thanh thời gian, mỗi băng chỉ được bấm nghe đúng 2 lượt. Câu hỏi hiện sẵn để đọc trước như đề thật.",
        warnVi: listeningAllFresh
          ? undefined
          : "Đề dùng các bài nghe bạn đã luyện → kết quả KHÔNG tính vào điểm ước tính.",
      },
      {
        id: "writing",
        title: "4. Writing Club 4 Parts (Clean Screen)",
        time: "50 phút",
        cut: "Chuẩn B2 ≥ 40/50",
        desc: "Màn hình trắng không gợi ý, tắt gạch đỏ chính tả, làm liền mạch Part 1 → Part 4 (2 Email) và nộp thẳng về Antigravity chấm.",
      },
      {
        id: "speaking",
        title: "5. Speaking Auto-Beep Simulator",
        time: "12 phút",
        cut: "Chuẩn B2 ≥ 41/50",
        desc: "Máy tự đọc câu hỏi giọng UK → Phát tiếng BÍP → Tự động thu âm liên hoàn hết câu 1 nhảy sang câu 2, câu 3 không dừng tay.",
      },
    ];

    return (
      <div className="thin-scroll h-full overflow-y-auto px-3.5 pt-4 pb-20 sm:px-5 sm:pt-5 md:pb-6">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="card-elevated rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="dark">BRITISH COUNCIL COMPUTER-BASED FORMAT</Badge>
              <Badge tone="accent">{activeExam.targetLabel}</Badge>
            </div>
            <h1 className="mt-2.5 text-[19px] font-bold text-[var(--ink-primary)] sm:text-[21px]">
              Phòng Thi Chuẩn Máy Tính · {activeExam.name}
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
              Giao diện sạch bỏ toàn bộ gợi ý, đồng hồ đếm ngược thật, có nút cắm cờ (Flag) xem lại câu phân vân và thao tác dropdown giống hệt khi đi thi thật.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {cards.map((c) => (
              <div
                key={c.id}
                className="card-elevated flex flex-col justify-between rounded-2xl p-4 transition hover:border-[var(--accent)]/60 sm:p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="neutral" className="font-mono-num">
                      ⏱ {c.time}
                    </Badge>
                    <Badge tone="accent" className="font-mono-num">
                      {c.cut}
                    </Badge>
                  </div>
                  <h2 className="mt-3 text-[15.5px] font-bold text-[var(--ink-primary)]">
                    {c.title}
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                    {c.desc}
                  </p>
                  {c.warnVi && (
                    <p className="mt-2 rounded-lg bg-[var(--gold-soft)] px-2.5 py-1.5 text-[11.5px] leading-snug text-[var(--gold)]">
                      {c.warnVi}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-[var(--border-hairline)] pt-3.5">
                  <Button
                    variant="dark"
                    size="md"
                    fullWidth
                    onClick={() => startPaper(c.id)}
                  >
                    Vào phòng thi phần này →
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* NHẬP ĐIỂM ĐỀ THI THỬ CHÍNH THỨC (đo điểm nền thật, mỗi ~6 tuần) */}
          <form
            onSubmit={(e) => void handleSubmitOfficial(e)}
            className="card-elevated space-y-3 rounded-2xl p-4 sm:p-5"
          >
            <div>
              <h2 className="text-[15px] font-bold text-[var(--ink-primary)]">
                Nhập điểm đề thi thử chính thức (British Council)
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                Làm đề PDF chính thức trên giấy (tuần 0, 6, 12, 18 — mỗi lần một đề khác), tự chấm Core /
                Reading / Listening bằng đáp án rồi nhập số câu đúng. Đây là nguồn đo điểm đáng tin nhất nên
                được tính với trọng số cao. Writing & Speaking: nộp bài viết/ghi âm để Antigravity chấm.
              </p>
            </div>
            <label className="block text-[12px] text-[var(--ink-secondary)]">
              Tên đề
              <input
                type="text"
                value={officialForm.testName}
                onChange={(e) => setOfficialForm((f) => ({ ...f, testName: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12.5px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ["core", "Core (Grammar + Vocab)", "coreCorrect", "coreTotal"],
                  ["reading", "Reading", "readingCorrect", "readingTotal"],
                  ["listening", "Listening", "listeningCorrect", "listeningTotal"],
                ] as const
              ).map(([key, label, cField, tField]) => (
                <div
                  key={key}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-2.5"
                >
                  <div className="text-[12px] font-semibold text-[var(--ink-primary)]">{label}</div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[var(--ink-secondary)]">
                    <input
                      type="number"
                      min={0}
                      placeholder="đúng"
                      value={officialForm[cField]}
                      onChange={(e) =>
                        setOfficialForm((f) => ({ ...f, [cField]: e.target.value }))
                      }
                      className="font-mono-num w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[12.5px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                    />
                    <span>/</span>
                    <input
                      type="number"
                      min={1}
                      placeholder="tổng"
                      value={officialForm[tField]}
                      onChange={(e) =>
                        setOfficialForm((f) => ({ ...f, [tField]: e.target.value }))
                      }
                      className="font-mono-num w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[12.5px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                    />
                    <span>câu</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] text-[var(--ink-muted)]">
                {officialMsg ??
                  "Điểm được quy đổi theo tỉ lệ câu đúng sang thang /50 (ước tính — thang chính thức không công bố cách quy đổi)."}
              </span>
              <Button variant="primary" size="sm" type="submit" disabled={officialBusy}>
                {officialBusy ? "Đang lưu..." : "Lưu kết quả đề chính thức"}
              </Button>
            </div>
          </form>

          {/* LỊCH SỬ THI THỬ ĐÃ LƯU */}
          <div className="card-elevated rounded-2xl p-4 sm:p-5">
            <h2 className="text-[15px] font-bold text-[var(--ink-primary)]">Lịch sử thi thử</h2>
            {mockHistory.length === 0 ? (
              <p className="mt-1.5 text-[12.5px] text-[var(--ink-muted)]">
                Chưa có kết quả nào. Kết quả Core / Reading / Listening sẽ tự lưu khi bạn nộp bài hoặc hết giờ.
              </p>
            ) : (
              <div className="mt-2.5 space-y-1.5">
                {mockHistory.slice(0, 12).map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-3 py-1.5 text-[12px]"
                  >
                    <span className="text-[var(--ink-secondary)]">
                      <span className="font-mono-num">{formatDateVi(m.createdAt.slice(0, 10))}</span> ·{" "}
                      <strong className="text-[var(--ink-primary)]">
                        {PAPER_LABEL_VI[m.paper] ?? m.paper}
                      </strong>{" "}
                      {m.official ? `· ${m.testName ?? "Đề chính thức"}` : "· Phòng thi app"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono-num font-bold text-[var(--ink-primary)]">
                        {m.correctCount}/{m.totalCount} · {m.score ?? "—"}/50
                        {m.cefrLevel ? ` (${m.cefrLevel})` : ""}
                      </span>
                      <Badge tone={m.fresh ? "success" : "neutral"}>
                        {m.fresh ? "tính điểm" : "đề đã gặp"}
                      </Badge>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. SPEAKING AUTO-BEEP RUNNER
  // =========================================================================
  if (paper === "speaking") {
    return (
      <AptisSpeakingExamRunner
        exercises={speakingItems}
        onSubmitted={onProgressUpdated}
        onExit={() => setPaper("lobby")}
      />
    );
  }

  // =========================================================================
  // 3. KHUNG PHẦN MỀM PHÒNG THI CHUNG CHO CORE / READING / LISTENING / WRITING
  // =========================================================================
  const lowTime = secondsLeft < 120;
  const currentWritingEx =
    writingItems.find((w) => w.id === selectedWritingId) ?? writingItems[0];
  const currentListEx = listeningItems[listExIdx] ?? listeningItems[0];

  return (
    <div className="flex h-full min-h-0 flex-col justify-between overflow-hidden bg-[var(--bg-canvas)]">
      {/* THANH TRÊN CHUẨN PHẦN MỀM THI MÁY TÍNH */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setPaper("lobby")}
          >
            ← Thoát
          </Button>
          <span className="text-[12.5px] font-bold tracking-wide text-[var(--ink-primary)] uppercase sm:text-[13.5px]">
            Aptis ESOL · {paper.toUpperCase()} TEST
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!finished && (
            <div
              className={`font-mono-num rounded-xl border px-3 py-1 text-[13.5px] font-bold ${
                lowTime
                  ? "border-red-500/30 bg-[var(--danger-soft)] text-[var(--danger)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              }`}
            >
              ⏱ {formatExamTimer(secondsLeft)}
            </div>
          )}

          {!finished ? (
            <Button
              variant="success"
              size="sm"
              onClick={() => void handleFinishPaper()}
            >
              Nộp bài thi (Finish)
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setPaper("lobby")}
            >
              Về danh sách bài thi
            </Button>
          )}
        </div>
      </div>

      {/* VÙNG BÀI THI Ở GIỮA */}
      <div className="thin-scroll mx-auto w-full max-w-5xl flex-1 overflow-y-auto p-3.5 pb-20 sm:p-5 md:pb-6">
        {/* KẾT QUẢ CHẤM TỨC THÌ SAU KHI NỘP */}
        {finished && paper === "core" && (
          <div className="mb-4 rounded-2xl border border-emerald-500/45 bg-[var(--success-soft)] p-4">
            <div className="text-[16px] font-bold text-[var(--success)]">
              Kết quả Core Test: {coreResult.score50}/50 điểm{" "}
              {coreResult.score50 >= 38 ? "★ Đạt mục tiêu Core ≥ 38/50" : "(Mục tiêu: ≥ 38/50)"}
            </div>
            <div className="mt-1 text-[13px] text-[var(--ink-primary)]">
              Grammar A/B/C: Đúng {coreResult.gCorrect}/{coreResult.gTotal} · Vocab Matching: Đúng{" "}
              {coreResult.vCorrect}/{coreResult.vTotal}
            </div>
            {mockSaveMsg && (
              <div className="mt-1.5 text-[12px] text-[var(--ink-secondary)]">{mockSaveMsg}</div>
            )}
          </div>
        )}

        {finished && paper === "reading" && (
          <div className="mb-4 rounded-2xl border border-emerald-500/45 bg-[var(--success-soft)] p-4">
            <div className="text-[16px] font-bold text-[var(--success)]">
              Kết quả Reading Official: {readingResult.score50}/50 · Bậc CEFR:{" "}
              {readingResult.cefr} (Ngưỡng B2 Hội đồng Anh: ≥ 38/50)
            </div>
            <div className="mt-1 text-[13px] text-[var(--ink-primary)]">
              Part 1 (Email): {readingResult.p1}/5 · Part 2 (Xếp câu): {readingResult.p2}/5 · Part 3
              (Ghép 4 người): {readingResult.p3}/7 · Part 4 (Tiêu đề): {readingResult.p4}/5
            </div>
            {mockSaveMsg && (
              <div className="mt-1.5 text-[12px] text-[var(--ink-secondary)]">{mockSaveMsg}</div>
            )}
          </div>
        )}

        {finished && paper === "listening" && (
          <div className="mb-4 rounded-2xl border border-emerald-500/45 bg-[var(--success-soft)] p-4">
            <div className="text-[16px] font-bold text-[var(--success)]">
              Kết quả Listening Official: {listeningResult.score50}/50 · Bậc CEFR:{" "}
              {listeningResult.cefr} (Ngưỡng B2: ≥ 34/50 · C: ≥ 42/50)
            </div>
            <div className="mt-1 text-[13px] text-[var(--ink-primary)]">
              Đúng {listeningResult.correct}/{listeningResult.total} câu nghe khóa 2 lượt.
            </div>
            {mockSaveMsg && (
              <div className="mt-1.5 text-[12px] text-[var(--ink-secondary)]">{mockSaveMsg}</div>
            )}
          </div>
        )}

        {finished && paper === "writing" && writeSubmittedMsg && (
          <div className="mb-4 rounded-2xl border border-emerald-500/45 bg-[var(--success-soft)] p-4 text-[14px] font-semibold text-[var(--success)]">
            {writeSubmittedMsg}
          </div>
        )}

        {/* ------------------- A. CORE TEST (GRAMMAR A/B/C + VOCAB MATCHING) ------------------- */}
        {paper === "core" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <SegmentedControl
                value={coreTab}
                onChange={setCoreTab}
                items={[
                  {
                    id: "grammar",
                    label: "Part 1 · Grammar",
                    badge: `${coreBank.length} câu`,
                  },
                  {
                    id: "vocab",
                    label: "Part 2 · Vocabulary",
                    badge: `${matchingSets.length} Task`,
                  },
                ]}
              />
            </div>

            {coreTab === "grammar" ? (
              (() => {
                const q = coreBank[coreQIdx];
                const fKey = `cg:${q.id}`;
                const isFlagged = flaggedKeys.has(fKey);
                return (
                  <div className="card-elevated rounded-2xl p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                      <span className="font-mono-num text-[12.5px] font-bold text-[var(--ink-secondary)]">
                        Grammar Question {coreQIdx + 1} of {coreBank.length}
                      </span>
                      <Button
                        variant={isFlagged ? "gold" : "secondary"}
                        size="xs"
                        onClick={() => toggleFlag(fKey)}
                      >
                        ⚑ {isFlagged ? "Đã cắm cờ xem lại" : "Flag (Xem lại sau)"}
                      </Button>
                    </div>

                    <div className="my-5 whitespace-pre-line text-[16px] leading-relaxed font-medium text-[var(--ink-primary)] sm:my-6 sm:text-[17px]">
                      {q.prompt}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {q.options.map((opt, oIdx) => {
                        const chosen = coreGrammarAns[q.id] === oIdx;
                        const right = oIdx === q.correctIndex;
                        let cls =
                          "border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)]/50";
                        if (finished && right)
                          cls =
                            "border-emerald-500 bg-[var(--success-soft)] font-bold text-[var(--success)]";
                        else if (finished && chosen && !right)
                          cls =
                            "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                        else if (chosen)
                          cls =
                            "border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--accent)] shadow-2xs";

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={finished}
                            onClick={() =>
                              setCoreGrammarAns((prev) => ({ ...prev, [q.id]: oIdx }))
                            }
                            className={`cursor-pointer rounded-xl border px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${cls}`}
                          >
                            <strong className="font-mono-num mr-2">
                              {String.fromCharCode(65 + oIdx)}.
                            </strong>
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {finished && (
                      <div className="mt-4 space-y-2.5">
                        <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-[12.5px] text-[var(--ink-secondary)]">
                          Giải thích: {q.explainVi}
                        </p>
                        <QuestionDocLinkBar
                          compact
                          input={{
                            code: q.code,
                            prompt: q.prompt,
                            options: q.options,
                            answer: q.options[q.correctIndex],
                            explainEn: q.explainEn,
                            explainVi: q.explainVi,
                            skill: "grammar",
                          }}
                        />
                      </div>
                    )}

                    {/* Thanh đánh số câu ở đáy chuẩn máy thi */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
                      <div className="flex flex-wrap gap-1.5">
                        {coreBank.map((item, idx) => {
                          const fl = flaggedKeys.has(`cg:${item.id}`);
                          const ans = coreGrammarAns[item.id] !== undefined;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setCoreQIdx(idx)}
                              className={`font-mono-num h-8 w-8 cursor-pointer rounded-lg border text-[12px] font-bold transition ${
                                idx === coreQIdx
                                  ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-2xs"
                                  : fl
                                    ? "border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]"
                                    : ans
                                      ? "border-[var(--ink-primary)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                                      : "border-[var(--border-hairline)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={coreQIdx === 0}
                          onClick={() => setCoreQIdx((i) => Math.max(0, i - 1))}
                        >
                          ← Back
                        </Button>
                        <Button
                          variant="dark"
                          size="sm"
                          onClick={() => {
                            if (coreQIdx < coreBank.length - 1) {
                              setCoreQIdx((i) => i + 1);
                            } else {
                              setCoreTab("vocab");
                            }
                          }}
                        >
                          Next →
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="card-elevated rounded-2xl p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                  <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                    {matchingSets[coreVocabSetIdx]?.taskTitle ?? "Vocabulary Matching"}
                  </span>
                  {matchingSets.length > 0 && (
                    <SegmentedControl
                      size="sm"
                      value={String(coreVocabSetIdx)}
                      onChange={(v) => setCoreVocabSetIdx(Number(v))}
                      items={matchingSets.map((s, idx) => ({
                        id: String(idx),
                        label: `Task ${idx + 1}`,
                      }))}
                    />
                  )}
                </div>

                {matchingSets[coreVocabSetIdx] &&
                  (() => {
                    const activeSet = matchingSets[coreVocabSetIdx];
                    const usedInSet = new Set(
                      activeSet.pairs
                        .map((p) => coreVocabAns[p.id])
                        .filter((v): v is string => Boolean(v))
                    );
                    return (
                      <div className="space-y-3">
                        {activeSet.pairs.map((pair, pIdx) => {
                          const val = coreVocabAns[pair.id] ?? "";
                          const right = finished && val === pair.correctWord;
                          const wrong = finished && val !== pair.correctWord;
                          return (
                            <div
                              key={pair.id}
                              className={`flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                                right
                                  ? "border-emerald-500 bg-[var(--success-soft)]/50"
                                  : wrong
                                    ? "border-red-500 bg-[var(--danger-soft)]/50"
                                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                              }`}
                            >
                              <span className="text-[14px] font-medium text-[var(--ink-primary)]">
                                <span className="font-mono-num mr-1.5 font-bold text-[var(--ink-muted)]">
                                  {pIdx + 1}.
                                </span>
                                {pair.prompt}
                                {wrong && (
                                  <strong className="ml-2 text-[12.5px] text-[var(--success)]">
                                    (Đúng: {pair.correctWord})
                                  </strong>
                                )}
                              </span>
                              <Dropdown
                                disabled={finished}
                                value={val}
                                placeholder="Chọn từ phù hợp..."
                                align="right"
                                status={
                                  finished ? (right ? "correct" : "wrong") : "default"
                                }
                                className="w-full sm:w-52"
                                options={activeSet.wordBank.map((w) => {
                                  const usedElsewhere = usedInSet.has(w) && w !== val;
                                  return {
                                    value: w,
                                    label: w,
                                    muted: usedElsewhere,
                                    hint: usedElsewhere ? "đã chọn" : undefined,
                                  };
                                })}
                                onChange={(nextVal) =>
                                  setCoreVocabAns((prev) => ({
                                    ...prev,
                                    [pair.id]: nextVal,
                                  }))
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
              </div>
            )}
          </div>
        )}

        {/* ------------------- B. READING OFFICIAL 4 PARTS ------------------- */}
        {paper === "reading" && (
          <div className="space-y-4">
            <SegmentedControl
              value={String(readPart) as "1" | "2" | "3" | "4"}
              onChange={(v) => setReadPart(Number(v) as 1 | 2 | 3 | 4)}
              items={([1, 2, 3, 4] as const).map((pt) => ({
                id: String(pt) as "1" | "2" | "3" | "4",
                label: `Part ${pt} of 4`,
              }))}
            />

            {/* PART 1: EMAIL DROPDOWN NGAY GIỮA DÒNG VĂN BẢN */}
            {readPart === 1 && (
              <div className="card-elevated rounded-2xl p-4 sm:p-6">
                <div className="mb-3 text-[12.5px] font-semibold text-[var(--ink-muted)]">
                  Part 1 · Choose one word (A, B, or C) for each space in the email below.
                </div>
                <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[15px] leading-[2.3] text-[var(--ink-primary)] sm:p-5 sm:text-[15.5px]">
                  <p className="font-semibold">{APTIS_MOCK_READING_4PARTS.part1.greeting}</p>
                  <p className="text-[13.5px] text-[var(--ink-muted)]">
                    {APTIS_MOCK_READING_4PARTS.part1.exampleLine}
                  </p>
                  <div>
                    {APTIS_MOCK_READING_4PARTS.part1.gaps.map((g) => {
                      const picked = rp1Ans[g.id];
                      const right = finished && picked === g.correctIndex;
                      const wrong = finished && picked !== g.correctIndex;
                      return (
                        <span key={g.id}>
                          {g.before}{" "}
                          <Dropdown
                            inline
                            disabled={finished}
                            placeholder="Chọn từ..."
                            value={picked !== undefined ? String(picked) : ""}
                            status={
                              finished ? (right ? "correct" : "wrong") : "default"
                            }
                            options={g.options.map((opt, idx) => ({
                              value: String(idx),
                              label: opt,
                            }))}
                            onChange={(v) =>
                              setRp1Ans((prev) => ({
                                ...prev,
                                [g.id]: Number(v),
                              }))
                            }
                          />
                          {wrong && (
                            <strong className="mr-1 text-[12.5px] text-[var(--success)]">
                              [{g.options[g.correctIndex]}]
                            </strong>
                          )}{" "}
                          {g.after}{" "}
                        </span>
                      );
                    })}
                  </div>
                  <p className="whitespace-pre-line pt-2 font-medium">
                    {APTIS_MOCK_READING_4PARTS.part1.signOff}
                  </p>
                </div>
              </div>
            )}

            {/* PART 2: SẮP XẾP THỨ TỰ 6 CÂU */}
            {readPart === 2 && (
              <div className="card-elevated rounded-2xl p-4 sm:p-6">
                <div className="mb-3 text-[12.5px] font-semibold text-[var(--ink-muted)]">
                  Part 2 · Put the sentences below into the correct order to make a coherent report. The first sentence is done for you.
                </div>
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 text-[14.5px] font-semibold">
                    {APTIS_MOCK_READING_4PARTS.part2.fixedFirst}
                  </div>
                  {rp2Order.map((id, idx) => {
                    const item = APTIS_MOCK_READING_4PARTS.part2.jumbled.find(
                      (j) => j.id === id
                    );
                    if (!item) return null;
                    const expectedIdx =
                      APTIS_MOCK_READING_4PARTS.part2.correctOrder.indexOf(id);
                    const right = finished && expectedIdx === idx;
                    const wrong = finished && expectedIdx !== idx;

                    const move = (dir: -1 | 1) => {
                      const next = idx + dir;
                      if (next < 0 || next >= rp2Order.length) return;
                      setRp2Order((prev) => {
                        const arr = [...prev];
                        const [m] = arr.splice(idx, 1);
                        arr.splice(next, 0, m);
                        return arr;
                      });
                    };

                    return (
                      <div
                        key={id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-[14px] sm:text-[14.5px] ${
                          right
                            ? "border-emerald-500 bg-[var(--success-soft)]/50"
                            : wrong
                              ? "border-red-500 bg-[var(--danger-soft)]/50"
                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                        }`}
                      >
                        <span>
                          <strong className="font-mono-num mr-2 text-[var(--accent)]">
                            {idx + 2}.
                          </strong>
                          {item.text}
                          {wrong && (
                            <strong className="ml-2 text-[12px] text-[var(--success)]">
                              (Vị trí đúng: #{expectedIdx + 2})
                            </strong>
                          )}
                        </span>
                        {!finished && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              variant="secondary"
                              size="xs"
                              disabled={idx === 0}
                              onClick={() => move(-1)}
                            >
                              ↑
                            </Button>
                            <Button
                              variant="secondary"
                              size="xs"
                              disabled={idx === rp2Order.length - 1}
                              onClick={() => move(1)}
                            >
                              ↓
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PART 3: 4 NGƯỜI TRÁI + 7 CÂU CHỌN DROPDOWN A/B/C/D PHẢI (GIỐNG 100% MÁY THI) */}
            {readPart === 3 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="card-elevated space-y-3 rounded-2xl p-4 sm:p-5 lg:col-span-7">
                  <div className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                    {APTIS_MOCK_READING_4PARTS.part3.topic}
                  </div>
                  {APTIS_MOCK_READING_4PARTS.part3.people.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="text-[12.5px] font-bold text-[var(--accent)]">
                        {p.name}
                      </div>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--ink-primary)]">
                        {p.text}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="card-elevated space-y-2.5 rounded-2xl p-4 sm:p-5 lg:col-span-5">
                  <div className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                    Read the four texts and match each question to Person A, B, C, or D:
                  </div>
                  {APTIS_MOCK_READING_4PARTS.part3.questions.map((q, idx) => {
                    const val = rp3Ans[q.id] ?? "";
                    const right = finished && val === q.correctPerson;
                    const wrong = finished && val !== q.correctPerson;
                    return (
                      <div
                        key={q.id}
                        className={`space-y-2 rounded-xl border p-3 ${
                          right
                            ? "border-emerald-500 bg-[var(--success-soft)]/50"
                            : wrong
                              ? "border-red-500 bg-[var(--danger-soft)]/50"
                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                        }`}
                      >
                        <div className="text-[13px] font-medium text-[var(--ink-primary)]">
                          {idx + 1}. {q.prompt}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Dropdown
                            disabled={finished}
                            value={val}
                            placeholder="Chọn người..."
                            status={
                              finished ? (right ? "correct" : "wrong") : "default"
                            }
                            className="w-44"
                            options={(["A", "B", "C", "D"] as const).map((p) => ({
                              value: p,
                              label: `Person ${p}`,
                            }))}
                            onChange={(nextVal) =>
                              setRp3Ans((prev) => ({ ...prev, [q.id]: nextVal }))
                            }
                          />
                          {wrong && (
                            <span className="text-[12px] font-bold text-[var(--success)]">
                              Đúng: Person {q.correctPerson}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PART 4: CHỌN TIÊU ĐỀ (HEADING DROPDOWN) ĐẶT NGAY TRÊN ĐẦU MỖI ĐOẠN VĂN */}
            {readPart === 4 &&
              (() => {
                const usedHeadings = new Set(
                  Object.values(rp4Ans).filter((v): v is string => Boolean(v))
                );
                return (
                  <div className="card-elevated space-y-4 rounded-2xl p-4 sm:p-6">
                    <div>
                      <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
                        {APTIS_MOCK_READING_4PARTS.part4.title}
                      </h2>
                      <p className="text-[12.5px] text-[var(--ink-muted)]">
                        Part 4 · Choose the most suitable heading for each paragraph from the drop-down list (there are two extra headings you do not need).
                      </p>
                    </div>

                    {APTIS_MOCK_READING_4PARTS.part4.paragraphs.map((para, idx) => {
                      const val = rp4Ans[para.id] ?? "";
                      const right = finished && val === para.correctHeading;
                      const wrong = finished && val !== para.correctHeading;
                      return (
                        <div
                          key={para.id}
                          className={`space-y-2.5 rounded-xl border p-4 ${
                            right
                              ? "border-emerald-500 bg-[var(--success-soft)]/40"
                              : wrong
                                ? "border-red-500 bg-[var(--danger-soft)]/40"
                                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                          }`}
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <span className="font-mono-num shrink-0 text-[12px] font-bold text-[var(--accent)]">
                              Paragraph {idx + 1} Heading:
                            </span>
                            <Dropdown
                              disabled={finished}
                              value={val}
                              placeholder={`Chọn tiêu đề cho đoạn ${idx + 1}...`}
                              status={
                                finished ? (right ? "correct" : "wrong") : "default"
                              }
                              className="w-full sm:max-w-md sm:flex-1"
                              options={APTIS_MOCK_READING_4PARTS.part4.headingsBank.map(
                                (h) => {
                                  const usedElsewhere =
                                    usedHeadings.has(h) && h !== val;
                                  return {
                                    value: h,
                                    label: h,
                                    muted: usedElsewhere,
                                    hint: usedElsewhere ? "đã chọn" : undefined,
                                  };
                                }
                              )}
                              onChange={(nextVal) =>
                                setRp4Ans((prev) => ({
                                  ...prev,
                                  [para.id]: nextVal,
                                }))
                              }
                            />
                          </div>
                          {wrong && (
                            <div className="text-[12.5px] font-bold text-[var(--success)]">
                              ✓ Tiêu đề chuẩn: {para.correctHeading}
                            </div>
                          )}
                          <p className="text-[14.5px] leading-relaxed text-[var(--ink-primary)]">
                            {para.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
          </div>
        )}

        {/* ------------------- C. LISTENING OFFICIAL (2-PLAY LOCKED) ------------------- */}
        {paper === "listening" && currentListEx && (
          <div className="card-elevated space-y-4 rounded-2xl p-4 sm:p-6">
            <audio
              ref={audioRef}
              key={currentListEx.id}
              src={currentListEx.audioUrl}
              preload="none"
              onEnded={() => {
                setListPlaying(false);
                setListPlays((prev) => ({
                  ...prev,
                  [currentListEx.id]: (prev[currentListEx.id] ?? 0) + 1,
                }));
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <div className="text-[12px] font-bold text-[var(--ink-muted)]">
                  Recording {listExIdx + 1} of {listeningItems.length}
                </div>
                <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
                  {currentListEx.title}
                </h2>
              </div>

              <SegmentedControl
                size="sm"
                value={String(listExIdx)}
                onChange={(v) => {
                  if (audioRef.current) audioRef.current.pause();
                  setListPlaying(false);
                  setListExIdx(Number(v));
                }}
                items={listeningItems.map((_, idx) => ({
                  id: String(idx),
                  label: `Băng ${idx + 1}`,
                }))}
              />
            </div>

            {/* Chọn chế độ Ẩn câu hỏi khi thi Nghe */}
            {!finished && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3.5 py-2">
                <span className="text-[12px] font-semibold text-[var(--ink-secondary)]">
                  Chế độ hiển thị câu hỏi:
                </span>
                <SegmentedControl
                  size="sm"
                  value={listBlindMode}
                  onChange={setListBlindMode}
                  items={[
                    {
                      id: "after_play",
                      label: "🙈 Ẩn câu hỏi lúc nghe (Nghe xong mới mở)",
                    },
                    {
                      id: "audio_question",
                      label: "🎧 Ẩn chữ câu hỏi (Chỉ nghe đọc)",
                    },
                    { id: "standard", label: "👁 Hiện chữ câu hỏi" },
                  ]}
                />
              </div>
            )}

            {/* Hộp phát âm thanh khóa tối đa 2 lượt */}
            {(() => {
              const playsUsed = listPlays[currentListEx.id] ?? 0;
              const locked = playsUsed >= 2 || finished;
              const hideEntireQuizNow =
                !finished &&
                listBlindMode === "after_play" &&
                (listPlaying || playsUsed === 0);

              return (
                <>
                  <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-[13px] text-[var(--ink-secondary)]">
                      Kịch bản băng nghe đang <strong>ẩn 100%</strong>. Nghe tối đa{" "}
                      <strong>2 lần</strong> (Đã nghe:{" "}
                      <strong className="font-mono-num">{playsUsed}/2</strong>).
                    </div>
                    <Button
                      variant="primary"
                      size="md"
                      disabled={locked || listPlaying}
                      onClick={() => {
                        stopActiveSpeech();
                        if (audioRef.current) {
                          setListPlaying(true);
                          void audioRef.current
                            .play()
                            .catch(() => setListPlaying(false));
                        }
                      }}
                    >
                      {listPlaying
                        ? `🔊 Đang phát lượt ${playsUsed + 1}/2...`
                        : playsUsed >= 2
                          ? "Đã hết 2/2 lượt nghe"
                          : `▶ Phát băng (Lượt ${playsUsed + 1}/2)`}
                    </Button>
                  </div>

                  {hideEntireQuizNow ? (
                    <div className="rounded-2xl border border-dashed border-[var(--accent)]/45 bg-[var(--accent-soft)]/35 p-8 text-center">
                      <div className="text-[15px] font-bold text-[var(--ink-primary)]">
                        {listPlaying
                          ? "🎧 Đang phát băng — Toàn bộ câu hỏi đang ẩn để bạn tập trung 100% vào tai nghe!"
                          : "🙈 Câu hỏi & Đáp án đang được ẩn trước khi nghe"}
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-[var(--ink-secondary)]">
                        Hãy bấm <strong>▶ Phát băng (Lượt 1/2)</strong> ở trên. Ngay khi băng chạy xong lượt 1, hệ thống sẽ tự mở câu hỏi để bạn trả lời!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 pt-2">
                      {currentListEx.content.questions.map((q, idx) => {
                        const key = `${currentListEx.id}:${q.id}`;
                        const chosen = listAns[key];
                        const hidePromptText =
                          !finished && listBlindMode === "audio_question";

                        return (
                          <div
                            key={q.id}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                          >
                            {hidePromptText ? (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[13.5px] font-bold text-[var(--ink-secondary)]">
                                  Câu hỏi {idx + 1} ·{" "}
                                  <em className="font-normal text-[var(--ink-muted)]">
                                    (Đã ẩn chữ câu hỏi — Bấm nút để nghe đọc câu hỏi)
                                  </em>
                                </span>
                                <Button
                                  variant="soft"
                                  size="xs"
                                  leftIcon={<IconVolume />}
                                  onClick={() =>
                                    void playNeuralSpeech(q.prompt, {
                                      accent: "UK",
                                      gender: "female",
                                      toggleIfSame: true,
                                    })
                                  }
                                >
                                  Nghe đọc câu hỏi {idx + 1}
                                </Button>
                              </div>
                            ) : (
                              <div className="text-[14.5px] font-bold text-[var(--ink-primary)]">
                                {idx + 1}. {q.prompt}
                              </div>
                            )}

                            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {q.options.map((opt, oIdx) => {
                                const isPicked = chosen === oIdx;
                                const isRight = oIdx === q.correctIndex;
                                let cls =
                                  "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50";
                                if (finished && isRight)
                                  cls =
                                    "border-emerald-500 bg-[var(--success-soft)] font-bold text-[var(--success)]";
                                else if (finished && isPicked && !isRight)
                                  cls =
                                    "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                                else if (isPicked)
                                  cls =
                                    "border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--accent)] shadow-2xs";

                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={finished}
                                    onClick={() =>
                                      setListAns((prev) => ({
                                        ...prev,
                                        [key]: oIdx,
                                      }))
                                    }
                                    className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] transition active:scale-[0.99] ${cls}`}
                                  >
                                    {String.fromCharCode(65 + oIdx)}. {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* ------------------- D. WRITING CLUB 4 PARTS (CLEAN EXAM SCREEN) ------------------- */}
        {paper === "writing" && currentWritingEx && (
          <div className="card-elevated space-y-4 rounded-2xl p-4 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <Dropdown
                disabled={finished}
                value={currentWritingEx.id}
                placeholder="Chọn đề Writing..."
                className="w-full sm:w-80"
                options={writingItems.map((w) => ({
                  value: w.id,
                  label: w.title,
                }))}
                onChange={(nextId) => {
                  setSelectedWritingId(nextId);
                  setWritePartIdx(0);
                }}
              />

              {currentWritingEx.content.aptisParts && (
                <SegmentedControl
                  size="sm"
                  value={String(writePartIdx)}
                  onChange={(v) => setWritePartIdx(Number(v))}
                  items={currentWritingEx.content.aptisParts.map((pt, idx) => ({
                    id: String(idx),
                    label: pt.label.split("·")[0].trim(),
                  }))}
                />
              )}
            </div>

            {currentWritingEx.content.aptisParts ? (
              (() => {
                const pt =
                  currentWritingEx.content.aptisParts[writePartIdx] ??
                  currentWritingEx.content.aptisParts[0];
                const val = writePartsAns[pt.id] ?? "";
                const wc = countWords(val);
                return (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                      <div className="text-[14px] font-bold text-[var(--ink-primary)]">
                        {pt.label}
                      </div>
                      {pt.promptEn && (
                        <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-[var(--ink-primary)]">
                          {pt.promptEn}
                        </p>
                      )}
                      {pt.questions && (
                        <div className="mt-2 space-y-1 text-[14px] text-[var(--ink-primary)]">
                          {pt.questions.map((q) => (
                            <div key={q}>{q}</div>
                          ))}
                        </div>
                      )}
                    </div>

                    <textarea
                      rows={9}
                      disabled={finished}
                      value={val}
                      onChange={(e) =>
                        setWritePartsAns((prev) => ({
                          ...prev,
                          [pt.id]: e.target.value,
                        }))
                      }
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="off"
                      placeholder="Type your response here (spellcheck is disabled just like the official test)..."
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-[15px] leading-relaxed outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                      <span className="font-mono-num font-bold text-[var(--ink-secondary)]">
                        Word count: {wc} (Recommended: {pt.minWords}–{pt.maxWords} words)
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={writePartIdx === 0}
                          onClick={() =>
                            setWritePartIdx((i) => Math.max(0, i - 1))
                          }
                        >
                          ← Back
                        </Button>
                        {writePartIdx <
                          currentWritingEx.content.aptisParts.length - 1 && (
                          <Button
                            variant="dark"
                            size="sm"
                            onClick={() => setWritePartIdx((i) => i + 1)}
                          >
                            Next Task →
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="space-y-3">
                <div className="whitespace-pre-line rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[14.5px]">
                  {currentWritingEx.content.promptEn}
                </div>
                <textarea
                  rows={11}
                  disabled={finished}
                  value={writeFreeText}
                  onChange={(e) => setWriteFreeText(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-[15px] leading-relaxed outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
                />
                <div className="font-mono-num text-[12.5px] font-bold text-[var(--ink-secondary)]">
                  Word count: {countWords(writeFreeText)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
