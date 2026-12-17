import { useEffect, useState } from "react";
import { api, type VocabMatchingSet } from "../../lib/api";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
} from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconVolume } from "../common/Icons";
import { Button, Dropdown, SegmentedControl } from "../ui/Primitives";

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
}

export function AptisVocabMatchingStage({
  exerciseId,
  sets,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
  initialSetIdx = 0,
  attemptedSetTitles = [],
}: AptisVocabMatchingStageProps) {
  const [setIdx, setSetIdx] = useState(
    Math.min(Math.max(0, initialSetIdx), Math.max(0, sets.length - 1))
  );
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const activeSet = sets[setIdx] ?? sets[0];

  useEffect(() => {
    if (!activeSet) return;
    onContextChange(
      `Aptis Core Vocab · ${activeSet.taskTitle}`,
      `Tôi đang luyện bài nối từ chuẩn Aptis "${activeSet.taskTitle}" (10 phương án: ${activeSet.wordBank.join(", ")}). Hãy chỉ cho tôi mẹo loại trừ đáp án nhiễu và cách nhớ nhanh các cặp từ này.`
    );
    void preloadNeuralSpeech(activeSet.wordBank, {
      accent: getSavedAccentMode(),
      gender: "female",
    });
  }, [activeSet, onContextChange]);

  if (!activeSet) return null;

  const switchSet = (idx: number) => {
    setSetIdx(idx);
    setChoices({});
    setChecked(false);
    setResultMsg(null);
    setStartedAt(Date.now());
  };

  const selectedWordsSet = new Set(Object.values(choices).filter(Boolean));
  const allFilled = activeSet.pairs.every((p) => Boolean(choices[p.id]));

  const handleCheckAndSubmit = async () => {
    if (submitting || checked) return;
    setSubmitting(true);
    try {
      let correctCount = 0;
      const missedPairs: Array<{
        prompt: string;
        correctWord: string;
        explainEn: string;
        explainVi: string;
      }> = [];

      for (const pair of activeSet.pairs) {
        if (choices[pair.id] === pair.correctWord) {
          correctCount += 1;
        } else {
          missedPairs.push({
            prompt: pair.prompt,
            correctWord: pair.correctWord,
            explainEn: pair.explainEn,
            explainVi: pair.explainVi,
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
      setResultMsg(
        `Đúng ${correctCount}/${activeSet.pairs.length} · Quy đổi ${res.scoreFormatted}${
          res.savedMistakesCount > 0
            ? ` · Đã lưu ${res.savedMistakesCount} từ nhầm vào Kho FSRS`
            : ""
        }${
          res.countedInEstimate
            ? " · Đã tính vào điểm Core ước tính (lần làm đầu)"
            : " · Bộ đã làm trước đây — chỉ để ôn, không tính vào điểm ước tính"
        }`
      );
      onProgressUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
      {/* Trái (8/12): Bảng 5 câu nối với Custom Popover Dropdown 10 phương án */}
      <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div>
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

        <div className="thin-scroll my-3 flex-1 space-y-2.5 pr-1 lg:overflow-y-auto">
          {activeSet.pairs.map((pair, idx) => {
            const picked = choices[pair.id] ?? "";
            const isRight = checked && picked === pair.correctWord;
            const isWrong = checked && picked !== pair.correctWord;

            const dropdownOptions = activeSet.wordBank.map((word) => {
              const takenElsewhere = selectedWordsSet.has(word) && picked !== word;
              return {
                value: word,
                label: word,
                hint: takenElsewhere ? "đã dùng" : undefined,
                muted: takenElsewhere,
              };
            });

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
                  <div className="min-w-0 flex-1 text-[13.5px] font-medium text-[var(--ink-primary)]">
                    <span className="font-mono-num mr-2 font-bold text-[var(--accent)]">
                      {idx + 1}.
                    </span>
                    {pair.prompt}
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
                    {isWrong && (
                      <div className="mb-1 font-bold text-[var(--success)]">
                        ✓ Đáp án chuẩn: {pair.correctWord}
                      </div>
                    )}
                    <DualLangText
                      en={pair.explainEn}
                      vi={pair.explainVi}
                      defaultLang={explainDefaultLang}
                      compact
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
            {resultMsg ?? "Mẹo: Nối những cặp chắc chắn 100% trước để loại dần từ nhiễu."}
          </span>

          <div className="flex shrink-0 items-center gap-2">
            {checked ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => switchSet((setIdx + 1) % sets.length)}
              >
                Sang Task tiếp theo →
              </Button>
            ) : (
              <Button
                variant="success"
                size="sm"
                disabled={!allFilled || submitting}
                onClick={handleCheckAndSubmit}
              >
                {submitting ? "Đang chấm..." : "Chấm điểm Matching"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Phải (4/12): Ngân hàng 10 từ bấm nghe phát âm */}
      <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-4">
        <div>
          <h3 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
            Ngân hàng 10 từ (Nghe giọng UK)
          </h3>
          <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
            Bấm vào bất kỳ từ nào để nghe phát âm chuẩn Anh-Anh và khắc sâu mặt chữ.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {activeSet.wordBank.map((word) => {
              const used = selectedWordsSet.has(word);
              return (
                <button
                  key={word}
                  type="button"
                  onClick={() =>
                    void playNeuralSpeech(word, {
                      accent: getSavedAccentMode(),
                      gender: "female",
                      toggleIfSame: true,
                    })
                  }
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-[12.5px] font-semibold transition active:scale-[0.98] ${
                    used
                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] line-through opacity-75"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-[var(--ink-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  }`}
                  title="Nghe phát âm Neural UK"
                >
                  <span className="truncate">{word}</span>
                  <IconVolume className="shrink-0 opacity-75" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-[var(--bg-subtle)]/80 p-3 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
          <strong>Chiến thuật phao B2:</strong> Mỗi từ nối nhầm ở đây tự động lưu vào <strong>Kho FSRS</strong> để buổi tối ôn lại trước khi ngủ.
        </div>
      </div>
    </div>
  );
}
