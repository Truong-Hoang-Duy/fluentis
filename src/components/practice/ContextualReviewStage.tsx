import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  type ContextualQuestionItem,
  type ContextualReviewPack,
  type ContextualVocabItem,
} from "../../lib/api";
import { playNeuralSpeech } from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconCheck, IconPlay, IconRefresh, IconTranslate, IconVolume } from "../common/Icons";
import { ClickableEnglishText, type WordLookupMeta } from "../common/WordLookup";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";
import type { PracticeSkillTab } from "../layout/GuidedSessionBar";
import { Badge, Button } from "../ui/Primitives";

interface ContextualReviewStageProps {
  preferredExerciseId?: string | null;
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
  onStartDailyPractice?: (skill?: PracticeSkillTab) => void;
  onSessionCompleted?: () => void;
}

type ReviewPhase = "read" | "vocab" | "quiz" | "done";

interface QuizItem {
  id: string;
  kind: "vocab_cloze" | "past_question";
  badgeVi: string;
  prompt: string;
  subHintVi?: string;
  /** Dịch tiếng Việt của câu hỏi để bấm xem khi chưa hiểu câu tiếng Anh */
  translationVi?: string;
  options: string[];
  correctIndex: number;
  explainEn: string;
  explainVi: string;
  vocabTermId?: string;
  docCode?: string | null;
  skill?: string;
}

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function blankTermInSentence(sentence: string, surface: string, term: string): string {
  const candidates = [surface, term].filter(Boolean);
  for (const cand of candidates) {
    const rx = new RegExp(`\\b${escapeRx(cand)}\\b`, "i");
    if (rx.test(sentence)) {
      return sentence.replace(rx, "_______");
    }
  }
  const firstWord = term.split(/\s+/)[0];
  if (firstWord && firstWord.length >= 4) {
    const stem = firstWord.slice(0, -1);
    const rx = new RegExp(`\\b${escapeRx(stem)}\\w*\\b`, "i");
    if (rx.test(sentence)) {
      return sentence.replace(rx, "_______");
    }
  }
  return `${sentence}  (→ _______)`;
}

function highlightPassageTerms(
  text: string,
  vocabList: ContextualVocabItem[],
  focusedTerm: string | null,
  onClickTerm: (v: ContextualVocabItem) => void,
  lookupMeta?: WordLookupMeta
) {
  if (vocabList.length === 0) {
    return (
      <ClickableEnglishText
        text={text}
        sourceExerciseId={lookupMeta?.sourceExerciseId}
        sourceTitle={lookupMeta?.sourceTitle}
        skill={lookupMeta?.skill}
        onSavedWord={lookupMeta?.onSavedWord}
      />
    );
  }

  const entries = vocabList
    .flatMap((v) => [
      { key: v.matchedSurface || v.term, item: v },
      { key: v.term, item: v },
    ])
    .filter((e) => e.key.trim().length >= 2)
    .sort((a, b) => b.key.length - a.key.length);

  const uniquePatterns: Array<{ key: string; item: ContextualVocabItem }> = [];
  const seen = new Set<string>();
  for (const e of entries) {
    const low = e.key.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    uniquePatterns.push(e);
  }
  if (uniquePatterns.length === 0) {
    return (
      <ClickableEnglishText
        text={text}
        sourceExerciseId={lookupMeta?.sourceExerciseId}
        sourceTitle={lookupMeta?.sourceTitle}
        skill={lookupMeta?.skill}
        onSavedWord={lookupMeta?.onSavedWord}
      />
    );
  }

  const regex = new RegExp(
    `\\b(${uniquePatterns.map((u) => escapeRx(u.key)).join("|")})\\b`,
    "gi"
  );
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const hit = uniquePatterns.find((u) => u.key.toLowerCase() === part.toLowerCase());
    if (!hit) {
      return (
        <ClickableEnglishText
          key={idx}
          text={part}
          sentenceEn={
            text
              .split(/\n+/)
              .find((l) => l.includes(part.trim()))
              ?.replace(/^\d+\.\s*/, "")
              .trim() || undefined
          }
          sourceExerciseId={lookupMeta?.sourceExerciseId}
          sourceTitle={lookupMeta?.sourceTitle}
          skill={lookupMeta?.skill}
          onSavedWord={lookupMeta?.onSavedWord}
        />
      );
    }
    const isFocused = focusedTerm?.toLowerCase() === hit.item.term.toLowerCase();

    return (
      <button
        key={idx}
        type="button"
        onClick={(e) => {
          const sel = window.getSelection()?.toString().trim() ?? "";
          if (sel.length >= 2) return;
          e.stopPropagation();
          onClickTerm(hit.item);
        }}
        className={`mx-0.5 inline cursor-pointer rounded px-1 py-0.5 font-semibold transition ${
          isFocused
            ? "bg-[var(--accent)] text-white"
            : hit.item.fromUserSelection
              ? "bg-emerald-500/20 text-[var(--ink-primary)] underline decoration-emerald-500 decoration-2 underline-offset-2"
              : "bg-[var(--gold-soft)] text-[var(--ink-primary)] underline decoration-amber-500/75 decoration-2 underline-offset-2 hover:brightness-95"
        }`}
        title={`${hit.item.term}: ${hit.item.meaningVi}`}
      >
        {part}
      </button>
    );
  });
}

function formatPosVi(pos: string): string {
  const key = pos.trim().toLowerCase();
  if (key === "noun") return "danh từ";
  if (key === "verb") return "động từ";
  if (key === "adjective" || key === "adj") return "tính từ";
  if (key === "adverb" || key === "adv") return "trạng từ";
  if (key === "noun / verb") return "danh từ / động từ";
  if (key === "verb / noun") return "động từ / danh từ";
  if (key === "noun / adjective") return "danh từ / tính từ";
  if (key === "phrasal verb" || key === "verb phrase") return "cụm động từ";
  if (key === "noun phrase") return "cụm danh từ";
  if (key === "phrase" || key.includes("collocation")) return "cụm từ";
  if (key === "word") return "từ vựng";
  return pos;
}

function maskEnglishAnswer(text: string, answer: string): string {
  const clean = answer.trim();
  if (!text || !clean || clean.length < 2) return text;
  const rx = new RegExp(`\\b${escapeRx(clean)}\\b`, "gi");
  return text.replace(rx, "_______");
}

const SKILL_BADGE_VI: Record<string, string> = {
  reading: "Đề Đọc hiểu",
  listening: "Đề Nghe hiểu",
  grammar: "Bộ Ngữ pháp",
  vocab: "Bộ Từ vựng",
};

export function ContextualReviewStage({
  preferredExerciseId,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
  onStartDailyPractice,
  onSessionCompleted,
}: ContextualReviewStageProps) {
  const [loading, setLoading] = useState(true);
  const [packs, setPacks] = useState<ContextualReviewPack[]>([]);
  const [dictHints, setDictHints] = useState<
    Array<{ id: string; term: string; pos: string; phonetic?: string; meaningVi: string }>
  >([]);
  const [selectedExId, setSelectedExId] = useState<string>("");

  const [phase, setPhase] = useState<ReviewPhase>("read");
  const [rightTab, setRightTab] = useState<"vocab" | "questions">("vocab");
  const [revealedBlockIds, setRevealedBlockIds] = useState<Set<string>>(() => new Set());
  const [showAllVocabVi, setShowAllVocabVi] = useState(false);
  const [revealedVocabViIds, setRevealedVocabViIds] = useState<Set<string>>(() => new Set());
  const [focusedTerm, setFocusedTerm] = useState<string | null>(null);
  const [scrollRequest, setScrollRequest] = useState<{ id: string; seq: number } | null>(null);
  const vocabListRef = useRef<HTMLDivElement | null>(null);
  const vocabCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Ghi thêm từ mới khi người học bôi đen đoạn văn
  const [selectionDraft, setSelectionDraft] = useState<{
    term: string;
    sentenceEn: string;
    meaningVi: string;
    pos: string;
    phonetic?: string;
  } | null>(null);
  const [savingSelection, setSavingSelection] = useState(false);
  const [customAddedByPack, setCustomAddedByPack] = useState<
    Record<string, ContextualVocabItem[]>
  >({});
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());

  // State Pha 2: Ghi & Gõ từ trong câu gốc
  const [vIdx, setVIdx] = useState(0);
  const [vTyped, setVTyped] = useState("");
  const [vHintShown, setVHintShown] = useState(false);
  const [vShowVi, setVShowVi] = useState(false);
  const [vRevealed, setVRevealed] = useState(false);
  const [vMatched, setVMatched] = useState(false);
  const [neededRevealIds, setNeededRevealIds] = useState<Set<string>>(() => new Set());
  const vocabInputRef = useRef<HTMLInputElement | null>(null);

  // State Pha 3: Kiểm tra nhanh (Mini-Check)
  const [qIdx, setQIdx] = useState(0);
  const [qShowVi, setQShowVi] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [completing, setCompleting] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getContextualReview();
      setPacks(res.packs);
      setDictHints(res.dictionaryHints);
      if (res.packs.length > 0) {
        setSelectedExId((prev) => {
          if (prev && res.packs.some((p) => p.exerciseId === prev)) return prev;
          if (
            preferredExerciseId &&
            res.packs.some((p) => p.exerciseId === preferredExerciseId)
          ) {
            return preferredExerciseId;
          }
          return res.packs[0].exerciseId;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [preferredExerciseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const pack = useMemo(
    () => packs.find((p) => p.exerciseId === selectedExId) ?? packs[0] ?? null,
    [packs, selectedExId]
  );

  const mergedVocab = useMemo<ContextualVocabItem[]>(() => {
    if (!pack) return [];
    const custom = customAddedByPack[pack.exerciseId] ?? [];
    const seen = new Set<string>();
    const out: ContextualVocabItem[] = [];
    for (const item of [...custom, ...pack.vocabItems]) {
      const k = item.term.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(item);
    }
    return out;
  }, [customAddedByPack, pack]);

  const studyWords = useMemo(
    () => mergedVocab.filter((v) => !excludedIds.has(v.id)),
    [excludedIds, mergedVocab]
  );

  const resetSessionForPack = (nextExId: string) => {
    setSelectedExId(nextExId);
    setPhase("read");
    setRightTab("vocab");
    setRevealedBlockIds(new Set());
    setShowAllVocabVi(false);
    setRevealedVocabViIds(new Set());
    setFocusedTerm(null);
    setScrollRequest(null);
    setSelectionDraft(null);
    setExcludedIds(new Set());
    setVIdx(0);
    setVTyped("");
    setVHintShown(false);
    setVShowVi(false);
    setVRevealed(false);
    setVMatched(false);
    setNeededRevealIds(new Set());
    setQIdx(0);
    setQShowVi(false);
    setQuizAnswers({});
    setStartedAt(Date.now());
  };

  const toggleVocabCardVi = (id: string) => {
    setRevealedVocabViIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleBlockVi = (blockId: string) => {
    setRevealedBlockIds((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  };

  useEffect(() => {
    if (!pack) return;
    onContextChange(
      `Ôn bài cũ & Từ vựng ngữ cảnh · ${pack.title}`,
      `Tôi đang ôn lại bài đã học "${pack.title}" (Pha: ${phase}). Hãy giúp tôi đặt câu áp dụng các từ vựng B2 trong bài này vào Writing/Speaking.`
    );
  }, [onContextChange, pack, phase]);

  useEffect(() => {
    if (phase === "vocab") {
      window.setTimeout(() => vocabInputRef.current?.focus(), 50);
    }
  }, [phase, vIdx, vRevealed]);

  useEffect(() => {
    if (!scrollRequest || phase !== "read" || rightTab !== "vocab") return;
    let innerRaf = 0;
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        const container = vocabListRef.current;
        const card = vocabCardRefs.current[scrollRequest.id];
        if (!container || !card) return;
        const containerRect = container.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        const offsetInContainer = cardRect.top - containerRect.top + container.scrollTop;
        const targetTop =
          offsetInContainer - (container.clientHeight - cardRect.height) / 2;
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth",
        });
      });
    });
    return () => {
      window.cancelAnimationFrame(outerRaf);
      if (innerRaf) window.cancelAnimationFrame(innerRaf);
    };
  }, [scrollRequest, phase, rightTab]);

  // Sinh bộ Mini-Quiz 5–8 câu cho Pha 3 từ chính các từ vừa ghi + câu từng sai của đề cũ
  const quizItems = useMemo<QuizItem[]>(() => {
    if (!pack) return [];
    const items: QuizItem[] = [];

    const distractorPool = [
      ...studyWords.map((w) => w.term),
      ...dictHints.slice(0, 40).map((d) => d.term),
    ];

    studyWords.slice(0, 6).forEach((w, idx) => {
      const others: string[] = [];
      for (const cand of distractorPool) {
        if (
          cand.toLowerCase() !== w.term.toLowerCase() &&
          !others.some((o) => o.toLowerCase() === cand.toLowerCase())
        ) {
          others.push(cand);
        }
        if (others.length >= 24) break;
      }
      // Chọn 3 phương án nhiễu ổn định theo vị trí
      const step = Math.max(1, Math.floor(others.length / 4));
      const pickedDistractors = [
        others[(idx * 3) % Math.max(1, others.length)],
        others[(idx * 3 + step) % Math.max(1, others.length)],
        others[(idx * 3 + step * 2) % Math.max(1, others.length)],
      ].filter(Boolean);
      const uniqueDistractors = Array.from(new Set(pickedDistractors)).slice(0, 3);
      const rawOptions = [...uniqueDistractors, w.term];
      const correctSlot = idx % rawOptions.length;
      const ordered = [...uniqueDistractors];
      ordered.splice(correctSlot, 0, w.term);

      items.push({
        id: `qz-v-${w.id}`,
        kind: "vocab_cloze",
        badgeVi: "Điền từ vào câu đã học",
        prompt: blankTermInSentence(w.contextSentenceEn, w.matchedSurface, w.term),
        subHintVi: `Nghĩa cần điền: "${w.meaningVi}" (${formatPosVi(w.pos)})`,
        translationVi: w.contextSentenceVi || w.noteVi || undefined,
        options: ordered,
        correctIndex: ordered.findIndex((o) => o.toLowerCase() === w.term.toLowerCase()),
        explainEn: `Original sentence: "${w.contextSentenceEn}"`,
        explainVi: `Câu gốc trong bài: "${w.contextSentenceEn}" — "${w.term}" = ${w.meaningVi}.`,
        vocabTermId: w.id,
        skill: "vocab",
      });
    });

    // Trộn thêm các câu hỏi người học từng làm sai (hoặc 1–2 câu trọng tâm nếu lần trước đúng hết)
    const missedQs = pack.questions.filter((q) => q.wasWrong);
    const reviewQs: ContextualQuestionItem[] =
      missedQs.length > 0 ? missedQs.slice(0, 3) : pack.questions.slice(0, 2);

    for (const rq of reviewQs) {
      items.push({
        id: `qz-q-${rq.id}`,
        kind: "past_question",
        badgeVi: rq.wasWrong ? "Làm lại câu từng sai" : "Câu trọng tâm trong đề",
        prompt: rq.prompt,
        options: rq.options,
        correctIndex: rq.correctIndex,
        explainEn: rq.explainEn,
        explainVi: rq.explainVi,
        docCode: rq.code,
        skill: pack.skill,
      });
    }

    return items;
  }, [dictHints, pack, studyWords]);

  const handlePassageMouseUp = (blockTextEn: string) => {
    const sel = window.getSelection()?.toString().trim().replace(/^[,.;:!?()"']+|[,.;:!?()"']+$/g, "") ?? "";
    if (sel.length < 2 || sel.length > 55) return;

    const sentences = blockTextEn.split(/(?<=[.!?])\s+|\n+/);
    const sentenceEn =
      sentences.find((s) => s.toLowerCase().includes(sel.toLowerCase())) ?? blockTextEn;
    const dictHit = dictHints.find((d) => d.term.toLowerCase() === sel.toLowerCase());

    setSelectionDraft({
      term: sel,
      sentenceEn,
      meaningVi: dictHit?.meaningVi ?? "",
      pos: dictHit?.pos ?? (sel.includes(" ") ? "phrase" : "word"),
      phonetic: dictHit?.phonetic,
    });

    if (!dictHit?.meaningVi) {
      void api
        .lookupWord(sel)
        .then((res) => {
          setSelectionDraft((prev) => {
            if (!prev || prev.term !== sel || prev.meaningVi.trim()) return prev;
            return {
              ...prev,
              meaningVi: res.meaningVi,
              pos: res.posVi || prev.pos,
              phonetic: res.phonetic || prev.phonetic,
            };
          });
        })
        .catch(() => {});
    }
  };

  const handleAddSelectedWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectionDraft || !pack || savingSelection) return;
    const cleanMeaning =
      selectionDraft.meaningVi.trim() || `Từ ghi từ bài "${pack.title}"`;
    setSavingSelection(true);
    try {
      const res = await api.saveReviewCard({
        itemType: selectionDraft.term.includes(" ") ? "upgrade" : "vocab",
        skill: pack.skill,
        frontLabel: `Từ trong bài · ${pack.title}`,
        frontPrompt: selectionDraft.term,
        meaningVi: cleanMeaning,
        backAnswer: cleanMeaning,
        backEn: `Context: "${selectionDraft.sentenceEn}"`,
        backVi: `${cleanMeaning} · Ngữ cảnh: "${selectionDraft.sentenceEn}"`,
        sourceExerciseId: pack.exerciseId,
      });

      const newItem: ContextualVocabItem = {
        id: res.id,
        term: selectionDraft.term,
        matchedSurface: selectionDraft.term,
        pos: selectionDraft.pos,
        phonetic: selectionDraft.phonetic,
        meaningVi: cleanMeaning,
        contextSentenceEn: selectionDraft.sentenceEn,
        contextSentenceVi: "",
        noteEn: `Saved from "${pack.title}"`,
        noteVi: `Bạn vừa trích trực tiếp từ đoạn văn bài "${pack.title}".`,
        fromUserSelection: true,
      };

      setCustomAddedByPack((prev) => ({
        ...prev,
        [pack.exerciseId]: [newItem, ...(prev[pack.exerciseId] ?? [])],
      }));
      setFocusedTerm(newItem.term);
      setSelectionDraft(null);
      setRightTab("vocab");
      onProgressUpdated();
    } finally {
      setSavingSelection(false);
    }
  };

  const currentWord = studyWords[vIdx] ?? null;

  const resetWordStep = (nextIndex: number) => {
    setVIdx(nextIndex);
    setVTyped("");
    setVHintShown(false);
    setVShowVi(false);
    setVRevealed(false);
    setVMatched(false);
  };

  const handleCheckWordTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord) return;
    if (vMatched) {
      if (vIdx < studyWords.length - 1) {
        resetWordStep(vIdx + 1);
      } else {
        setPhase("quiz");
        setQIdx(0);
      }
      return;
    }

    const typedClean = vTyped.trim().toLowerCase().replace(/\s+/g, " ");
    const targetTerm = currentWord.term.trim().toLowerCase().replace(/\s+/g, " ");
    const targetSurface = (currentWord.matchedSurface || currentWord.term)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    if (typedClean === targetTerm || typedClean === targetSurface) {
      setVMatched(true);
      void playNeuralSpeech(currentWord.term, { accent: "UK", gender: "female" });
    }
  };

  const handleRevealWord = () => {
    if (!currentWord) return;
    setVRevealed(true);
    setNeededRevealIds((prev) => {
      const next = new Set(prev);
      next.add(currentWord.id);
      return next;
    });
    void playNeuralSpeech(currentWord.term, { accent: "UK", gender: "female" });
  };

  const handleCompleteAll = async (finalQuizAnswers: Record<string, number>) => {
    if (!pack || completing) return;
    setCompleting(true);
    try {
      const quizCorrect = quizItems.filter(
        (q) => finalQuizAnswers[q.id] === q.correctIndex
      ).length;

      const practicedTerms = studyWords.map((w) => {
        const qForWord = quizItems.find((q) => q.vocabTermId === w.id);
        const quizRight = qForWord
          ? finalQuizAnswers[qForWord.id] === qForWord.correctIndex
          : true;
        const neededHelp = neededRevealIds.has(w.id);
        const rating: 1 | 2 | 3 | 4 = !quizRight ? 1 : neededHelp ? 2 : 3;
        return {
          id: w.id,
          term: w.term,
          meaningVi: w.meaningVi,
          contextSentenceEn: w.contextSentenceEn,
          rating,
        };
      });

      await api.completeContextualReview({
        exerciseId: pack.exerciseId,
        practicedTerms,
        quizCorrect,
        quizTotal: quizItems.length,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      });

      setPhase("done");
      await loadData();
      onProgressUpdated();
      onSessionCompleted?.();
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center py-12 text-[13px] text-[var(--ink-muted)]">
        Đang mở bài cũ & trích xuất từ vựng theo ngữ cảnh...
      </div>
    );
  }

  if (!pack) {
    return (
      <div className="card-elevated mx-auto flex h-full max-w-2xl flex-col items-center justify-center gap-3.5 rounded-2xl p-6 text-center">
        <Badge tone="accent">Chu trình Luyện đề → Ôn ngữ cảnh</Badge>
        <h2 className="text-[19px] font-bold text-[var(--ink-primary)]">
          Chưa có đề đã làm để mở ôn lại
        </h2>
        <p className="max-w-lg text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
          Thay vì học nhồi từ vựng rời rạc đầu ngày, bạn hãy <strong>làm 1 đề thực chiến hôm nay trước</strong>. Ngay sau khi nộp đề (chiều nay hoặc sáng ngày mai), đoạn văn và các từ B1–B2 trong đề sẽ xuất hiện tại đây để bạn <strong>đọc lại → ghi từ từ đoạn văn → kiểm tra nhanh</strong>!
        </p>
        {onStartDailyPractice && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<IconPlay />}
            onClick={() => onStartDailyPractice("reading")}
          >
            Vào làm đề hôm nay trước →
          </Button>
        )}
      </div>
    );
  }

  const wrongQuestionsCount = pack.questions.filter((q) => q.wasWrong).length;
  const activeQuizItem = quizItems[qIdx] ?? null;
  const quizChosen = activeQuizItem ? quizAnswers[activeQuizItem.id] : undefined;
  const quizCorrectTotal = quizItems.filter(
    (q) => quizAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      {/* Thanh trên: Chọn bài cũ đã làm + Stepper 3 pha rõ ràng */}
      <div className="card-elevated flex shrink-0 flex-col gap-2.5 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge tone={pack.needsReview ? "gold" : "success"}>
            {pack.needsReview ? "Đề chờ ôn lại" : `Đã ôn ${pack.reviewedCount} lần`}
          </Badge>
          <select
            value={pack.exerciseId}
            onChange={(e) => resetSessionForPack(e.target.value)}
            className="max-w-full cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12.5px] font-semibold text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] sm:max-w-lg"
          >
            {packs.map((p) => (
              <option key={p.exerciseId} value={p.exerciseId}>
                {p.needsReview ? "★ [Chưa ôn] " : "✓ "}
                {SKILL_BADGE_VI[p.skill] ?? p.skill}: {p.title}
              </option>
            ))}
          </select>
        </div>

        {/* 3 Pha liền mạch */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "read" as const, num: 1, label: "Đọc lại & Ghi từ" },
            {
              id: "vocab" as const,
              num: 2,
              label: `Gõ từ trong câu (${studyWords.length})`,
            },
            {
              id: "quiz" as const,
              num: 3,
              label: `Kiểm tra (${quizItems.length})`,
            },
          ].map((st) => {
            const active = phase === st.id;
            const passed =
              phase === "done" ||
              (phase === "vocab" && st.num === 1) ||
              (phase === "quiz" && st.num < 3);
            return (
              <button
                key={st.id}
                type="button"
                disabled={st.id === "vocab" && studyWords.length === 0}
                onClick={() => setPhase(st.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                  active
                    ? "bg-[var(--accent)] text-white shadow-2xs"
                    : passed
                      ? "bg-[var(--success-soft)] text-[var(--success)]"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {passed ? "✓ " : `${st.num}. `}
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          PHA 1: ĐỌC / NGHE LẠI BÀI CŨ, BẮT TỪ TRONG ĐOẠN VĂN & XEM LẠI CÂU SAI
         ===================================================================== */}
      {phase === "read" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
          {/* Trái (7/12): Văn bản gốc của đề đã làm */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-7">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold tracking-wide text-[var(--accent)] uppercase">
                    {SKILL_BADGE_VI[pack.skill] ?? pack.skill} · {pack.level}
                  </span>
                  {pack.lastScoreFormatted && (
                    <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      Điểm lần làm: {pack.lastScoreFormatted}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-[15px] font-bold leading-snug text-[var(--ink-primary)]">
                  {pack.title}
                </h2>
              </div>
            </div>

            {/* Khung ghi nhanh từ khi người học bôi đen chữ trên đoạn văn */}
            {selectionDraft && (
              <form
                onSubmit={handleAddSelectedWord}
                className="mt-2.5 flex flex-col gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)]/75 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[12px] font-bold text-[var(--accent)]">
                    + Ghi từ vừa bôi đen: "{selectionDraft.term}"
                  </div>
                  <input
                    type="text"
                    value={selectionDraft.meaningVi}
                    onChange={(e) =>
                      setSelectionDraft((prev) =>
                        prev ? { ...prev, meaningVi: e.target.value } : null
                      )
                    }
                    placeholder="Nhập nghĩa Tiếng Việt / ghi chú ngắn của bạn..."
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12.5px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="submit"
                    variant="primary"
                    size="xs"
                    disabled={savingSelection}
                  >
                    Lưu vào bài
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectionDraft(null)}
                  >
                    Đóng
                  </Button>
                </div>
              </form>
            )}

            <div className="thin-scroll my-3 flex-1 space-y-4 overflow-y-auto pr-1">
              {pack.passages.map((block) => {
                const isBlockTranslated = revealedBlockIds.has(block.id);
                return (
                <div
                  key={block.id}
                  onMouseUp={() => handlePassageMouseUp(block.textEn)}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[var(--ink-secondary)]">
                      {block.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {block.textVi && (
                        <button
                          type="button"
                          onClick={() => toggleBlockVi(block.id)}
                          aria-label={isBlockTranslated ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                          title={isBlockTranslated ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                          className={`cursor-pointer rounded-md border p-1.5 transition ${
                            isBlockTranslated
                              ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                          }`}
                        >
                          <IconTranslate className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void playNeuralSpeech(block.textEn, {
                            accent: "UK",
                            gender: "female",
                            toggleIfSame: true,
                          })
                        }
                        aria-label="Nghe đoạn này"
                        title="Nghe đoạn này"
                        className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-secondary)] transition hover:border-[var(--accent)]/40 hover:text-[var(--ink-primary)]"
                      >
                        <IconVolume className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-[14.5px] leading-[1.85] text-[var(--ink-primary)]">
                    {highlightPassageTerms(
                      block.textEn,
                      mergedVocab,
                      focusedTerm,
                      (item) => {
                        setFocusedTerm(item.term);
                        setRightTab("vocab");
                        setRevealedVocabViIds((prev) => {
                          const next = new Set(prev);
                          next.add(item.id);
                          return next;
                        });
                        setScrollRequest((prev) => ({
                          id: item.id,
                          seq: (prev?.seq ?? 0) + 1,
                        }));
                      },
                      {
                        sourceExerciseId: pack.exerciseId,
                        sourceTitle: pack.title,
                        skill: pack.skill,
                        onSavedWord: (saved) => {
                          const newItem: ContextualVocabItem = {
                            id: saved.id,
                            term: saved.term,
                            matchedSurface: saved.term,
                            pos: saved.posVi || (saved.term.includes(" ") ? "phrase" : "word"),
                            phonetic: saved.phonetic,
                            meaningVi: saved.meaningVi,
                            contextSentenceEn: saved.sentenceEn || block.textEn,
                            contextSentenceVi: "",
                            noteEn: "",
                            noteVi: "",
                            fromUserSelection: true,
                          };
                          setCustomAddedByPack((prev) => ({
                            ...prev,
                            [pack.exerciseId]: [newItem, ...(prev[pack.exerciseId] ?? [])],
                          }));
                          setFocusedTerm(saved.term);
                          setRightTab("vocab");
                          setScrollRequest((prev) => ({
                            id: saved.id,
                            seq: (prev?.seq ?? 0) + 1,
                          }));
                          onProgressUpdated();
                        },
                      }
                    )}
                  </p>
                  {isBlockTranslated && block.textVi && (
                    <div className="mt-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                      <p className="whitespace-pre-line">{block.textVi}</p>
                    </div>
                  )}
                </div>
                );
              })}
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-2 text-[11.5px] text-[var(--ink-muted)]">
              💡 Mẹo: <strong>Bấm trực tiếp vào bất kỳ từ tiếng Anh nào</strong> để tra nghĩa nhanh kiểu eJOY, hoặc <strong>bôi đen cả cụm từ</strong> để lưu vào sổ từ bên phải.
            </div>
          </div>

          {/* Phải (5/12): Sổ từ vựng của bài + Xem lại câu hỏi & liên kết tài liệu */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRightTab("vocab")}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                    rightTab === "vocab"
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  Từ vựng trong bài ({studyWords.length})
                </button>
                {pack.questions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRightTab("questions")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                      rightTab === "questions"
                        ? "bg-[var(--accent)] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    Câu hỏi{wrongQuestionsCount > 0 ? ` (${wrongQuestionsCount} câu sai)` : ` (${pack.questions.length})`}
                  </button>
                )}
              </div>

              {rightTab === "vocab" && mergedVocab.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllVocabVi((v) => !v)}
                  aria-label={showAllVocabVi ? "Ẩn dịch tất cả ví dụ" : "Dịch tất cả ví dụ"}
                  title={showAllVocabVi ? "Ẩn dịch tất cả ví dụ" : "Dịch tất cả ví dụ"}
                  className={`cursor-pointer rounded-md border p-1.5 transition ${
                    showAllVocabVi
                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                  }`}
                >
                  <IconTranslate className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {rightTab === "vocab" ? (
              <div
                ref={vocabListRef}
                className="thin-scroll my-3 flex-1 space-y-2 overflow-y-auto pr-0.5"
              >
                {mergedVocab.map((item) => {
                  const included = !excludedIds.has(item.id);
                  const isFocused =
                    focusedTerm?.toLowerCase() === item.term.toLowerCase();
                  const sentenceVi = (item.contextSentenceVi ?? "").trim();
                  const rawNoteVi = (item.noteVi ?? "").trim();
                  const norm = (s: string) => s.toLowerCase().replace(/['".,:;!?]/g, "").trim();
                  const noteRepeatsMeaning =
                    !rawNoteVi ||
                    norm(rawNoteVi) === norm(sentenceVi) ||
                    norm(rawNoteVi) === norm(item.meaningVi) ||
                    norm(rawNoteVi) === norm(`${item.term} = ${item.meaningVi}`);
                  const extraNoteVi = noteRepeatsMeaning ? "" : rawNoteVi;
                  const hasExtraVi = Boolean(sentenceVi || extraNoteVi);
                  const isViExpanded =
                    hasExtraVi && (showAllVocabVi || revealedVocabViIds.has(item.id));
                  return (
                    <div
                      key={item.id}
                      ref={(el) => {
                        vocabCardRefs.current[item.id] = el;
                      }}
                      onClick={() => {
                        setFocusedTerm(item.term);
                        if (hasExtraVi) toggleVocabCardVi(item.id);
                      }}
                      className={`cursor-pointer rounded-xl border p-3 transition ${
                        isFocused
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]/50 ring-2 ring-[var(--accent)]/20"
                          : included
                            ? "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 opacity-55"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[14px] font-bold text-[var(--accent)]">
                              {item.term}
                            </span>
                            {item.phonetic && (
                              <span className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                                {item.phonetic}
                              </span>
                            )}
                            <span className="text-[11px] text-[var(--ink-muted)]">
                              ({formatPosVi(item.pos)})
                            </span>
                            {item.fromUserSelection && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--success)]">
                                Bạn ghi
                              </span>
                            )}
                            {!item.fromUserSelection && item.fromMistake && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--gold)]">
                                Từng chọn nhầm
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[12.5px] font-medium text-[var(--ink-primary)]">
                            {item.meaningVi}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {hasExtraVi && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleVocabCardVi(item.id);
                              }}
                              aria-label={isViExpanded ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                              title={isViExpanded ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                              className={`cursor-pointer rounded border p-1 transition ${
                                isViExpanded
                                  ? "border-[var(--accent)]/40 bg-[var(--accent)] text-white"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
                              }`}
                            >
                              <IconTranslate className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void playNeuralSpeech(item.term, {
                                accent: "UK",
                                gender: "female",
                              });
                            }}
                            className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            title="Nghe phát âm"
                          >
                            <IconVolume className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExcludedIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(item.id)) next.delete(item.id);
                                else next.add(item.id);
                                return next;
                              });
                            }}
                            className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                            title={
                              included
                                ? "Bỏ qua từ đã quá quen này"
                                : "Đưa lại vào lượt ôn"
                            }
                          >
                            {included ? "Học ✓" : "Đã bỏ"}
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11.5px] italic text-[var(--ink-secondary)]">
                        "
                        <ClickableEnglishText
                          text={item.contextSentenceEn}
                          sentenceEn={item.contextSentenceEn}
                          sourceExerciseId={pack.exerciseId}
                          sourceTitle={pack.title}
                          skill={pack.skill}
                        />
                        "
                      </p>
                      {isViExpanded && (
                        <div className="mt-1.5 space-y-1 rounded-lg bg-[var(--bg-subtle)]/80 px-2.5 py-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                          {sentenceVi && (
                            <div>
                              <span className="font-semibold text-[var(--accent)]">
                                Dịch câu:{" "}
                              </span>
                              {sentenceVi}
                            </div>
                          )}
                          {extraNoteVi && (
                            <div>
                              <span className="font-semibold text-[var(--ink-primary)]">
                                Ghi chú:{" "}
                              </span>
                              {extraNoteVi}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="thin-scroll my-3 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                {pack.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className={`space-y-2 rounded-xl border p-3 text-[12.5px] ${
                      q.wasWrong
                        ? "border-red-500/40 bg-[var(--danger-soft)]/25"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]">
                        Câu {idx + 1}
                      </span>
                      <Badge tone={q.wasWrong ? "danger" : "success"}>
                        {q.wasWrong ? "Lần trước chọn nhầm" : "Đã làm đúng"}
                      </Badge>
                    </div>
                    <div className="whitespace-pre-line font-semibold text-[var(--ink-primary)]">
                      {q.prompt}
                    </div>
                    {q.wasWrong && q.userAnswerIndex !== null && (
                      <div className="text-[12px] text-[var(--danger)] line-through">
                        Bạn từng chọn: {q.options[q.userAnswerIndex]}
                      </div>
                    )}
                    <div className="text-[12px] font-bold text-[var(--success)]">
                      ✓ Đáp án đúng: {q.options[q.correctIndex]}
                    </div>
                    <DualLangText
                      en={q.explainEn}
                      vi={q.explainVi}
                      defaultLang={explainDefaultLang}
                      compact
                    />
                    <QuestionDocLinkBar
                      compact
                      input={{
                        code: q.code,
                        prompt: q.prompt,
                        options: q.options,
                        answer: q.options[q.correctIndex],
                        explainEn: q.explainEn,
                        explainVi: q.explainVi,
                        skill: pack.skill,
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-[var(--border-hairline)] pt-2.5">
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center"
                disabled={studyWords.length === 0}
                onClick={() => {
                  resetWordStep(0);
                  setPhase("vocab");
                }}
              >
                Sang Bước 2: Gõ ghi nhớ {studyWords.length} từ trong câu gốc →
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PHA 2: GÕ TỪ VỰNG NGAY TRONG CÂU VĂN GỐC (KHÔNG LỘ GỐC TỪ!)
         ===================================================================== */}
      {phase === "vocab" && currentWord && (
        <div className="card-elevated mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <Badge tone="accent">Bước 2 · Ghi nhớ từ trong câu gốc</Badge>
              <span className="text-[12px] text-[var(--ink-muted)]">
                ({formatPosVi(currentWord.pos)})
              </span>
            </div>
            <span className="font-mono-num text-[12.5px] font-bold text-[var(--ink-secondary)]">
              Từ {vIdx + 1} / {studyWords.length}
            </span>
          </div>

          <div className="my-auto space-y-4 py-4">
            {/* Câu văn gốc trong bài đã đọc với chỗ trống */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5">
              <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Điền lại từ / cụm từ xuất hiện trong câu văn bạn vừa đọc
              </div>
              <p className="mt-2 text-[17px] font-semibold leading-relaxed text-[var(--ink-primary)]">
                {vMatched || vRevealed ? (
                  <>
                    {blankTermInSentence(
                      currentWord.contextSentenceEn,
                      currentWord.matchedSurface,
                      currentWord.term
                    )
                      .split("_______")
                      .map((seg, i, arr) => (
                        <span key={i}>
                          {seg}
                          {i < arr.length - 1 && (
                            <mark className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-[var(--success)]">
                              {currentWord.matchedSurface || currentWord.term}
                            </mark>
                          )}
                        </span>
                      ))}
                  </>
                ) : (
                  <ClickableEnglishText
                    text={blankTermInSentence(
                      currentWord.contextSentenceEn,
                      currentWord.matchedSurface,
                      currentWord.term
                    )}
                    sentenceEn={currentWord.contextSentenceEn}
                    sourceExerciseId={pack.exerciseId}
                    sourceTitle={pack.title}
                    skill={pack.skill}
                  />
                )}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <div className="text-[14px] font-bold text-[var(--accent)]">
                  Nghĩa: {currentWord.meaningVi}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(currentWord.contextSentenceVi || currentWord.noteVi) && (
                    <button
                      type="button"
                      onClick={() => setVShowVi((v) => !v)}
                      aria-label={vShowVi ? "Ẩn dịch câu" : "Dịch câu tiếng Việt"}
                      title={vShowVi ? "Ẩn dịch câu" : "Dịch câu tiếng Việt"}
                      className={`cursor-pointer rounded-md border p-1.5 transition ${
                        vShowVi
                          ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
                      }`}
                    >
                      <IconTranslate className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {!vHintShown && !vMatched && !vRevealed ? (
                    <button
                      type="button"
                      onClick={() => setVHintShown(true)}
                      className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      💡 Gợi ý nhẹ
                    </button>
                  ) : (
                    vHintShown &&
                    !vMatched &&
                    !vRevealed && (
                      <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--ink-secondary)]">
                        {currentWord.term.split(/\s+/).length} từ · Bắt đầu bằng "
                        {currentWord.term[0].toLowerCase()}..." ({currentWord.term.length} ký tự)
                      </span>
                    )
                  )}
                </div>
              </div>

              {vShowVi && (currentWord.contextSentenceVi || currentWord.noteVi) && (
                <div className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-[12.5px] text-[var(--ink-secondary)]">
                  <span className="font-semibold text-[var(--accent)]">Dịch câu: </span>
                  {vMatched || vRevealed
                    ? currentWord.contextSentenceVi || currentWord.noteVi
                    : maskEnglishAnswer(
                        currentWord.contextSentenceVi || currentWord.noteVi,
                        currentWord.term
                      )}
                </div>
              )}
            </div>

            {vRevealed && (
              <div className="flex items-center justify-between rounded-xl border border-amber-500/35 bg-[var(--gold-soft)]/55 px-4 py-2.5">
                <div>
                  <span className="text-[11.5px] text-[var(--ink-secondary)]">
                    Đáp án cần ghi nhớ:{" "}
                  </span>
                  <strong className="text-[16px] text-[var(--ink-primary)]">
                    {currentWord.term}
                  </strong>
                  {currentWord.phonetic && (
                    <span className="font-mono-num ml-2 text-[12.5px] text-[var(--ink-secondary)]">
                      {currentWord.phonetic}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void playNeuralSpeech(currentWord.term, {
                      accent: "UK",
                      gender: "female",
                    })
                  }
                  aria-label="Nghe phát âm"
                  title="Nghe phát âm"
                  className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <IconVolume className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleCheckWordTyping} className="flex flex-col gap-2 sm:flex-row">
              <input
                ref={vocabInputRef}
                type="text"
                value={vTyped}
                onChange={(e) => setVTyped(e.target.value)}
                disabled={vMatched}
                placeholder={
                  vRevealed
                    ? `Gõ lại 1 lần để nhớ mặt chữ: ${currentWord.term}`
                    : "Gõ từ / cụm từ tiếng Anh vào đây rồi bấm Enter..."
                }
                autoComplete="off"
                spellCheck={false}
                className={`flex-1 rounded-xl border px-3.5 py-2.5 text-[14.5px] outline-none ${
                  vMatched
                    ? "border-emerald-500 bg-[var(--success-soft)] font-bold text-[var(--success)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:border-[var(--accent)]"
                }`}
              />

              {vMatched ? (
                <Button type="submit" variant="primary" size="md">
                  {vIdx < studyWords.length - 1
                    ? "Từ tiếp theo (Enter) →"
                    : "Sang Bước 3: Kiểm tra nhanh →"}
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button type="submit" variant="primary" size="md">
                    Kiểm tra ↵
                  </Button>
                  {!vRevealed && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={handleRevealWord}
                    >
                      Chưa nhớ · Xem từ
                    </Button>
                  )}
                </div>
              )}
            </form>

            {vMatched && (
              <div className="rounded-xl border border-emerald-500/35 bg-[var(--success-soft)]/55 p-3.5 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--success)]">
                    ✓ Chính xác: {currentWord.term}
                    {currentWord.phonetic && (
                      <span className="font-mono-num ml-1.5 font-normal text-[var(--ink-secondary)]">
                        {currentWord.phonetic}
                      </span>
                    )}{" "}
                    — {currentWord.meaningVi}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void playNeuralSpeech(currentWord.contextSentenceEn, {
                        accent: "UK",
                        gender: "female",
                      })
                    }
                    aria-label="Nghe cả câu"
                    title="Nghe cả câu"
                    className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--accent)] hover:brightness-95"
                  >
                    <IconVolume className="h-3.5 w-3.5" />
                  </button>
                </div>
                {currentWord.noteVi && (
                  <p className="mt-1 text-[var(--ink-secondary)]">{currentWord.noteVi}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px]">
            <button
              type="button"
              onClick={() => setPhase("read")}
              className="cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              ← Quay lại xem đoạn văn
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase("quiz");
                setQIdx(0);
              }}
              className="cursor-pointer font-semibold text-[var(--accent)] hover:underline"
            >
              Qua thẳng Bước 3: Kiểm tra nhanh →
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          PHA 3: KIỂM TRA NHANH (MINI-CHECK TỪ VỪA GHI + CÂU TỪNG SAI)
         ===================================================================== */}
      {phase === "quiz" && activeQuizItem && (
        <div className="card-elevated mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <Badge tone={activeQuizItem.kind === "past_question" ? "gold" : "accent"}>
                {activeQuizItem.badgeVi}
              </Badge>
            </div>
            <span className="font-mono-num text-[12.5px] font-bold text-[var(--ink-secondary)]">
              Câu {qIdx + 1}/{quizItems.length} · Đúng {quizCorrectTotal}/
              {Object.keys(quizAnswers).length}
            </span>
          </div>

          <div className="my-auto space-y-4 py-3">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                {activeQuizItem.subHintVi ? (
                  <div className="text-[12px] font-semibold text-[var(--accent)]">
                    {activeQuizItem.subHintVi}
                  </div>
                ) : (
                  <span />
                )}
                {activeQuizItem.translationVi && quizChosen === undefined && (
                  <button
                    type="button"
                    onClick={() => setQShowVi((v) => !v)}
                    aria-label={qShowVi ? "Ẩn dịch câu" : "Dịch câu tiếng Việt"}
                    title={qShowVi ? "Ẩn dịch câu" : "Dịch câu tiếng Việt"}
                    className={`cursor-pointer rounded-md border p-1.5 transition ${
                      qShowVi
                        ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--accent)]"
                    }`}
                  >
                    <IconTranslate className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="whitespace-pre-line text-[16px] font-semibold leading-relaxed text-[var(--ink-primary)]">
                <ClickableEnglishText
                  text={activeQuizItem.prompt}
                  sourceExerciseId={pack.exerciseId}
                  sourceTitle={pack.title}
                  skill={pack.skill}
                />
              </div>
              {qShowVi && activeQuizItem.translationVi && quizChosen === undefined && (
                <div className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] text-[var(--ink-secondary)]">
                  <span className="font-semibold text-[var(--accent)]">Dịch: </span>
                  {maskEnglishAnswer(
                    activeQuizItem.translationVi,
                    activeQuizItem.options[activeQuizItem.correctIndex] ?? ""
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeQuizItem.options.map((opt, oIdx) => {
                const answered = quizChosen !== undefined;
                const isRight = oIdx === activeQuizItem.correctIndex;
                const isPicked = quizChosen === oIdx;
                let cls =
                  "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 text-[var(--ink-primary)] hover:border-[var(--accent)]";
                if (answered && isRight) {
                  cls =
                    "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-bold";
                } else if (answered && isPicked && !isRight) {
                  cls = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                }

                return (
                  <button
                    key={`${opt}-${oIdx}`}
                    type="button"
                    disabled={answered}
                    onClick={() => {
                      const next = { ...quizAnswers, [activeQuizItem.id]: oIdx };
                      setQuizAnswers(next);
                      if (activeQuizItem.kind === "vocab_cloze") {
                        void playNeuralSpeech(
                          activeQuizItem.options[activeQuizItem.correctIndex],
                          { accent: "UK", gender: "female" }
                        );
                      }
                    }}
                    className={`cursor-pointer rounded-xl border px-4 py-3 text-left text-[14px] font-medium transition ${cls}`}
                  >
                    <strong className="font-mono-num mr-2 opacity-65">
                      {String.fromCharCode(65 + oIdx)}.
                    </strong>
                    {opt}
                  </button>
                );
              })}
            </div>

            {quizChosen !== undefined && (
              <div className="space-y-2.5">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5">
                  <DualLangText
                    en={activeQuizItem.explainEn}
                    vi={activeQuizItem.explainVi}
                    defaultLang={explainDefaultLang}
                    compact
                  />
                </div>

                {activeQuizItem.kind === "past_question" && (
                  <QuestionDocLinkBar
                    compact
                    input={{
                      code: activeQuizItem.docCode,
                      prompt: activeQuizItem.prompt,
                      options: activeQuizItem.options,
                      answer: activeQuizItem.options[activeQuizItem.correctIndex],
                      explainEn: activeQuizItem.explainEn,
                      explainVi: activeQuizItem.explainVi,
                      skill: activeQuizItem.skill,
                    }}
                  />
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
            <button
              type="button"
              disabled={qIdx === 0}
              onClick={() => {
                setQShowVi(false);
                setQIdx((i) => Math.max(0, i - 1));
              }}
              className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-[12px] font-medium disabled:opacity-35"
            >
              ← Câu trước
            </button>

            {qIdx < quizItems.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                disabled={quizChosen === undefined}
                onClick={() => {
                  setQShowVi(false);
                  setQIdx((i) => i + 1);
                }}
              >
                Câu tiếp theo →
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={quizChosen === undefined || completing}
                onClick={() => void handleCompleteAll(quizAnswers)}
              >
                {completing
                  ? "Đang lưu kết quả..."
                  : "✓ Hoàn thành ôn bài & Lưu vào FSRS"}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          HOÀN TẤT VÒNG ÔN BÀI CŨ & TỪ VỰNG NGỮ CẢNH
         ===================================================================== */}
      {phase === "done" && (
        <div className="card-elevated mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 rounded-2xl p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
            <IconCheck className="h-6 w-6" />
          </div>
          <Badge tone="success">Đã khép kín vòng ôn ngữ cảnh</Badge>
          <h2 className="text-[20px] font-bold text-[var(--ink-primary)]">
            Hoàn tất ôn bài "{pack.title}"
          </h2>
          <p className="max-w-md text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
            Bạn đã đọc lại văn cảnh gốc, gõ ghi nhớ <strong>{studyWords.length} từ/cụm từ</strong> và đạt{" "}
            <strong className="font-mono-num text-[var(--success)]">
              {quizCorrectTotal}/{quizItems.length}
            </strong>{" "}
            ở bài kiểm tra nhanh. Toàn bộ từ vựng đã được hẹn lịch ôn FSRS tự động!
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {packs.some((p) => p.needsReview && p.exerciseId !== pack.exerciseId) && (
              <Button
                variant="soft"
                size="md"
                leftIcon={<IconRefresh />}
                onClick={() => {
                  const nextPack = packs.find(
                    (p) => p.needsReview && p.exerciseId !== pack.exerciseId
                  );
                  if (nextPack) resetSessionForPack(nextPack.exerciseId);
                }}
              >
                Ôn tiếp đề chưa ôn khác
              </Button>
            )}
            {onStartDailyPractice && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<IconPlay />}
                onClick={() => onStartDailyPractice("grammar")}
              >
                Vào Luyện đề mới hôm nay →
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
