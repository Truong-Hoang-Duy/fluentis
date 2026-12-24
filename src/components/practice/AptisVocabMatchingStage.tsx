import { useEffect, useRef, useState } from "react";
import { api, type VocabMatchingSet } from "../../lib/api";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
} from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconTranslate, IconVolume } from "../common/Icons";
import { ClickableEnglishText } from "../common/WordLookup";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";
import { Button, Dropdown, SegmentedControl } from "../ui/Primitives";

interface MatchingResultReport {
  correctCount: number;
  totalCount: number;
  scoreFormatted: string;
  cefrLevel: string | null;
  savedMistakesCount: number;
  firstAttempt: boolean;
  countedInEstimate: boolean;
}

interface AptisVocabMatchingStageProps {
  exerciseId: string;
  sets: VocabMatchingSet[];
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
  /** Bộ mở sẵn (bộ chưa làm đầu tiên) */
  initialSetIdx?: number;
  /** Tên các bộ đã làm (để đánh dấu "đã làm" và cảnh báo khi làm lại) */
  attemptedSetTitles?: string[];
  /** Tổng số bộ nối từ chưa làm còn lại trên toàn bộ gói */
  freshSetsTotal?: number;
  /** Có gói nối từ khác còn bộ chưa làm hay không */
  hasNextFreshExercise?: boolean;
  /** Chuyển sang gói nối từ tiếp theo khi đã xong hết Task trong gói hiện tại */
  onNextExercise?: () => void;
}

export function AptisVocabMatchingStage({
  exerciseId,
  sets,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
  initialSetIdx = 0,
  attemptedSetTitles = [],
  freshSetsTotal,
  hasNextFreshExercise = false,
  onNextExercise,
}: AptisVocabMatchingStageProps) {
  const [setIdx, setSetIdx] = useState(
    Math.min(Math.max(0, initialSetIdx), Math.max(0, sets.length - 1))
  );
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<MatchingResultReport | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [revealedPrompts, setRevealedPrompts] = useState<Set<string>>(() => new Set());
  const [revealedWords, setRevealedWords] = useState<Set<string>>(() => new Set());
  const [showAllWordMeanings, setShowAllWordMeanings] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement | null>(null);

  const activeSet = sets[setIdx] ?? sets[0];
  const activeSetId = activeSet?.id ?? "";
  const activeSetTitle = activeSet?.taskTitle ?? "";
  const activeWordBankKey = (activeSet?.wordBank ?? []).join("|");

  useEffect(() => {
    if (!activeSetTitle) return;
    const words = activeWordBankKey ? activeWordBankKey.split("|") : [];
    onContextChange(
      `Từ vựng nối từ · ${activeSetTitle}`,
      `Tôi đang luyện bài nối từ chuẩn Aptis "${activeSetTitle}" (10 phương án: ${words.join(", ")}). Hãy chỉ cho tôi mẹo loại trừ đáp án nhiễu và cách nhớ nhanh các cặp từ này.`
    );
    if (words.length > 0) {
      void preloadNeuralSpeech(words, {
        accent: getSavedAccentMode(),
        gender: "female",
      });
    }
  }, [exerciseId, activeSetId, activeSetTitle, activeWordBankKey, onContextChange]);

  if (!activeSet) return null;

  const resetCurrentAttempt = () => {
    setChoices({});
    setChecked(false);
    setResult(null);
    setSubmitError(null);
    setRevealedPrompts(new Set());
    setRevealedWords(new Set());
    setShowAllWordMeanings(false);
    setStartedAt(Date.now());
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const switchSet = (idx: number) => {
    setSetIdx(idx);
    setChoices({});
    setChecked(false);
    setResult(null);
    setSubmitError(null);
    setRevealedPrompts(new Set());
    setRevealedWords(new Set());
    setShowAllWordMeanings(false);
    setStartedAt(Date.now());
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const togglePromptVi = (pairId: string) => {
    setRevealedPrompts((prev) => {
      const next = new Set(prev);
      if (next.has(pairId)) next.delete(pairId);
      else next.add(pairId);
      return next;
    });
  };

  const toggleWordVi = (word: string) => {
    setRevealedWords((prev) => {
      const next = new Set(prev);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  };

  const wordBankVi = activeSet.wordBankVi ?? {};
  const wordBankIpa = activeSet.wordBankIpa ?? {};
  const hasAnyWordMeaning = activeSet.wordBank.some((w) => Boolean(wordBankVi[w]));

  const selectedWordsSet = new Set(Object.values(choices).filter(Boolean));
  const correctWordsSet = new Set(
    activeSet.pairs.map((p) => p.correctWord.trim().toLowerCase())
  );
  const filledCount = activeSet.pairs.filter((p) => Boolean(choices[p.id])).length;
  const allFilled = filledCount === activeSet.pairs.length;
  const isCurrentSetAlreadyDone = attemptedSetTitles.includes(activeSet.taskTitle);

  const nextFreshInCurrentEx = sets.findIndex(
    (s, idx) => idx !== setIdx && !attemptedSetTitles.includes(s.taskTitle)
  );

  const handleGoNext = () => {
    if (nextFreshInCurrentEx >= 0) {
      switchSet(nextFreshInCurrentEx);
      return;
    }
    if (hasNextFreshExercise && onNextExercise) {
      onNextExercise();
      return;
    }
    if (sets.length > 1) {
      switchSet((setIdx + 1) % sets.length);
      return;
    }
    onNextExercise?.();
  };

  const nextButtonLabel =
    nextFreshInCurrentEx >= 0
      ? "Sang Task tiếp theo →"
      : hasNextFreshExercise && onNextExercise
        ? "Sang bộ mới tiếp theo →"
        : sets.length > 1
          ? "Sang Task tiếp theo →"
          : "Sang gói khác →";

  const handleCheckAndSubmit = async () => {
    if (submitting || checked || !allFilled) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      let correctCount = 0;
      const missedPairs: Array<{
        prompt: string;
        correctWord: string;
        explainEn: string;
        explainVi: string;
      }> = [];

      for (const pair of activeSet.pairs) {
        const picked = (choices[pair.id] ?? "").trim();
        const expected = pair.correctWord.trim();
        if (picked.toLowerCase() === expected.toLowerCase()) {
          correctCount += 1;
        } else {
          missedPairs.push({
            prompt: pair.prompt,
            correctWord: pair.correctWord,
            explainEn: pair.explainEn ?? "",
            explainVi: pair.explainVi ?? "",
          });
        }
      }

      const res = await api.completeVocabMatching({
        exerciseId,
        taskTitle: activeSet.taskTitle,
        correctCount,
        totalCount: activeSet.pairs.length,
        missedPairs,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      });

      setChecked(true);
      setResult({
        correctCount,
        totalCount: activeSet.pairs.length,
        scoreFormatted: res.scoreFormatted,
        cefrLevel: res.cefrLevel,
        savedMistakesCount: res.savedMistakesCount,
        firstAttempt: res.firstAttempt,
        countedInEstimate: res.countedInEstimate,
      });
      listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      onProgressUpdated();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Không thể gửi bài chấm điểm lúc này. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const accuracyRatio =
    result && result.totalCount > 0 ? result.correctCount / result.totalCount : 0;
  const resultToneCls =
    accuracyRatio >= 0.8
      ? "border-emerald-500/40 bg-[var(--success-soft)]/70 text-[var(--success)]"
      : accuracyRatio >= 0.6
        ? "border-amber-500/40 bg-[var(--gold-soft)]/70 text-[var(--gold)]"
        : "border-red-500/40 bg-[var(--danger-soft)]/70 text-[var(--danger)]";

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
      {/* Trái (8/12): Bảng 5 câu nối với Custom Popover Dropdown 10 phương án */}
      <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)]">
              {activeSet.taskTitle}
            </h2>
            <p className="text-[12px] text-[var(--ink-muted)]">{activeSet.instructionVi}</p>
          </div>

          <SegmentedControl
            size="sm"
            value={String(setIdx)}
            onChange={(val) => switchSet(Number(val))}
            items={sets.map((s, idx) => ({
              id: String(idx),
              label: `Task ${idx + 1}${attemptedSetTitles.includes(s.taskTitle) ? " ✓" : ""}`,
            }))}
          />
        </div>

        {/* Cảnh báo khi mở lại Task đã làm trước đây (chỉ hiện trước khi nộp) */}
        {!checked && isCurrentSetAlreadyDone && (
          <div className="mt-2.5 shrink-0 rounded-xl bg-[var(--gold-soft)] px-3 py-1.5 text-[11.5px] text-[var(--gold)]">
            {freshSetsTotal === 0
              ? "Đã hết bộ nối từ mới — đang mở lại bộ cũ (chỉ để ôn, không tính vào điểm ước tính). Nhờ Antigravity tạo thêm bộ matchingSets mới."
              : "Task này bạn đã làm trước đây — làm lại chỉ để ôn, không tính vào điểm ước tính."}
          </div>
        )}

        {/* Báo cáo điểm ngay sau khi chấm */}
        {checked && result && (
          <div
            className={`mt-2.5 shrink-0 rounded-xl border px-3.5 py-2.5 ${resultToneCls}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold">
                <span>
                  Kết quả: Đúng {result.correctCount}/{result.totalCount} câu
                </span>
                <span className="font-mono-num rounded-md bg-[var(--bg-surface)]/80 px-2 py-0.5 text-[12px] font-bold">
                  Quy đổi {result.scoreFormatted}
                </span>
              </div>
              <span className="text-[11.5px] font-semibold opacity-90">
                {result.savedMistakesCount > 0
                  ? `Đã lưu ${result.savedMistakesCount} từ nhầm vào Kho FSRS`
                  : "Chính xác tuyệt đối — không có lỗi"}
              </span>
            </div>
            <div className="mt-1 text-[11.5px] text-[var(--ink-secondary)]">
              {result.countedInEstimate
                ? "Đã cập nhật vào điểm Core ước tính (lần làm đầu). Xem giải thích chi tiết từng câu bên dưới."
                : "Bộ đã làm trước đây — chỉ để ôn tập, không tính lại vào điểm Core ước tính."}
            </div>
          </div>
        )}

        {/* Thông báo lỗi nếu API thất bại */}
        {submitError && (
          <div className="mt-2.5 shrink-0 rounded-xl border border-red-500/40 bg-[var(--danger-soft)] px-3.5 py-2 text-[12px] font-medium text-[var(--danger)]">
            Không thể chấm điểm: {submitError}
          </div>
        )}

        <div
          ref={listRef}
          className="thin-scroll my-3 flex-1 space-y-2.5 pr-1 lg:overflow-y-auto"
        >
          {activeSet.pairs.map((pair, idx) => {
            const picked = choices[pair.id] ?? "";
            const isRight =
              checked &&
              picked.trim().toLowerCase() === pair.correctWord.trim().toLowerCase();
            const isWrong = checked && !isRight;

            const dropdownOptions = activeSet.wordBank.map((word) => {
              const takenElsewhere = selectedWordsSet.has(word) && picked !== word;
              return {
                value: word,
                label: word,
                hint: takenElsewhere ? "đã dùng" : undefined,
                muted: takenElsewhere,
              };
            });

            const isPromptViShown = revealedPrompts.has(pair.id);

            return (
              <div
                key={pair.id}
                className={`rounded-xl border p-3.5 transition ${
                  isRight
                    ? "border-emerald-500/50 bg-[var(--success-soft)]/50"
                    : isWrong
                      ? "border-red-500/50 bg-[var(--danger-soft)]/50"
                      : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                }`}
              >
                <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-[var(--ink-primary)]">
                      <span>
                        <span className="font-mono-num mr-2 font-bold text-[var(--accent)]">
                          {idx + 1}.
                        </span>
                        <ClickableEnglishText
                          text={pair.prompt}
                          sourceExerciseId={exerciseId}
                          sourceTitle={activeSet.taskTitle}
                          skill="vocab"
                        />
                      </span>
                      {!checked && pair.promptVi && (
                        <button
                          type="button"
                          onClick={() => togglePromptVi(pair.id)}
                          aria-label={isPromptViShown ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                          title={isPromptViShown ? "Ẩn dịch tiếng Việt" : "Dịch tiếng Việt"}
                          className={`cursor-pointer rounded-md border p-1 transition ${
                            isPromptViShown
                              ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                          }`}
                        >
                          <IconTranslate className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {!checked && isPromptViShown && pair.promptVi && (
                      <div className="mt-1.5 rounded-lg bg-[var(--bg-subtle)]/80 px-2.5 py-1 text-[12px] text-[var(--ink-secondary)]">
                        <span className="font-semibold text-[var(--accent)]">Dịch: </span>
                        {pair.promptVi}
                      </div>
                    )}
                  </div>

                  <Dropdown
                    className="w-full shrink-0 sm:w-52"
                    align="right"
                    disabled={checked}
                    value={picked}
                    placeholder="Chọn 1 / 10 từ..."
                    status={checked ? (isRight ? "correct" : "wrong") : "default"}
                    options={dropdownOptions}
                    onChange={(nextVal) =>
                      setChoices((prev) => ({ ...prev, [pair.id]: nextVal }))
                    }
                  />
                </div>

                {checked && (
                  <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 text-[12px]">
                    {isRight ? (
                      <div className="mb-1 font-bold text-[var(--success)]">
                        ✓ Chính xác: {pair.correctWord}
                        {wordBankIpa[pair.correctWord] && (
                          <span className="font-mono-num ml-1.5 font-normal text-[var(--ink-secondary)]">
                            {wordBankIpa[pair.correctWord]}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold">
                        <span className="text-[var(--danger)]">✗ Bạn chọn: {picked}</span>
                        <span className="text-[var(--success)]">
                          ✓ Đáp án chuẩn: {pair.correctWord}
                          {wordBankIpa[pair.correctWord] && (
                            <span className="font-mono-num ml-1.5 font-normal text-[var(--ink-secondary)]">
                              {wordBankIpa[pair.correctWord]}
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                    <DualLangText
                      en={pair.explainEn}
                      vi={pair.explainVi}
                      defaultLang={explainDefaultLang}
                      compact
                    />
                    <div className="mt-2">
                      <QuestionDocLinkBar
                        compact
                        input={{
                          prompt: pair.prompt,
                          answer: pair.correctWord,
                          explainEn: pair.explainEn,
                          explainVi: pair.explainVi,
                          skill: "vocab",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
            {checked
              ? "Xem lại giải thích chi tiết từng câu ở trên, hoặc làm lại / chuyển sang bộ tiếp theo."
              : allFilled
                ? `Đã chọn đủ ${filledCount}/${activeSet.pairs.length} cặp — bấm Chấm điểm để xem kết quả và giải thích.`
                : `Đã chọn ${filledCount}/${activeSet.pairs.length} cặp · Mẹo: Nối những cặp chắc chắn 100% trước để loại dần từ nhiễu.`}
          </span>

          <div className="flex shrink-0 items-center gap-2">
            {checked ? (
              <>
                <Button variant="secondary" size="sm" onClick={resetCurrentAttempt}>
                  Làm lại bộ này
                </Button>
                {(sets.length > 1 || onNextExercise) && (
                  <Button variant="primary" size="sm" onClick={handleGoNext}>
                    {nextButtonLabel}
                  </Button>
                )}
              </>
            ) : (
              <Button
                variant="success"
                size="sm"
                disabled={!allFilled || submitting}
                onClick={() => void handleCheckAndSubmit()}
              >
                {submitting ? "Đang chấm..." : "Chấm điểm Matching"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Phải (4/12): Ngân hàng 10 từ bấm nghe phát âm + bấm VI xem nghĩa tiếng Việt */}
      <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-4">
        <div className="min-h-0 flex-1 overflow-y-auto thin-scroll">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                Ngân hàng 10 từ (Nghe giọng UK)
              </h3>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                Bấm từ để nghe phát âm · Bấm biểu tượng dịch nếu chưa biết nghĩa.
              </p>
            </div>
            {hasAnyWordMeaning && (
              <button
                type="button"
                onClick={() => setShowAllWordMeanings((v) => !v)}
                aria-label={showAllWordMeanings ? "Ẩn nghĩa tiếng Việt" : "Xem nghĩa tiếng Việt tất cả"}
                title={showAllWordMeanings ? "Ẩn nghĩa tiếng Việt" : "Xem nghĩa tiếng Việt tất cả"}
                className={`shrink-0 cursor-pointer rounded-md border p-1.5 transition ${
                  showAllWordMeanings
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                }`}
              >
                <IconTranslate className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {activeSet.wordBank.map((word) => {
              const used = selectedWordsSet.has(word);
              const isCorrectTarget =
                checked && correctWordsSet.has(word.trim().toLowerCase());
              const meaningVi = wordBankVi[word];
              const ipa = wordBankIpa[word];
              const isMeaningOpen =
                Boolean(meaningVi) && (showAllWordMeanings || revealedWords.has(word));
              return (
                <div
                  key={word}
                  className={`rounded-xl border px-2.5 py-2 transition ${
                    isCorrectTarget
                      ? "border-emerald-500/50 bg-[var(--success-soft)]/70 text-[var(--success)]"
                      : used
                        ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-[var(--ink-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        void playNeuralSpeech(word, {
                          accent: getSavedAccentMode(),
                          gender: "female",
                          toggleIfSame: true,
                        })
                      }
                      className={`flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-[12.5px] font-semibold active:scale-[0.98] ${
                        used && !isCorrectTarget ? "line-through opacity-75" : ""
                      }`}
                      title={
                        isCorrectTarget
                          ? "Đáp án đúng trong bộ này · Bấm để nghe phát âm"
                          : "Nghe phát âm chuẩn Anh-Anh"
                      }
                    >
                      <span className="truncate">
                        {isCorrectTarget ? `✓ ${word}` : word}
                      </span>
                      <IconVolume className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    </button>

                    {meaningVi && (
                      <button
                        type="button"
                        onClick={() => toggleWordVi(word)}
                        aria-label={isMeaningOpen ? "Ẩn nghĩa tiếng Việt" : "Xem nghĩa tiếng Việt"}
                        title={isMeaningOpen ? "Ẩn nghĩa tiếng Việt" : "Xem nghĩa tiếng Việt"}
                        className={`shrink-0 cursor-pointer rounded p-1 transition ${
                          isMeaningOpen
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--accent)]"
                        }`}
                      >
                        <IconTranslate className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {ipa && (
                    <div className="font-mono-num mt-0.5 truncate text-[10.5px] font-normal text-[var(--ink-muted)]">
                      {ipa}
                    </div>
                  )}

                  {isMeaningOpen && (
                    <div className="mt-1 border-t border-[var(--border-hairline)]/70 pt-1 text-[11px] font-normal leading-snug text-[var(--ink-secondary)]">
                      {meaningVi}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 shrink-0 rounded-xl bg-[var(--bg-subtle)]/80 p-3 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
          <strong>Mẹo nhớ nhanh:</strong> Mỗi từ nối nhầm ở đây tự động lưu vào <strong>Kho FSRS</strong> để buổi tối ôn lại trước khi ngủ.
        </div>
      </div>
    </div>
  );
}
