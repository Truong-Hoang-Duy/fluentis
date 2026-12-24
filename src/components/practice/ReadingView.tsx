import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type ReadingPassageRecord } from "../../lib/api";
import { playNeuralSpeech } from "../../lib/audio";
import { formatExamScoreFull } from "../../lib/examUtils";
import { pickNextExercise, staleContentNoticeVi } from "../../lib/exercisePicker";
import type { ExamTrack } from "../../types/vstep";
import { DualLangText } from "../common/DualLangText";
import { IconVolume } from "../common/Icons";
import { ClickableEnglishText } from "../common/WordLookup";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";

interface ReadingViewProps {
  currentDay: number;
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

function speakText(text: string) {
  void playNeuralSpeech(text, { accent: "UK", gender: "female" });
}

// Render đoạn văn với highlight câu dẫn chứng (sau khi nộp bài)
function renderEvidenceParagraph(text: string, evidence?: string) {
  if (!evidence) return text;
  const idx = text.toLowerCase().indexOf(evidence.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + evidence.length);
  const after = text.slice(idx + evidence.length);
  return (
    <>
      {before}
      <mark className="rounded bg-emerald-500/20 px-1 py-0.5 font-medium text-[var(--ink-primary)] ring-1 ring-emerald-500/40">
        {match}
      </mark>
      {after}
    </>
  );
}

// Render đoạn văn ở chế độ Đọc lại theo ngữ cảnh (tô sáng cụm từ B2 hoặc Che cụm từ để tự nhớ!)
function renderContextualParagraph(
  text: string,
  phrases: string[],
  clozeMode: boolean,
  revealedSet: Set<string>,
  activePhrase: string | null,
  onSelectPhrase: (p: string) => void,
  sourceMeta?: { exerciseId?: string; title?: string }
) {
  if (phrases.length === 0) {
    return (
      <ClickableEnglishText
        text={text}
        sourceExerciseId={sourceMeta?.exerciseId}
        sourceTitle={sourceMeta?.title}
        skill="reading"
      />
    );
  }
  const escaped = [...phrases]
    .sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const matched = phrases.find((p) => p.toLowerCase() === part.toLowerCase());
    if (!matched) {
      return (
        <ClickableEnglishText
          key={idx}
          text={part}
          sentenceEn={text}
          sourceExerciseId={sourceMeta?.exerciseId}
          sourceTitle={sourceMeta?.title}
          skill="reading"
        />
      );
    }

    const isRevealed = !clozeMode || revealedSet.has(matched.toLowerCase());
    const isActive = activePhrase?.toLowerCase() === matched.toLowerCase();

    return (
      <button
        key={idx}
        type="button"
        onClick={() => onSelectPhrase(matched)}
        className={`mx-0.5 inline cursor-pointer rounded px-1.5 py-0.5 text-left font-semibold transition ${
          !isRevealed
            ? "border border-dashed border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
            : isActive
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--gold-soft)] text-[var(--ink-primary)] underline decoration-amber-500/70 decoration-2 underline-offset-2 hover:brightness-95"
        }`}
        title={isRevealed ? "Bấm xem nghĩa & luyện chép cụm này" : "Bấm để lật cụm từ ẩn"}
      >
        {isRevealed ? part : `[ ${matched[0]}${"_".repeat(Math.min(matched.length - 1, 8))} ]`}
      </button>
    );
  });
}

export function ReadingView({
  currentDay,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
}: ReadingViewProps) {
  const [examTrack, setExamTrack] = useState<ExamTrack | null>(null);
  const [passages, setPassages] = useState<ReadingPassageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"exam" | "reread">("exam");
  const [selectedId, setSelectedId] = useState<string>("");
  // false = đã hết bài đọc mới, đang mở lại bài cũ
  const [openedFresh, setOpenedFresh] = useState(true);

  // State cho chế độ Luyện đề mới (hỗ trợ thêm Aptis Part 2 Sentence Ordering)
  const [rightSubMode, setRightSubMode] = useState<"ordering" | "questions">("questions");
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [paraIndex, setParaIndex] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitInfo, setSubmitInfo] = useState<{
    correctCount: number;
    totalCount: number;
    orderingCorrect?: number;
    orderingTotal?: number;
    scoreVstep: number;
    scoreFormatted?: string;
    savedMistakesCount: number;
    firstAttempt?: boolean;
    countedInEstimate?: boolean;
  } | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  // State chọn lưu cụm từ khi bôi đen đoạn văn
  const [pickedSelection, setPickedSelection] = useState<{ text: string; sentence: string } | null>(
    null
  );
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // State cho chế độ Đọc lại theo ngữ cảnh (Contextual Re-Read)
  const [clozeMode, setClozeMode] = useState(false);
  const [revealedPhrases, setRevealedPhrases] = useState<Set<string>>(() => new Set());
  const [activePhrase, setActivePhrase] = useState<string | null>(null);
  const [rereadTyping, setRereadTyping] = useState("");
  const [rereadLogged, setRereadLogged] = useState(false);

  const loadPassages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getReadingPassages();
      setExamTrack(res.exam);
      setPassages(res.passages);
      if (res.passages.length > 0 && !selectedId) {
        // Mở bài CHƯA làm trước (theo ngày học), hết bài mới mới mở lại bài cũ
        const pick = pickNextExercise(res.passages, currentDay);
        setSelectedId(pick.item?.id ?? res.passages[0].id);
        setOpenedFresh(pick.isFresh);
      }
    } finally {
      setLoading(false);
    }
  }, [currentDay, selectedId]);

  useEffect(() => {
    loadPassages();
  }, [loadPassages]);

  const passage = useMemo(
    () => passages.find((p) => p.id === selectedId) ?? passages[0] ?? null,
    [passages, selectedId]
  );

  useEffect(() => {
    if (!passage) return;
    const jumbled = passage.content.orderingTask?.jumbledSentences ?? [];
    setOrderedIds(jumbled.map((s) => s.id));
    setRightSubMode(jumbled.length > 0 ? "ordering" : "questions");
  }, [passage?.id]);

  // Khi đổi bài đọc -> reset state sạch sẽ
  const selectPassage = (id: string, nextMode?: "exam" | "reread") => {
    setSelectedId(id);
    setOpenedFresh((passages.find((p) => p.id === id)?.attemptCount ?? 0) === 0);
    if (nextMode) setMode(nextMode);
    setParaIndex(0);
    setQIndex(0);
    setAnswers({});
    setSubmitted(false);
    setSubmitInfo(null);
    setShowTranslation(false);
    setPickedSelection(null);
    setRevealedPhrases(new Set());
    setActivePhrase(null);
    setRereadTyping("");
    setRereadLogged(false);
    setStartedAt(Date.now());
  };

  const questions = passage?.content.questions ?? [];
  const paragraphs = passage?.content.paragraphs ?? [];
  const currentQ = questions[qIndex];
  const currentPara = paragraphs[paraIndex] ?? paragraphs[0];

  // Khi xem giải thích sau khi nộp -> tự động nhảy sang đoạn văn chứa dẫn chứng!
  useEffect(() => {
    if (!submitted || !currentQ) return;
    const matchIdx = paragraphs.findIndex((p) => p.id === currentQ.paragraphId);
    if (matchIdx !== -1) setParaIndex(matchIdx);
  }, [submitted, currentQ, paragraphs]);

  // Đồng bộ ngữ cảnh với Góc Gia Sư Antigravity
  useEffect(() => {
    if (!passage) return;
    if (mode === "exam" && currentQ) {
      onContextChange(
        `Đọc hiểu · ${passage.title} (Câu ${qIndex + 1}/${questions.length})`,
        `Tôi đang làm bài Reading "${passage.title}", Câu ${qIndex + 1}: "${currentQ.prompt}". Giải thích giúp tôi bẫy Paraphrase và cách tìm đáp án nhanh theo đúng dạng đề ${examTrack?.name ?? "đang ôn"}.`
      );
    } else {
      onContextChange(
        `Đọc lại ôn từ · ${passage.title}`,
        `Tôi đang đọc lại bài "${passage.title}" để ôn cụm từ trong ngữ cảnh${
          activePhrase ? ` (đang xem cụm "${activePhrase}")` : ""
        }. Hãy gợi ý thêm cách dùng các cụm này trong Writing/Speaking ${examTrack?.name ?? ""}.`
      );
    }
  }, [activePhrase, currentQ, examTrack?.name, mode, onContextChange, passage, qIndex, questions.length]);

  // Phím tắt 1-4 chọn đáp án và mũi tên chuyển câu khi ở chế độ làm bài
  useEffect(() => {
    if (mode !== "exam" || !currentQ) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (!submitted && ["1", "2", "3", "4"].includes(e.key)) {
        const optIdx = Number(e.key) - 1;
        if (optIdx < currentQ.options.length) {
          e.preventDefault();
          setAnswers((prev) => ({ ...prev, [currentQ.id]: optIdx }));
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setQIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setQIndex((i) => Math.min(questions.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentQ, mode, questions.length, submitted]);

  const handleTextSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? "";
    if (sel.length >= 2 && sel.length <= 60 && currentPara) {
      const sentences = currentPara.textEn.split(/(?<=[.!?])\s+/);
      const foundSentence =
        sentences.find((s) => s.toLowerCase().includes(sel.toLowerCase())) ?? currentPara.textEn;
      setPickedSelection({ text: sel, sentence: foundSentence });
    } else {
      setPickedSelection(null);
    }
  };

  const handleSaveSelectedWord = async () => {
    if (!pickedSelection || !passage) return;
    await api.saveReviewCard({
      itemType: "vocab",
      skill: "reading",
      frontLabel: `Từ trong bài · ${passage.title}`,
      frontPrompt: pickedSelection.text,
      backAnswer: pickedSelection.text,
      backEn: `Context: "${pickedSelection.sentence}"`,
      backVi: `Ngữ cảnh gốc trong bài "${passage.title}": "${pickedSelection.sentence}" (hỏi Antigravity nếu cần giải thích sâu hơn).`,
      sourceExerciseId: passage.id,
    });
    setSaveToast(`Đã lưu "${pickedSelection.text}" kèm ngữ cảnh vào Kho Luyện Lại`);
    setPickedSelection(null);
    await loadPassages();
    onProgressUpdated();
    setTimeout(() => setSaveToast(null), 2600);
  };

  const handleSubmitExam = async () => {
    if (!passage || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.submitReading({
        exerciseId: passage.id,
        answers,
        orderedIds: passage.content.orderingTask ? orderedIds : undefined,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
        autoSaveMistakes: true,
        // Bản dịch chỉ mở được SAU khi nộp → lúc làm bài luôn là điều kiện giống phòng thi
        assisted: false,
      });
      setSubmitted(true);
      setSubmitInfo(res);
      await loadPassages();
      onProgressUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogReread = async () => {
    if (!passage) return;
    await api.logReadingReread(
      passage.id,
      revealedPhrases.size,
      Math.max(0, Math.round((Date.now() - startedAt) / 1000))
    );
    setRereadLogged(true);
    await loadPassages();
    onProgressUpdated();
  };

  if (loading || !passage) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải kho bài Đọc hiểu...
      </div>
    );
  }

  const completedPassages = passages.filter((p) => p.completed);
  const allKeyPhrases = passage.content.keyPhrases ?? [];
  const savedPhraseStrings = passage.savedWords
    .map((w) => w.front.prompt ?? "")
    .filter(Boolean);
  const highlightList = Array.from(
    new Set([...allKeyPhrases.map((k) => k.phrase), ...savedPhraseStrings])
  );

  const activeKeyMeta = allKeyPhrases.find(
    (k) => k.phrase.toLowerCase() === activePhrase?.toLowerCase()
  );

  const handleSelectContextualPhrase = (phrase: string) => {
    setActivePhrase(phrase);
    setRereadTyping("");
    setRevealedPhrases((prev) => {
      const next = new Set(prev);
      next.add(phrase.toLowerCase());
      return next;
    });
  };

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      {/* Thanh trên: Chuyển Chế độ (Làm đề vs Đọc lại ôn từ) + Chọn bài */}
      <div className="card-elevated flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode("exam")}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-[12px] font-semibold transition ${
              mode === "exam"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Làm đề mới
          </button>
          <button
            type="button"
            onClick={() => setMode("reread")}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-[12px] font-semibold transition ${
              mode === "reread"
                ? "bg-[var(--gold)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Đọc lại bài cũ · Ôn ngữ cảnh ({completedPassages.length})
          </button>
        </div>

        {/* Chọn nhanh bài đọc */}
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {passages.map((p, idx) => {
            const active = p.id === passage.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPassage(p.id)}
                className={`cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Bài {idx + 1} · {p.level}
                {(p.attemptCount ?? 0) === 0 && (
                  <span className="ml-1.5 rounded bg-[var(--success-soft)] px-1 text-[10px] font-bold text-[var(--success)]">
                    mới
                  </span>
                )}
                {p.completed && p.latestScore != null && (
                  <span className="font-mono-num ml-1.5 text-[10.5px] text-[var(--success)]">
                    {examTrack
                      ? formatExamScoreFull(p.latestScore, examTrack, "reading")
                      : p.latestScore.toFixed(1)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "exam" && !openedFresh && (
        <div className="shrink-0 rounded-lg bg-[var(--gold-soft)] px-3 py-1.5 text-[11.5px] text-[var(--gold)]">
          {passages.every((p) => (p.attemptCount ?? 0) > 0)
            ? staleContentNoticeVi("bài đọc")
            : "Bài này bạn đã làm trước đây — làm lại chỉ để ôn, không tính vào điểm ước tính. Bài có nhãn \"mới\" là bài chưa làm."}
        </div>
      )}

      {/* CHẾ ĐỘ 1: LÀM ĐỀ SPLIT-PANE RESPONSIVE */}
      {mode === "exam" && (
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 lg:overflow-hidden">
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
            {/* Khung Trái (6/12): Đoạn văn */}
            <div className="card-elevated flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 lg:col-span-6">
              <div className="flex shrink-0 flex-col gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                <div className="min-w-0">
                  <h2 className="text-[14.5px] font-bold leading-snug text-[var(--ink-primary)]">
                    {passage.title}
                  </h2>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {passage.part} · Bấm từ để tra nghĩa hoặc bôi đen cụm lạ để lưu vào Kho Luyện Lại
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {paragraphs.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setParaIndex(idx)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                        idx === paraIndex
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                onMouseUp={handleTextSelection}
                className="thin-scroll my-3 min-h-0 flex-1 overflow-y-auto pr-1"
              >
                <p className="text-[14.5px] leading-[1.85] text-[var(--ink-primary)]">
                  {submitted && currentQ ? (
                    renderEvidenceParagraph(currentPara.textEn, currentQ.evidence)
                  ) : (
                    <ClickableEnglishText
                      text={currentPara.textEn}
                      sourceExerciseId={passage.id}
                      sourceTitle={passage.title}
                      skill="reading"
                    />
                  )}
                </p>

                {/* CHỈ HIỆN DỊCH ĐOẠN VĂN SAU KHI ĐÃ NỘP BÀI (Ẩn hoàn toàn lúc đang làm!) */}
                {submitted && showTranslation && (
                  <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                    <div className="mb-1 text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                      Bản dịch đối chiếu ({currentPara.label})
                    </div>
                    {currentPara.textVi}
                  </div>
                )}
              </div>

              {/* Thanh dưới khung trái: Lưu từ bôi đen & Nút dịch (chỉ hiện sau khi nộp!) */}
              <div className="flex min-h-[30px] items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 text-[11.5px]">
                {pickedSelection ? (
                  <button
                    type="button"
                    onClick={handleSaveSelectedWord}
                    className="cursor-pointer rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:opacity-90"
                  >
                    + Lưu "{pickedSelection.text}" vào Kho Luyện Lại
                  </button>
                ) : (
                  <span className="truncate text-[var(--ink-muted)]">
                    {saveToast ??
                      (submitted
                        ? "Đã highlight câu dẫn chứng màu xanh ngay trong đoạn văn."
                        : "Đang ẩn bản dịch để bạn tự đọc hiểu giống phòng thi.")}
                  </span>
                )}

                {submitted && (
                  <button
                    type="button"
                    onClick={() => setShowTranslation((v) => !v)}
                    className="shrink-0 cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--border-hairline)]"
                  >
                    {showTranslation ? "Ẩn dịch đoạn văn" : "Dịch đoạn văn (VI)"}
                  </button>
                )}
              </div>
            </div>

            {/* Khung Phải (6/12): Câu hỏi tập trung + Aptis Part 2 Sentence Ordering */}
            <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-6">
              {passage.content.orderingTask && (
                <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRightSubMode("ordering")}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                        rightSubMode === "ordering"
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      Part 2 · Sắp xếp câu ({orderedIds.length} câu)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightSubMode("questions")}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                        rightSubMode === "questions"
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      Part 3 · Ghép quan điểm ({questions.length} câu)
                    </button>
                  </div>

                  {submitInfo && (
                    <span className="font-mono-num rounded bg-[var(--success-soft)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--success)]">
                      {submitInfo.scoreFormatted ?? submitInfo.scoreVstep}
                    </span>
                  )}
                </div>
              )}

              {rightSubMode === "ordering" && passage.content.orderingTask ? (
                <>
                  <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1">
                    <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-2.5 text-[12.5px] font-semibold text-[var(--ink-primary)]">
                      {passage.content.orderingTask.firstSentenceFixed}
                    </div>

                    {orderedIds.map((sid, idx) => {
                      const sent = passage.content.orderingTask?.jumbledSentences.find(
                        (s) => s.id === sid
                      );
                      if (!sent) return null;
                      const expectedIdx =
                        passage.content.orderingTask?.correctOrder.indexOf(sid) ?? -1;
                      const isRightPos = submitted && expectedIdx === idx;
                      const isWrongPos = submitted && expectedIdx !== idx;

                      const move = (dir: -1 | 1) => {
                        const target = idx + dir;
                        if (target < 0 || target >= orderedIds.length) return;
                        setOrderedIds((prev) => {
                          const copy = [...prev];
                          const [item] = copy.splice(idx, 1);
                          copy.splice(target, 0, item);
                          return copy;
                        });
                      };

                      return (
                        <div
                          key={sid}
                          className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-[12.5px] transition ${
                            isRightPos
                              ? "border-emerald-500/50 bg-[var(--success-soft)]/50"
                              : isWrongPos
                                ? "border-red-500/50 bg-[var(--danger-soft)]/50"
                                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                          }`}
                        >
                          <div className="flex-1 leading-relaxed text-[var(--ink-primary)]">
                            <span className="font-mono-num mr-1.5 font-bold text-[var(--accent)]">
                              {idx + 2}.
                            </span>
                            {sent.textEn}
                            {submitted && (
                              <div className="mt-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                                {isRightPos
                                  ? `✓ Đúng vị trí #${idx + 2}`
                                  : `✗ Vị trí chuẩn là #${expectedIdx + 2} · ${sent.textVi}`}
                              </div>
                            )}
                          </div>

                          {!submitted && (
                            <div className="flex shrink-0 flex-col gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => move(-1)}
                                className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-bold hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                                title="Đẩy câu này lên trên"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedIds.length - 1}
                                onClick={() => move(1)}
                                className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-bold hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                                title="Đẩy câu này xuống dưới"
                              >
                                ↓
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {submitted && (
                      <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                        <DualLangText
                          en={passage.content.orderingTask.explainEn}
                          vi={passage.content.orderingTask.explainVi}
                          defaultLang={explainDefaultLang}
                          compact
                        />
                        <QuestionDocLinkBar
                          compact
                          input={{
                            code: "G04",
                            topicId: "G04-articles-chain",
                            prompt: passage.content.orderingTask.firstSentenceFixed,
                            explainEn: passage.content.orderingTask.explainEn,
                            explainVi: passage.content.orderingTask.explainVi,
                            skill: "reading",
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5">
                    <span className="text-[11.5px] text-[var(--ink-muted)]">
                      Dùng nút ↑ / ↓ để xếp mạch liên kết từ nối & đại từ chỉ định
                    </span>
                    <button
                      type="button"
                      onClick={() => setRightSubMode("questions")}
                      className="cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white"
                    >
                      Sang Part 3 ({questions.length} câu) →
                    </button>
                  </div>
                </>
              ) : (
                currentQ && (
                  <>
                    <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                      <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                        Câu {qIndex + 1} / {questions.length}
                      </span>
                      {submitInfo ? (
                        <span
                          className="font-mono-num rounded bg-[var(--success-soft)] px-2.5 py-0.5 text-[12px] font-bold text-[var(--success)]"
                          title={
                            submitInfo.countedInEstimate
                              ? "Lần làm đầu → đã tính vào điểm Reading ước tính"
                              : "Bài đã làm trước đây → chỉ để ôn, không tính vào điểm ước tính"
                          }
                        >
                          Đúng {submitInfo.correctCount}/{submitInfo.totalCount} ·{" "}
                          {submitInfo.scoreFormatted ?? submitInfo.scoreVstep.toFixed(1)}
                          {submitInfo.countedInEstimate ? " · tính điểm" : " · ôn lại"}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          Phím 1–4 chọn · ←/→ chuyển câu
                        </span>
                      )}
                    </div>

                  <div className="thin-scroll my-3 flex-1 space-y-3 overflow-y-auto pr-1">
                    <h3 className="text-[14.5px] font-semibold leading-snug text-[var(--ink-primary)]">
                      {currentQ.prompt}
                    </h3>

                    <div className="space-y-2">
                      {currentQ.options.map((opt, oIdx) => {
                        const chosen = answers[currentQ.id] === oIdx;
                        const isCorrect = oIdx === currentQ.correctIndex;
                        let style =
                          "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]";
                        if (submitted && isCorrect) {
                          style =
                            "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-semibold";
                        } else if (submitted && chosen && !isCorrect) {
                          style = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                        } else if (chosen) {
                          style =
                            "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold";
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [currentQ.id]: oIdx }))
                            }
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-[13px] transition ${style}`}
                          >
                            <span>
                              <strong className="font-mono-num mr-2">
                                {String.fromCharCode(65 + oIdx)}.
                              </strong>
                              {opt}
                            </span>
                            <kbd className="font-mono-num shrink-0 rounded border border-current/25 px-1.5 py-0.5 text-[10.5px] opacity-60">
                              {oIdx + 1}
                            </kbd>
                          </button>
                        );
                      })}
                    </div>

                    {/* Giải thích + Bẫy Paraphrase sau khi nộp */}
                    {submitted && (
                      <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                        {currentQ.paraphrase && (
                          <div className="rounded bg-[var(--accent-soft)] px-2.5 py-1.5 text-[12px]">
                            <span className="font-semibold text-[var(--accent)]">
                              Bẫy Paraphrase:{" "}
                            </span>
                            <span className="text-[var(--ink-primary)]">
                              "{currentQ.paraphrase.inText}" ↔ "{currentQ.paraphrase.inAnswer}"
                            </span>
                          </div>
                        )}
                        <DualLangText
                          en={currentQ.explainEn}
                          vi={currentQ.explainVi}
                          defaultLang={explainDefaultLang}
                        />
                        <QuestionDocLinkBar
                          compact
                          input={{
                            prompt: currentQ.prompt,
                            options: currentQ.options,
                            answer: currentQ.options[currentQ.correctIndex],
                            explainEn: currentQ.explainEn,
                            explainVi: currentQ.explainVi,
                            skill: "reading",
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Điều hướng câu + Nộp bài */}
                  <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5">
                    <button
                      type="button"
                      disabled={qIndex === 0}
                      onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                      className="cursor-pointer rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                    >
                      ← Câu trước
                    </button>

                    <div className="flex items-center gap-1.5">
                      {questions.map((q, idx) => {
                        const isCurrent = idx === qIndex;
                        const answered = answers[q.id] !== undefined;
                        const right = submitted && answers[q.id] === q.correctIndex;
                        const wrong = submitted && answers[q.id] !== q.correctIndex;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setQIndex(idx)}
                            className={`h-2.5 w-2.5 cursor-pointer rounded-full transition ${
                              right
                                ? "bg-[var(--success)]"
                                : wrong
                                  ? "bg-[var(--danger)]"
                                  : isCurrent
                                    ? "bg-[var(--accent)] scale-125"
                                    : answered
                                      ? "bg-[var(--ink-secondary)]"
                                      : "bg-[var(--border-strong)]"
                            }`}
                            title={`Câu ${idx + 1}`}
                          />
                        );
                      })}
                    </div>

                    {!submitted ? (
                      qIndex < questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setQIndex((i) => Math.min(questions.length - 1, i + 1))}
                          className="cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white hover:opacity-90"
                        >
                          Câu sau →
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={answeredCount < questions.length || submitting}
                          onClick={handleSubmitExam}
                          className="cursor-pointer rounded-md bg-[var(--success)] px-3.5 py-1 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
                        >
                          {submitting ? "Đang chấm..." : "Nộp bài"}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMode("reread")}
                        className="cursor-pointer rounded-md bg-[var(--gold)] px-3 py-1 text-[12px] font-semibold text-white hover:opacity-90"
                      >
                        Đọc lại ôn cụm từ →
                      </button>
                    )}
                  </div>
                </>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ 2: ĐỌC LẠI BÀI CŨ ĐỂ ÔN TỪ VỰNG TRONG NGỮ CẢNH THẬT */}
      {mode === "reread" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
          {/* Trái (7/12): Toàn bộ đoạn văn bài cũ với cụm từ B2 được highlight hoặc Che từ (Cloze) */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div>
                <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)]">
                  Đọc lại theo ngữ cảnh: {passage.title}
                </h2>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Đã đọc ôn{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {passage.rereadCount} lần
                  </strong>{" "}
                  · Bấm vào cụm tô sáng để nhớ nghĩa & luyện gõ lại mặt chữ.
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setClozeMode((v) => !v);
                  setRevealedPhrases(new Set());
                }}
                className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition ${
                  clozeMode
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {clozeMode ? "Đang bật: Che cụm từ tự nhớ" : "Bật chế độ Che cụm từ"}
              </button>
            </div>

            <div className="thin-scroll my-3 flex-1 space-y-4 overflow-y-auto pr-1">
              {paragraphs.map((p) => (
                <div key={p.id} className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    {p.label}
                  </div>
                  <p className="text-[14.5px] leading-[1.9] text-[var(--ink-primary)]">
                    {renderContextualParagraph(
                      p.textEn,
                      highlightList,
                      clozeMode,
                      revealedPhrases,
                      activePhrase,
                      handleSelectContextualPhrase,
                      { exerciseId: passage.id, title: passage.title }
                    )}
                  </p>
                  {showTranslation && (
                    <p className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-[12.5px] text-[var(--ink-secondary)]">
                      {p.textVi}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[12px]">
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {showTranslation ? "Ẩn bản dịch VI" : "Hiện bản dịch đối chiếu"}
              </button>

              <button
                type="button"
                disabled={rereadLogged}
                onClick={handleLogReread}
                className="cursor-pointer rounded-md bg-[var(--success)] px-3.5 py-1 text-[12px] font-semibold text-white transition hover:opacity-90 disabled:opacity-45"
              >
                {rereadLogged ? "Đã ghi nhận ôn đọc (+5p)" : "Hoàn thành đọc ôn (+5p)"}
              </button>
            </div>
          </div>

          {/* Phải (5/12): Danh sách Cụm từ B2 trong bài + Chép nhanh 1 lần */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
              <span className="text-[13px] font-bold text-[var(--ink-primary)]">
                Cụm từ cần nhớ trong bài ({highlightList.length})
              </span>
              {activePhrase && (
                <button
                  type="button"
                  onClick={() => speakText(activePhrase)}
                  className="flex cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <IconVolume />
                  <span>Nghe</span>
                </button>
              )}
            </div>

            {/* Chi tiết cụm đang bấm chọn + gõ lại mặt chữ */}
            <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              {activePhrase ? (
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-bold text-[var(--accent)]">
                      {activePhrase}
                    </span>
                    {activeKeyMeta && (
                      <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
                        {activeKeyMeta.meaningVi}
                      </span>
                    )}
                  </div>
                  {activeKeyMeta ? (
                    <DualLangText
                      en={activeKeyMeta.noteEn}
                      vi={activeKeyMeta.noteVi}
                      defaultLang={explainDefaultLang}
                      compact
                    />
                  ) : (
                    <p className="text-[12px] text-[var(--ink-muted)]">
                      Cụm bạn tự bôi đen lưu lại từ bài đọc này.
                    </p>
                  )}

                  {/* Ô chép nhanh 1 lần ngay tại ngữ cảnh */}
                  <div className="pt-1">
                    <input
                      type="text"
                      value={rereadTyping}
                      onChange={(e) => setRereadTyping(e.target.value)}
                      placeholder={`Gõ lại "${activePhrase}" để nhớ mặt chữ...`}
                      spellCheck={false}
                      className={`w-full rounded-md border px-2.5 py-1.5 text-[12.5px] outline-none ${
                        rereadTyping.trim().toLowerCase() === activePhrase.toLowerCase()
                          ? "border-emerald-500 bg-[var(--success-soft)] font-semibold text-[var(--success)]"
                          : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                      }`}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[12.5px] text-[var(--ink-muted)]">
                  Bấm vào một cụm từ tô sáng bên đoạn văn hoặc trong danh sách bên dưới để xem giải thích & chép nhanh.
                </p>
              )}
            </div>

            {/* Danh sách cụm từ trong bài */}
            <div className="thin-scroll mt-3 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {allKeyPhrases.map((k) => {
                const isSel = activePhrase?.toLowerCase() === k.phrase.toLowerCase();
                return (
                  <button
                    key={k.phrase}
                    type="button"
                    onClick={() => handleSelectContextualPhrase(k.phrase)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                      isSel
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                      {clozeMode && !revealedPhrases.has(k.phrase.toLowerCase())
                        ? `${k.phrase[0]}_____`
                        : k.phrase}
                    </span>
                    <span className="truncate text-[11.5px] text-[var(--ink-secondary)]">
                      {k.meaningVi}
                    </span>
                  </button>
                );
              })}

              {passage.savedWords.length > 0 && (
                <div className="pt-2">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-[var(--ink-muted)]">
                    Từ bạn tự đánh dấu thêm ({passage.savedWords.length})
                  </div>
                  {passage.savedWords.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() =>
                        sw.front.prompt && handleSelectContextualPhrase(sw.front.prompt)
                      }
                      className="mb-1 flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-left text-[12px] hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="font-semibold text-[var(--accent)]">
                        {sw.front.prompt}
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)]">Đã lưu FSRS</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
