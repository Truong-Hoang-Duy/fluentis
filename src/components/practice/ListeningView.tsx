import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type ListeningExerciseRecord } from "../../lib/api";
import { formatExamScoreFull } from "../../lib/examUtils";
import { playNeuralSpeech, preloadNeuralSpeech, stopActiveSpeech } from "../../lib/audio";
import { pickNextExercise, staleContentNoticeVi } from "../../lib/exercisePicker";
import type { ExamTrack } from "../../types/vstep";
import { DualLangText } from "../common/DualLangText";
import { IconPause, IconPlay, IconVolume } from "../common/Icons";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";
import type { PracticeFocus } from "../layout/GuidedSessionBar";

interface ListeningViewProps {
  focus?: PracticeFocus | null;
  currentDay: number;
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

type ListeningMode = "practice" | "vlu_exam" | "dictation";

function modeFromFocus(focus: PracticeFocus | null | undefined): ListeningMode | null {
  if (focus === "listening_exam") return "vlu_exam";
  if (focus === "listening_dictation") return "dictation";
  if (focus === "listening_practice") return "practice";
  return null;
}

function cleanToken(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9'-]/g, "");
}

function isEndingSlip(expected: string, typed: string): boolean {
  const e = cleanToken(expected);
  const t = cleanToken(typed);
  if (!e || !t || e === t) return false;
  const suffixes = ["s", "es", "ed", "d", "ing"];
  for (const suf of suffixes) {
    if (e === t + suf || t === e + suf) return true;
  }
  return false;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ListeningView({
  focus,
  currentDay,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
}: ListeningViewProps) {
  const [examTrack, setExamTrack] = useState<ExamTrack | null>(null);
  const [items, setItems] = useState<ListeningExerciseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  // Bắt đầu ở Luyện tập; nếu bước học yêu cầu chế độ khác, effect bên dưới sẽ chuyển
  // qua switchMode (để chế độ thi có đủ 15 giây đọc câu hỏi trước khi nghe)
  const [mode, setMode] = useState<ListeningMode>("practice");
  // false = đã hết bài nghe mới, đang mở lại bài cũ
  const [openedFresh, setOpenedFresh] = useState(true);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const segAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.85 | 1.0>(1.0);
  const [activeSegmentPlay, setActiveSegmentPlay] = useState<number | null>(null);

  // Exam mode (15s đọc câu hỏi -> phát tối đa 2 lần cho Aptis hoặc 1 lần cho VSTEP/IELTS)
  const [vluPrepLeft, setVluPrepLeft] = useState<number | null>(null);
  const [examPlayCount, setExamPlayCount] = useState(0);

  // Quiz state
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitInfo, setSubmitInfo] = useState<{
    correctCount: number;
    totalCount: number;
    scoreVstep: number;
    scoreFormatted?: string;
    savedMistakesCount: number;
    firstAttempt?: boolean;
    countedInEstimate?: boolean;
  } | null>(null);
  const [showTranscriptVi, setShowTranscriptVi] = useState(false);
  // Chế độ ẩn câu hỏi lúc nghe / chỉ nghe đọc câu hỏi (Tự động bật khi chuyển sang Phòng thi!)
  const [hideQuestionMode, setHideQuestionMode] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  // Dictation state (hỗ trợ cả Điền 3 từ khóa nhanh & Chép nguyên câu)
  const [dictSubMode, setDictSubMode] = useState<"cloze" | "full">("cloze");
  const [clozeInputs, setClozeInputs] = useState<Record<number, string>>({});
  const [clozeChecked, setClozeChecked] = useState(false);
  const [dictPos, setDictPos] = useState(0);
  const [dictInput, setDictInput] = useState("");
  const [dictChecked, setDictChecked] = useState(false);
  const [dictScores, setDictScores] = useState<Record<number, { acc: number; slips: number }>>({});
  const [dictSaved, setDictSaved] = useState(false);

  const loadListening = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getListeningExercises();
      setExamTrack(res.exam);
      setItems(res.items);
      if (res.items.length > 0 && !selectedId) {
        // Mở bài CHƯA nghe trước (theo ngày học), hết bài mới mới mở lại bài cũ
        const pick = pickNextExercise(res.items, currentDay);
        setSelectedId(pick.item?.id ?? res.items[0].id);
        setOpenedFresh(pick.isFresh);
      }
    } finally {
      setLoading(false);
    }
  }, [currentDay, selectedId]);

  useEffect(() => {
    loadListening();
  }, [loadListening]);

  const exercise = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  const maxExamPlays =
    exercise?.content.maxExamPlays ?? (examTrack?.examFamily === "aptis" ? 2 : 1);
  const examExhausted = examPlayCount >= maxExamPlays;

  const stopAllAudio = useCallback(() => {
    stopActiveSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (segAudioRef.current) {
      segAudioRef.current.pause();
      segAudioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setActiveSegmentPlay(null);
  }, []);

  useEffect(() => {
    return () => stopAllAudio();
  }, [stopAllAudio]);

  const resetForSelection = useCallback(
    (nextMode?: ListeningMode) => {
      stopAllAudio();
      if (nextMode) setMode(nextMode);
      setCurrentTime(0);
      setDuration(0);
      setQIndex(0);
      setAnswers({});
      setSubmitted(false);
      setSubmitInfo(null);
      setShowTranscriptVi(false);
      setExamPlayCount(0);
      setVluPrepLeft(nextMode === "vlu_exam" ? 15 : null);
      setDictPos(0);
      setDictInput("");
      setDictChecked(false);
      setClozeInputs({});
      setClozeChecked(false);
      setDictScores({});
      setDictSaved(false);
      setStartedAt(Date.now());
    },
    [stopAllAudio]
  );

  const selectExercise = (id: string) => {
    setSelectedId(id);
    setOpenedFresh((items.find((i) => i.id === id)?.attemptCount ?? 0) === 0);
    resetForSelection(mode);
  };

  const switchMode = (nextMode: ListeningMode) => {
    if (nextMode === "vlu_exam") {
      setPlaybackRate(1.0);
      // Đề thật cho xem câu hỏi & phương án TRƯỚC khi bấm nghe → không ẩn câu hỏi mặc định
      setHideQuestionMode(false);
    }
    resetForSelection(nextMode);
  };

  // Bước học yêu cầu chế độ khác (VD: "Listening chế độ thi") → chuyển chế độ tương ứng
  useEffect(() => {
    const target = modeFromFocus(focus);
    if (target && target !== mode) switchMode(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const playMainAudio = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !exercise) return;
    if (mode === "vlu_exam" && examExhausted) return;

    if (segAudioRef.current) {
      segAudioRef.current.pause();
      setActiveSegmentPlay(null);
    }

    if (isPlaying) {
      if (mode === "vlu_exam") return; // Phòng thi không dừng giữa băng
      el.pause();
      setIsPlaying(false);
      return;
    }

    el.playbackRate = mode === "vlu_exam" ? 1.0 : playbackRate;
    setAudioLoading(true);
    try {
      await el.play();
      setIsPlaying(true);
      if (mode === "vlu_exam") {
        setVluPrepLeft(null);
      }
    } finally {
      setAudioLoading(false);
    }
  }, [examExhausted, exercise, isPlaying, mode, playbackRate]);

  // Đếm ngược 15 giây đọc trước câu hỏi ở Chế độ Phòng thi -> tự động phát lượt 1
  useEffect(() => {
    if (mode !== "vlu_exam" || vluPrepLeft === null || examPlayCount > 0) return;
    if (vluPrepLeft <= 0) {
      setVluPrepLeft(null);
      void playMainAudio();
      return;
    }
    const timer = window.setTimeout(() => {
      setVluPrepLeft((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [examPlayCount, mode, playMainAudio, vluPrepLeft]);

  const playSegment = useCallback(
    async (segmentIdx: number) => {
      if (!exercise) return;
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      if (!segAudioRef.current) {
        segAudioRef.current = new Audio();
      }
      const el = segAudioRef.current;
      el.pause();
      el.src = `/api/tts/exercise/${exercise.id}?segment=${segmentIdx}`;
      el.playbackRate = playbackRate;
      setActiveSegmentPlay(segmentIdx);
      el.onended = () => setActiveSegmentPlay(null);
      el.onerror = () => setActiveSegmentPlay(null);
      try {
        await el.play();
      } catch {
        setActiveSegmentPlay(null);
      }
    },
    [exercise, playbackRate]
  );

  const questions = exercise?.content.questions ?? [];
  const segments = exercise?.content.segments ?? [];
  const currentQ = questions[qIndex];

  useEffect(() => {
    if (hideQuestionMode && questions.length > 0) {
      void preloadNeuralSpeech(
        questions.map((q) => q.prompt),
        { accent: "UK", gender: "female" }
      );
    }
  }, [hideQuestionMode, questions]);
  const dictationIndices = useMemo(() => {
    if (!exercise) return [];
    const list = exercise.content.dictationIndices;
    if (list && list.length > 0) return list;
    return segments.slice(0, 2).map((_, idx) => idx);
  }, [exercise, segments]);

  const currentDictSegIdx = dictationIndices[dictPos] ?? 0;
  const currentDictSeg = segments[currentDictSegIdx];

  // Chọn tự động 3 từ khóa quan trọng (>= 5 ký tự) trong câu cho chế độ Điền từ khóa nhanh
  const clozeTargetIndices = useMemo(() => {
    if (!currentDictSeg) return [] as number[];
    const words = currentDictSeg.textEn.split(/\s+/);
    const candidates: number[] = [];
    words.forEach((w, idx) => {
      const clean = cleanToken(w);
      if (idx > 0 && clean.length >= 5) candidates.push(idx);
    });
    if (candidates.length <= 3) return candidates;
    const step = Math.max(1, Math.floor(candidates.length / 3));
    return [candidates[0], candidates[step], candidates[Math.min(candidates.length - 1, step * 2)]];
  }, [currentDictSeg]);

  // Đồng bộ ngữ cảnh với Góc Gia Sư
  useEffect(() => {
    if (!exercise) return;
    if (mode === "dictation" && currentDictSeg) {
      onContextChange(
        `Nghe chép ngắn (${currentDictSeg.accent}) · ${exercise.title}`,
        `Tôi đang nghe chép câu này (giọng ${currentDictSeg.accent}): "${currentDictSeg.textEn}". Hãy chỉ giúp tôi các chỗ nối âm hoặc âm đuôi (-s/-ed) dễ nghe nhầm trong câu này.`
      );
    } else if (currentQ) {
      onContextChange(
        `Nghe hiểu · ${exercise.title} (Câu ${qIndex + 1}/${questions.length})`,
        `Tôi đang luyện bài Listening "${exercise.title}" (${exercise.part}), Câu ${qIndex + 1}: "${currentQ.prompt}". Giải thích giúp tôi mẹo bắt keyword và bẫy Paraphrase của câu này.`
      );
    }
  }, [currentDictSeg, currentQ, exercise, mode, onContextChange, qIndex, questions.length]);

  // Phím tắt 1-4 chọn đáp án, Space phát/dừng (khi không đang gõ dictation)
  useEffect(() => {
    if (mode === "dictation" || !currentQ) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        playMainAudio();
      } else if (!submitted && ["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentQ.options.length) {
          e.preventDefault();
          setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }));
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
  }, [currentQ, mode, playMainAudio, questions.length, submitted]);

  const handleSubmitQuiz = async () => {
    if (!exercise || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.submitListening({
        exerciseId: exercise.id,
        mode:
          mode === "vlu_exam"
            ? examTrack?.examFamily === "aptis"
              ? "aptis_exam"
              : "vlu_exam"
            : "practice",
        answers,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
        autoSaveMistakes: true,
      });
      setSubmitted(true);
      setSubmitInfo(res);
      await loadListening();
      onProgressUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  // Kiểm tra câu Nghe chép ngắn (word-level diff + bắt lỗi bỏ âm đuôi -s/-ed)
  const dictComparison = useMemo(() => {
    if (!currentDictSeg || !dictChecked) return null;
    const expected = currentDictSeg.textEn.split(/\s+/);
    const typed = dictInput.trim().split(/\s+/).filter(Boolean);
    let exact = 0;
    let slips = 0;
    const tokens = expected.map((word, idx) => {
      const userWord = typed[idx] ?? "";
      const ok = cleanToken(word) === cleanToken(userWord);
      const slip = !ok && isEndingSlip(word, userWord);
      if (ok) exact += 1;
      if (slip) slips += 1;
      return { expected: word, typed: userWord, ok, slip };
    });
    const accuracy = Math.round((exact / Math.max(1, expected.length)) * 100);
    return { tokens, accuracy, slips };
  }, [currentDictSeg, dictChecked, dictInput]);

  const handleCheckDictation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDictSeg || !dictInput.trim()) return;
    const expected = currentDictSeg.textEn.split(/\s+/);
    const typed = dictInput.trim().split(/\s+/).filter(Boolean);
    let exact = 0;
    let slips = 0;
    expected.forEach((word, idx) => {
      const u = typed[idx] ?? "";
      if (cleanToken(word) === cleanToken(u)) exact += 1;
      else if (isEndingSlip(word, u)) slips += 1;
    });
    const acc = Math.round((exact / Math.max(1, expected.length)) * 100);
    setDictChecked(true);
    setDictScores((prev) => ({ ...prev, [dictPos]: { acc, slips } }));
  };

  const handleHintNextWord = () => {
    if (!currentDictSeg || dictChecked) return;
    const expected = currentDictSeg.textEn.split(/\s+/);
    const typed = dictInput.trim() ? dictInput.trim().split(/\s+/) : [];
    const nextIdx = typed.length;
    if (nextIdx >= expected.length) return;
    const nextStr = [...typed, expected[nextIdx]].join(" ");
    setDictInput(`${nextStr} `);
  };

  const handleSaveDictationSession = async () => {
    if (!exercise || dictSaved) return;
    const entries = Object.values(dictScores);
    const avgAcc =
      entries.length > 0
        ? Math.round(entries.reduce((a, b) => a + b.acc, 0) / entries.length)
        : 0;
    const totalSlips = entries.reduce((a, b) => a + b.slips, 0);
    await api.completeDictation({
      exerciseId: exercise.id,
      accuracyPct: avgAcc,
      endingSlips: totalSlips,
      durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
    });
    setDictSaved(true);
    await loadListening();
    onProgressUpdated();
  };

  if (loading || !exercise) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải kho bài Nghe hiểu đa giọng...
      </div>
    );
  }

  const accentsInExercise = Array.from(new Set(segments.map((s) => s.accent)));
  const answeredCount = Object.keys(answers).length;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      {/* Thẻ audio ẩn điều khiển bài nghe chính */}
      <audio
        ref={audioRef}
        key={exercise.id}
        src={exercise.audioUrl}
        preload="none"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => {
          setIsPlaying(false);
          if (mode === "vlu_exam") setExamPlayCount((c) => c + 1);
        }}
      />

      {/* Thanh trên: Chọn 3 chế độ + Chọn bài đa giọng */}
      <div className="card-elevated flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          {[
            { id: "practice" as const, label: "Luyện tập" },
            {
              id: "vlu_exam" as const,
              label:
                maxExamPlays === 2
                  ? "Phòng thi Aptis (Nghe 2 lần)"
                  : `Phòng thi ${examTrack?.name.split(" ")[0] ?? "VLU"} (1 lần)`,
            },
            { id: "dictation" as const, label: "Nghe điền từ khóa & Chép câu" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1 text-[12px] font-semibold transition ${
                mode === m.id
                  ? m.id === "vlu_exam"
                    ? "bg-[var(--danger)] text-white"
                    : m.id === "dictation"
                      ? "bg-[var(--gold)] text-white"
                      : "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {items.map((it, idx) => {
            const active = it.id === exercise.id;
            const accList = Array.from(new Set((it.content.segments ?? []).map((s) => s.accent)));
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => selectExercise(it.id)}
                className={`cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Bài {idx + 1} · {accList.join("+")}
                {(it.attemptCount ?? 0) === 0 && (
                  <span className="ml-1.5 rounded bg-[var(--success-soft)] px-1 text-[10px] font-bold text-[var(--success)]">
                    mới
                  </span>
                )}
                {it.completed && it.latestScore != null && (
                  <span className="font-mono-num ml-1.5 text-[10.5px] text-[var(--success)]">
                    {examTrack
                      ? formatExamScoreFull(it.latestScore, examTrack, "listening")
                      : it.latestScore.toFixed(1)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {(!openedFresh || mode === "practice") && mode !== "dictation" && (
        <div className="shrink-0 rounded-lg bg-[var(--gold-soft)] px-3 py-1.5 text-[11.5px] text-[var(--gold)]">
          {!openedFresh
            ? items.every((i) => (i.attemptCount ?? 0) > 0)
              ? staleContentNoticeVi("bài nghe")
              : "Bài này bạn đã nghe trước đây — làm lại chỉ để ôn, không tính vào điểm ước tính."
            : "Chế độ Luyện tập (được nghe lại, chỉnh tốc độ) không tính vào điểm ước tính — muốn đo điểm, hãy làm bài MỚI ở chế độ Phòng thi."}
        </div>
      )}

      {/* CHẾ ĐỘ 1 & 2: LUYỆN TẬP HOẶC PHÒNG THI */}
      {mode !== "dictation" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
          {/* Trái (5/12): Trình phát Audio Neural + Transcript sau khi nộp */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    {exercise.part} · {exercise.level}
                  </div>
                  <h2 className="mt-0.5 text-[14.5px] font-bold leading-snug text-[var(--ink-primary)]">
                    {exercise.title}
                  </h2>
                </div>
                <div className="flex shrink-0 gap-1">
                  {accentsInExercise.map((acc) => (
                    <span
                      key={acc}
                      className="font-mono-num rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent)]"
                    >
                      {acc}
                    </span>
                  ))}
                </div>
              </div>

              {/* Hộp Audio Player gọn không icon thừa */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                {mode === "vlu_exam" && vluPrepLeft !== null && examPlayCount === 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-[var(--danger)]">
                        Đọc trước câu hỏi ({examTrack?.name ?? "Phòng thi"})
                      </div>
                      <div className="font-mono-num text-[22px] font-bold text-[var(--ink-primary)]">
                        00:{String(vluPrepLeft).padStart(2, "0")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVluPrepLeft(null);
                        void playMainAudio();
                      }}
                      className="cursor-pointer rounded-lg bg-[var(--danger)] px-3 py-1.5 text-[12px] font-semibold text-white"
                    >
                      Phát ngay
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={audioLoading || (mode === "vlu_exam" && (examExhausted || isPlaying))}
                        onClick={playMainAudio}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-45"
                        title="Phát / Tạm dừng (phím Space)"
                      >
                        {isPlaying ? <IconPause /> : <IconPlay />}
                        <span>
                          {audioLoading
                            ? "Đang tải..."
                            : mode === "vlu_exam" && examExhausted
                              ? `Đã phát ${maxExamPlays}/${maxExamPlays}`
                              : isPlaying
                                ? mode === "vlu_exam"
                                  ? `Đang phát (${examPlayCount + 1}/${maxExamPlays})`
                                  : "Tạm dừng"
                                : mode === "vlu_exam" && examPlayCount > 0
                                  ? `Phát lần ${examPlayCount + 1}/${maxExamPlays}`
                                  : "Phát (Space)"}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {mode === "practice" ? (
                          ([0.85, 1.0] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => {
                                setPlaybackRate(r);
                                if (audioRef.current) audioRef.current.playbackRate = r;
                              }}
                              className={`font-mono-num cursor-pointer rounded px-2 py-0.5 text-[11px] font-semibold ${
                                playbackRate === r
                                  ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              {r}x
                            </button>
                          ))
                        ) : (
                          <span className="font-mono-num text-[11px] font-semibold text-[var(--danger)]">
                            1.0x · Khóa tua
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Thanh tiến trình nghe (cho tua ở Practice, khóa ở VLU Exam) */}
                    <div className="mt-3 space-y-1">
                      <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        step={0.1}
                        value={currentTime}
                        disabled={mode === "vlu_exam" || duration === 0}
                        onChange={(e) => {
                          if (mode === "vlu_exam" || !audioRef.current) return;
                          audioRef.current.currentTime = Number(e.target.value);
                          setCurrentTime(Number(e.target.value));
                        }}
                        className="h-1.5 w-full cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed"
                      />
                      <div className="font-mono-num flex justify-between text-[11px] text-[var(--ink-muted)]">
                        <span>{formatTime(currentTime)}</span>
                        <span>{duration > 0 ? formatTime(duration) : `${Math.round(progressPct)}%`}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {exercise.content.accentNoteVi && (
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11.5px] leading-snug text-[var(--ink-secondary)]">
                  {exercise.content.accentNoteVi}
                </div>
              )}
            </div>

            {/* Transcript: Ẩn lúc làm bài, chỉ bung ra SAU KHI NỘP kèm nút Nghe từng câu */}
            <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden border-t border-[var(--border-hairline)] pt-2.5">
              {!submitted ? (
                <div className="my-auto rounded-lg border border-dashed border-[var(--border-strong)] p-4 text-center text-[12px] text-[var(--ink-muted)]">
                  Transcript đang ẩn để luyện tai thực chiến. Nộp bài xong sẽ mở toàn bộ kịch bản + nút nghe lại từng câu + bản dịch đối chiếu.
                </div>
              ) : (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
                      Transcript & Dẫn chứng
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTranscriptVi((v) => !v)}
                      className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      {showTranscriptVi ? "Ẩn dịch VI" : "Dịch Transcript"}
                    </button>
                  </div>

                  <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1">
                    {segments.map((seg, idx) => {
                      const isEvidence = currentQ?.segmentIndex === idx;
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border p-2.5 text-[12.5px] leading-relaxed ${
                            isEvidence
                              ? "border-emerald-500/50 bg-[var(--success-soft)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              {seg.speaker} · {seg.accent}
                            </span>
                            <button
                              type="button"
                              onClick={() => playSegment(idx)}
                              className="flex cursor-pointer items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                            >
                              <IconVolume />
                              <span>{activeSegmentPlay === idx ? "Đang phát" : "Nghe"}</span>
                            </button>
                          </div>
                          <p className="text-[var(--ink-primary)]">{seg.textEn}</p>
                          {showTranscriptVi && (
                            <p className="mt-1 text-[11.5px] text-[var(--ink-secondary)]">
                              {seg.textVi}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Phải (7/12): 1 câu hỏi tập trung */}
          <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-7">
            {currentQ && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                      Câu {qIndex + 1} / {questions.length}
                    </span>
                    {!submitted && (
                      <button
                        type="button"
                        onClick={() => setHideQuestionMode((v) => !v)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-0.5 text-[11px] font-bold transition ${
                          hideQuestionMode
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-[var(--accent)]"
                        }`}
                      >
                        {hideQuestionMode
                          ? "🙈 Đang ẩn chữ câu hỏi"
                          : "🙈 Ẩn chữ câu hỏi (Thi nghe mù)"}
                      </button>
                    )}
                  </div>
                  {submitInfo ? (
                    <span
                      className="font-mono-num rounded bg-[var(--success-soft)] px-2.5 py-0.5 text-[12px] font-bold text-[var(--success)]"
                      title={
                        submitInfo.countedInEstimate
                          ? "Lần nghe đầu ở chế độ thi → đã tính vào điểm Listening ước tính"
                          : "Không tính vào điểm ước tính (bài đã nghe trước đây hoặc chế độ Luyện tập)"
                      }
                    >
                      Đúng {submitInfo.correctCount}/{submitInfo.totalCount} ·{" "}
                      {submitInfo.scoreFormatted ?? submitInfo.scoreVstep.toFixed(1)}
                      {submitInfo.countedInEstimate ? " · tính điểm" : " · ôn luyện"}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Space phát/dừng · 1–4 chọn đáp án
                    </span>
                  )}
                </div>

                <div className="thin-scroll my-3 flex-1 space-y-3 overflow-y-auto pr-1">
                  {!submitted && hideQuestionMode && isPlaying ? (
                    <div className="my-auto rounded-xl border border-dashed border-[var(--accent)]/45 bg-[var(--accent-soft)]/35 p-6 text-center">
                      <div className="text-[14px] font-bold text-[var(--ink-primary)]">
                        🎧 Băng đang phát — Toàn bộ câu hỏi & đáp án đang ẩn để bạn tập trung nghe 100%!
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                        Ngay khi băng chạy xong lượt này, bạn có thể bấm loa nghe câu hỏi và chọn đáp án.
                      </p>
                    </div>
                  ) : (
                    <>
                      {!submitted && hideQuestionMode ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/45 p-3">
                          <span className="text-[13px] font-semibold text-[var(--ink-primary)]">
                            🙈 Câu hỏi {qIndex + 1} đang ẩn chữ — Nghe câu hỏi bằng tai:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void playNeuralSpeech(currentQ.prompt, {
                                accent: "UK",
                                gender: "female",
                                toggleIfSame: true,
                              })
                            }
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12px] font-bold text-white"
                          >
                            <IconVolume />
                            <span>Nghe đọc câu hỏi {qIndex + 1}</span>
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-[15px] leading-snug font-semibold text-[var(--ink-primary)]">
                          {currentQ.prompt}
                        </h3>
                      )}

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
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-[13px] transition ${style}`}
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
                  </>
                  )}

                  {submitted && (
                    <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                      {currentQ.paraphrase && (
                        <div className="rounded bg-[var(--accent-soft)] px-2.5 py-1.5 text-[12px]">
                          <span className="font-semibold text-[var(--accent)]">
                            Paraphrase trong băng:{" "}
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
                          skill: "listening",
                        }}
                      />
                    </div>
                  )}
                </div>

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
                    {questions.map((q, idx) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setQIndex(idx)}
                        className={`h-2.5 w-2.5 cursor-pointer rounded-full transition ${
                          submitted && answers[q.id] === q.correctIndex
                            ? "bg-[var(--success)]"
                            : submitted && answers[q.id] !== q.correctIndex
                              ? "bg-[var(--danger)]"
                              : idx === qIndex
                                ? "scale-125 bg-[var(--accent)]"
                                : answers[q.id] !== undefined
                                  ? "bg-[var(--ink-secondary)]"
                                  : "bg-[var(--border-strong)]"
                        }`}
                      />
                    ))}
                  </div>

                  {!submitted ? (
                    qIndex < questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setQIndex((i) => Math.min(questions.length - 1, i + 1))}
                        className="cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white"
                      >
                        Câu sau →
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={answeredCount < questions.length || submitting}
                        onClick={handleSubmitQuiz}
                        className="cursor-pointer rounded-md bg-[var(--success)] px-3.5 py-1 text-[12px] font-semibold text-white disabled:opacity-40"
                      >
                        {submitting ? "Đang chấm..." : "Nộp bài"}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchMode("dictation")}
                      className="cursor-pointer rounded-md bg-[var(--gold)] px-3 py-1 text-[12px] font-semibold text-white"
                    >
                      Chuyển Nghe chép ngắn →
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ 3: NGHE ĐIỀN 3 TỪ KHÓA NHANH (CLOZE) HOẶC CHÉP CẢ CÂU */}
      {mode === "dictation" && currentDictSeg && (
        <div className="flex min-h-0 flex-1 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded bg-[var(--gold-soft)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--gold)]">
                Câu {dictPos + 1} / {dictationIndices.length}
              </span>
              <span className="font-mono-num rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                {currentDictSeg.speaker} · {currentDictSeg.accent}
              </span>

              <div className="ml-1 flex rounded-lg bg-[var(--bg-subtle)] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setDictSubMode("cloze")}
                  className={`cursor-pointer rounded-md px-2.5 py-0.5 font-semibold ${
                    dictSubMode === "cloze"
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  Điền 3 từ khóa (Nhanh)
                </button>
                <button
                  type="button"
                  onClick={() => setDictSubMode("full")}
                  className={`cursor-pointer rounded-md px-2.5 py-0.5 font-semibold ${
                    dictSubMode === "full"
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  Chép cả câu
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {([0.85, 1.0] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPlaybackRate(r)}
                  className={`font-mono-num cursor-pointer rounded px-2 py-1 text-[11.5px] font-semibold ${
                    playbackRate === r
                      ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {r}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => playSegment(currentDictSegIdx)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90"
              >
                <IconPlay />
                <span>{activeSegmentPlay === currentDictSegIdx ? "Đang phát..." : "Nghe câu"}</span>
              </button>
            </div>
          </div>

          <div className="my-auto space-y-3 py-3">
            {dictSubMode === "cloze" ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[15.5px] leading-[2.2] text-[var(--ink-primary)]">
                  {currentDictSeg.textEn.split(/\s+/).map((word, wIdx) => {
                    if (!clozeTargetIndices.includes(wIdx)) {
                      return <span key={wIdx}>{word} </span>;
                    }
                    const punct = word.match(/[.,!?;:]+$/)?.[0] ?? "";
                    const cleanTarget = cleanToken(word);
                    const typedVal = clozeInputs[wIdx] ?? "";
                    const isRight = clozeChecked && cleanToken(typedVal) === cleanTarget;
                    const isWrong = clozeChecked && !isRight;

                    return (
                      <span key={wIdx} className="mr-1 inline-flex items-baseline">
                        <input
                          type="text"
                          value={typedVal}
                          disabled={clozeChecked}
                          placeholder={`${cleanTarget[0]}...`}
                          onChange={(e) =>
                            setClozeInputs((prev) => ({ ...prev, [wIdx]: e.target.value }))
                          }
                          spellCheck={false}
                          className={`w-28 rounded-md border px-2 py-0.5 text-[14.5px] font-semibold outline-none ${
                            isRight
                              ? "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)]"
                              : isWrong
                                ? "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]"
                                : "border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                          }`}
                        />
                        {clozeChecked && isWrong && (
                          <span className="ml-1 text-[12.5px] font-bold text-[var(--success)]">
                            ({word.replace(/[.,!?;:]+$/, "")})
                          </span>
                        )}
                        {punct}{" "}
                      </span>
                    );
                  })}
                </div>

                {clozeChecked && (
                  <div className="rounded-lg bg-[var(--bg-subtle)] px-3.5 py-2 text-[12.5px] text-[var(--ink-secondary)]">
                    Dịch nghĩa: {currentDictSeg.textVi}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  {!clozeChecked ? (
                    <button
                      type="button"
                      onClick={() => setClozeChecked(true)}
                      className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      Kiểm tra từ khóa
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setClozeChecked(false);
                        setClozeInputs({});
                      }}
                      className="cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-[12px] font-medium"
                    >
                      Làm lại câu này
                    </button>
                  )}
                </div>
              </div>
            ) : (
            <>
            <form onSubmit={handleCheckDictation} className="space-y-2.5">
              <textarea
                rows={3}
                value={dictInput}
                disabled={dictChecked}
                onChange={(e) => setDictInput(e.target.value)}
                placeholder="Bấm 'Nghe câu này' rồi gõ lại nguyên văn câu tiếng Anh bạn nghe được..."
                spellCheck={false}
                className="w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-[14.5px] leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-75"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={dictChecked}
                  onClick={handleHintNextWord}
                  className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40"
                >
                  Gợi ý 1 từ tiếp theo
                </button>

                {!dictChecked ? (
                  <button
                    type="submit"
                    disabled={!dictInput.trim()}
                    className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
                  >
                    Kiểm tra chính tả
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDictChecked(false);
                      setDictInput("");
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    Chép lại câu này
                  </button>
                )}
              </div>
            </form>

            {dictComparison && (
              <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Độ chính xác:{" "}
                    <strong className="font-mono-num text-[var(--success)]">
                      {dictComparison.accuracy}%
                    </strong>
                  </span>
                  {dictComparison.slips > 0 ? (
                    <span className="rounded bg-[var(--gold-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--gold)]">
                      Chú ý: thiếu/lệch {dictComparison.slips} âm đuôi (-s / -ed)
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-[var(--success)]">
                      Bắt âm đuôi rất tốt!
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 text-[13.5px]">
                  {dictComparison.tokens.map((t, idx) => (
                    <span
                      key={idx}
                      title={t.typed ? `Bạn gõ: ${t.typed}` : "Bạn bỏ sót từ này"}
                      className={`rounded px-1.5 py-0.5 font-medium ${
                        t.ok
                          ? "bg-[var(--success-soft)] text-[var(--success)]"
                          : t.slip
                            ? "bg-[var(--gold-soft)] text-[var(--gold)] ring-1 ring-amber-500/40"
                            : "bg-[var(--danger-soft)] text-[var(--danger)]"
                      }`}
                    >
                      {t.expected}
                    </span>
                  ))}
                </div>

                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Nghĩa VI: {currentDictSeg.textVi}
                </p>
              </div>
            )}
            </>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5">
            <button
              type="button"
              disabled={dictPos === 0}
              onClick={() => {
                setDictPos((p) => Math.max(0, p - 1));
                setDictInput("");
                setDictChecked(false);
                setClozeInputs({});
                setClozeChecked(false);
              }}
              className="cursor-pointer rounded-md border border-[var(--border-hairline)] px-3 py-1 text-[12px] font-medium text-[var(--ink-secondary)] disabled:opacity-35"
            >
              ← Câu trước
            </button>

            {dictPos < dictationIndices.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setDictPos((p) => Math.min(dictationIndices.length - 1, p + 1));
                  setDictInput("");
                  setDictChecked(false);
                  setClozeInputs({});
                  setClozeChecked(false);
                }}
                className="cursor-pointer rounded-md bg-[var(--accent)] px-3.5 py-1 text-[12px] font-semibold text-white"
              >
                Câu tiếp theo →
              </button>
            ) : (
              <button
                type="button"
                disabled={dictSaved || Object.keys(dictScores).length === 0}
                onClick={handleSaveDictationSession}
                className="cursor-pointer rounded-md bg-[var(--success)] px-3.5 py-1 text-[12px] font-semibold text-white disabled:opacity-40"
              >
                {dictSaved ? "Đã ghi nhận Dictation (+5p)" : "Hoàn thành Dictation (+5p)"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
