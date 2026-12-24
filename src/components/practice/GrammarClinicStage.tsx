import { useEffect, useMemo, useState } from "react";
import { api, type GrammarDrillItem } from "../../lib/api";
import { GRAMMAR_TAXONOMY } from "../../lib/grammar";
import type { GrammarCode } from "../../types/vstep";
import { DualLangText } from "../common/DualLangText";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";

interface GrammarClinicStageProps {
  exerciseId: string;
  exerciseTitle: string;
  drills: GrammarDrillItem[];
  explainDefaultLang: "en" | "vi";
  onInspectGrammar: (code: GrammarCode) => void;
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

type DrillMode = "tap_bug" | "rewrite";

function normalizeSentence(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .toLowerCase();
}

export function GrammarClinicStage({
  exerciseId,
  exerciseTitle,
  drills,
  explainDefaultLang,
  onInspectGrammar,
  onProgressUpdated,
  onContextChange,
}: GrammarClinicStageProps) {
  const [index, setIndex] = useState(0);
  // Trộn ngẫu nhiên 2 chế độ (Bắt từ sai & Tự gõ lại câu) cho từng câu khi vào bài
  const initialModes = useMemo<DrillMode[]>(
    () => drills.map((_, idx) => ((idx + Math.floor(Math.random() * 2)) % 2 === 0 ? "tap_bug" : "rewrite")),
    [drills]
  );
  const [modes, setModes] = useState<DrillMode[]>(initialModes);
  const [tappedTokenIdx, setTappedTokenIdx] = useState<number | null>(null);
  const [selectedFixIdx, setSelectedFixIdx] = useState<number | null>(null);
  const [rewriteInput, setRewriteInput] = useState("");
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [submittedDrill, setSubmittedDrill] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());

  useEffect(() => {
    setModes(initialModes);
  }, [initialModes]);

  const drill = drills[index];
  const currentMode = modes[index] ?? "tap_bug";

  useEffect(() => {
    if (!drill) return;
    onContextChange(
      `Ngữ pháp ${drill.code} · Câu ${index + 1}/${drills.length}`,
      `Giải thích giúp tôi lỗi ngữ pháp ${drill.code} trong câu: "${drill.wrong}" -> "${drill.fixed}" và cho thêm 2 câu luyện tương tự.`
    );
  }, [drill, drills.length, index, onContextChange]);

  if (!drill) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Chưa có câu luyện ngữ pháp cho bộ bài này.
      </div>
    );
  }

  const tokens = drill.wrong.split(" ");
  const bugClean = drill.bugToken.toLowerCase();
  const isBugFound =
    tappedTokenIdx !== null &&
    tokens[tappedTokenIdx].replace(/[.,!?;:]/g, "").toLowerCase() === bugClean;

  const isAnswered = results[drill.id] !== undefined;
  const isCurrentCorrect = results[drill.id] === true;
  const ruleDef = GRAMMAR_TAXONOMY[drill.code as GrammarCode];

  const handleToggleMode = () => {
    if (isAnswered) return;
    setModes((prev) => {
      const next = [...prev];
      next[index] = currentMode === "tap_bug" ? "rewrite" : "tap_bug";
      return next;
    });
    setTappedTokenIdx(null);
    setSelectedFixIdx(null);
    setRewriteInput("");
  };

  const handleChooseFix = (optIdx: number) => {
    if (isAnswered) return;
    setSelectedFixIdx(optIdx);
    const ok = optIdx === drill.correctOptionIndex;
    setResults((prev) => ({ ...prev, [drill.id]: ok }));
  };

  const handleCheckRewrite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewriteInput.trim() || isAnswered) return;
    const ok = normalizeSentence(rewriteInput) === normalizeSentence(drill.fixed);
    setResults((prev) => ({ ...prev, [drill.id]: ok }));
  };

  const goTo = (nextIdx: number) => {
    setIndex(nextIdx);
    setTappedTokenIdx(null);
    setSelectedFixIdx(null);
    setRewriteInput("");
  };

  const answeredCount = Object.keys(results).length;
  const correctCount = Object.values(results).filter(Boolean).length;

  const handleFinishSession = async () => {
    setSavingAll(true);
    try {
      const missedItems = drills
        .filter((d) => results[d.id] === false)
        .map((d) => ({
          code: d.code,
          wrong: d.wrong,
          fixed: d.fixed,
          explainEn: d.explainEn,
          explainVi: d.explainVi,
        }));

      const res = await api.completeGrammarDrill({
        exerciseId,
        kind: "clinic",
        correctCount,
        totalCount: drills.length,
        missedItems,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      });
      setSubmittedDrill(true);
      setSavedSummary(
        `Đã lưu kết quả ${correctCount}/${drills.length}${
          res.scoreFormatted ? ` (${res.scoreFormatted})` : ""
        }${
          res.loggedMistakes > 0 ? ` · đẩy ${res.loggedMistakes} lỗi vào Kho Luyện Lại FSRS` : ""
        }${res.firstAttempt ? "" : " · bài đã làm trước đây (ôn lại)"}.`
      );
      onProgressUpdated();
    } finally {
      setSavingAll(false);
    }
  };

  // Word-level diff cho chế độ Tự gõ câu
  const expectedWords = drill.fixed.split(" ");
  const userWords = rewriteInput.trim().split(/\s+/).filter(Boolean);

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 overflow-hidden">
      {/* Thanh trên */}
      <div className="flex shrink-0 items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--ink-primary)]">{exerciseTitle}</span>
          <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            Câu {index + 1} / {drills.length}
          </span>
          <button
            type="button"
            onClick={() => onInspectGrammar(drill.code as GrammarCode)}
            className="font-mono-num cursor-pointer rounded bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger)] hover:underline"
            title="Bấm xem lý thuyết chi tiết lỗi này"
          >
            {drill.code} · {ruleDef?.nameVi ?? "Ngữ pháp"}
          </button>
        </div>

        <button
          type="button"
          disabled={isAnswered}
          onClick={handleToggleMode}
          className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-45"
        >
          Chế độ: {currentMode === "tap_bug" ? "Bắt từ sai (đổi sang Gõ câu)" : "Tự gõ câu (đổi sang Bắt từ)"}
        </button>
      </div>

      {/* Khung luyện tập chính */}
      <div className="flex min-h-0 flex-1 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        {currentMode === "tap_bug" ? (
          <div className="my-auto space-y-4">
            <div className="text-[12px] font-medium text-[var(--ink-muted)]">
              Bước 1: Bấm trực tiếp vào <strong>từ bị sai ngữ pháp</strong> trong câu dưới đây:
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              {tokens.map((tok, tIdx) => {
                const clean = tok.replace(/[.,!?;:]/g, "").toLowerCase();
                const isSelected = tappedTokenIdx === tIdx;
                const isActualBug = clean === bugClean;
                let style =
                  "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent)]";

                if (isAnswered && isActualBug) {
                  style = "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-bold";
                } else if (isSelected && isActualBug) {
                  style = "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-bold";
                } else if (isSelected && !isActualBug) {
                  style = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                }

                return (
                  <button
                    key={`${tok}-${tIdx}`}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => setTappedTokenIdx(tIdx)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[15px] font-medium transition ${style}`}
                  >
                    {tok}
                  </button>
                );
              })}
            </div>

            {tappedTokenIdx !== null && !isBugFound && !isAnswered && (
              <p className="text-[12.5px] text-[var(--danger)]">
                Từ "{tokens[tappedTokenIdx]}" không phải lỗi chính — thử nhìn lại động từ / từ nối / giới từ nhé!
              </p>
            )}

            {(isBugFound || isAnswered) && (
              <div className="space-y-2">
                <div className="text-[12px] font-medium text-[var(--ink-muted)]">
                  Bước 2: Chọn cách sửa chuẩn cho từ <strong className="text-[var(--accent)]">"{drill.bugToken}"</strong>:
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {drill.fixOptions.map((opt, oIdx) => {
                    const isCorrectOpt = oIdx === drill.correctOptionIndex;
                    const isPicked = selectedFixIdx === oIdx;
                    let optStyle =
                      "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--accent)]";
                    if (isAnswered && isCorrectOpt) {
                      optStyle =
                        "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-semibold";
                    } else if (isAnswered && isPicked && !isCorrectOpt) {
                      optStyle = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleChooseFix(oIdx)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-[12.5px] transition ${optStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="my-auto space-y-4">
            <div className="text-[12px] font-medium text-[var(--ink-muted)]">
              Câu dưới đây có 1 lỗi ngữ pháp ({drill.code}). Hãy <strong>tự gõ lại câu hoàn chỉnh đúng chuẩn</strong>:
            </div>

            <div className="rounded-xl border border-red-500/25 bg-[var(--danger-soft)] px-4 py-3 text-[15px] font-medium text-[var(--ink-primary)]">
              {drill.wrong}
            </div>

            <form onSubmit={handleCheckRewrite} className="flex gap-2">
              <input
                type="text"
                value={rewriteInput}
                disabled={isAnswered}
                onChange={(e) => setRewriteInput(e.target.value)}
                placeholder="Gõ lại câu đã sửa hoàn chỉnh rồi bấm Enter..."
                autoComplete="off"
                spellCheck={false}
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-70"
              />
              {!isAnswered && (
                <button
                  type="submit"
                  disabled={!rewriteInput.trim()}
                  className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  Kiểm tra ↵
                </button>
              )}
            </form>

            {isAnswered && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-[13px]">
                <div className="text-[11px] font-semibold uppercase text-[var(--ink-muted)]">
                  Đối chiếu từng từ
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {expectedWords.map((w, wIdx) => {
                    const matched =
                      (userWords[wIdx] ?? "").replace(/[.,!?]/g, "").toLowerCase() ===
                      w.replace(/[.,!?]/g, "").toLowerCase();
                    return (
                      <span
                        key={wIdx}
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          matched
                            ? "bg-[var(--success-soft)] text-[var(--success)]"
                            : "bg-[var(--gold-soft)] text-[var(--gold)]"
                        }`}
                      >
                        {w}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Giải thích EN trước -> Dịch VI sau khi trả lời */}
        {isAnswered && (
          <div
            className={`mt-3 rounded-lg border p-3 ${
              isCurrentCorrect
                ? "border-emerald-500/35 bg-[var(--success-soft)]"
                : "border-red-500/35 bg-[var(--danger-soft)]"
            }`}
          >
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span
                className={`font-bold ${
                  isCurrentCorrect ? "text-[var(--success)]" : "text-[var(--danger)]"
                }`}
              >
                {isCurrentCorrect ? "Chính xác!" : `Chưa đúng · Đáp án chuẩn: ${drill.fixed}`}
              </span>
              <button
                type="button"
                onClick={() => onInspectGrammar(drill.code as GrammarCode)}
                className="cursor-pointer text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
              >
                Xem lý thuyết {drill.code}
              </button>
            </div>
            <DualLangText
              en={drill.explainEn}
              vi={drill.explainVi}
              defaultLang={explainDefaultLang}
              compact
            />
            <div className="mt-2.5">
              <QuestionDocLinkBar
                compact
                input={{
                  code: drill.code,
                  prompt: drill.wrong,
                  answer: drill.fixed,
                  explainEn: drill.explainEn,
                  explainVi: drill.explainVi,
                  skill: "grammar",
                }}
              />
            </div>
          </div>
        )}

        {/* Chân trang điều hướng & lưu kết quả */}
        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5">
          <span className="text-[11.5px] text-[var(--ink-muted)]">
            {savedSummary ?? `Đã làm ${answeredCount}/${drills.length} câu (Đúng ${correctCount})`}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              className="cursor-pointer rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              ← Trước
            </button>

            {index < drills.length - 1 ? (
              <button
                type="button"
                onClick={() => goTo(index + 1)}
                className="cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white hover:opacity-90"
              >
                Câu tiếp →
              </button>
            ) : (
              <button
                type="button"
                disabled={answeredCount < drills.length || savingAll || submittedDrill}
                onClick={handleFinishSession}
                className="cursor-pointer rounded-md bg-[var(--success)] px-3.5 py-1 text-[12px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
              >
                {submittedDrill
                  ? "Đã lưu kết quả"
                  : savingAll
                    ? "Đang lưu..."
                    : "Hoàn thành & Lưu lỗi"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
