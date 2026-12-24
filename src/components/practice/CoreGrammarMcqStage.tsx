import { useRef, useState } from "react";
import { api } from "../../lib/api";
import {
  APTIS_CORE_GRAMMAR_BANK,
  BUILTIN_CORE_MCQ_EXERCISE_ID,
  type CoreGrammarMcqItem,
} from "../../lib/coreGrammarBank";
import type { GrammarCode } from "../../types/vstep";
import { DualLangText } from "../common/DualLangText";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";

// Ngân hàng câu nằm ở src/lib/coreGrammarBank.ts (dùng chung với server/DB)
export { APTIS_CORE_GRAMMAR_BANK, type CoreGrammarMcqItem };

interface CoreGrammarMcqStageProps {
  /** Bộ câu cần làm (bộ CHƯA làm lấy từ DB); bỏ trống = bộ dự phòng có sẵn */
  items?: CoreGrammarMcqItem[];
  /** Mã bài trong DB của bộ câu (để biết lần đầu hay làm lại) */
  exerciseId?: string;
  setTitle?: string;
  /** false = đã hết bộ mới, đang làm lại bộ cũ */
  isFreshSet?: boolean;
  explainDefaultLang: "en" | "vi";
  onInspectGrammar: (code: GrammarCode) => void;
  onProgressUpdated: () => void;
}

export function CoreGrammarMcqStage({
  items,
  exerciseId,
  setTitle,
  isFreshSet = true,
  explainDefaultLang,
  onInspectGrammar,
  onProgressUpdated,
}: CoreGrammarMcqStageProps) {
  const bank = items && items.length > 0 ? items : APTIS_CORE_GRAMMAR_BANK;
  const bankExerciseId =
    items && items.length > 0 && exerciseId ? exerciseId : BUILTIN_CORE_MCQ_EXERCISE_ID;

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const startedAtRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const item = bank[Math.min(idx, bank.length - 1)];
  const chosen = answers[item.id];
  const answered = chosen !== undefined;

  const correctTotal = bank.filter((q) => answers[q.id] === q.correctIndex).length;
  const answeredTotal = bank.filter((q) => answers[q.id] !== undefined).length;

  // Làm xong cả bộ → nộp kết quả 1 lần (chỉ lần đầu mới tính vào điểm Core ước tính)
  const submitSetResult = async (nextAnswers: Record<string, number>) => {
    if (submittedRef.current) return;
    if (bank.some((q) => nextAnswers[q.id] === undefined)) return;
    submittedRef.current = true;
    const correct = bank.filter((q) => nextAnswers[q.id] === q.correctIndex).length;
    try {
      const res = await api.completeGrammarDrill({
        exerciseId: bankExerciseId,
        kind: "mcq",
        correctCount: correct,
        totalCount: bank.length,
        answers: nextAnswers,
        missedItems: [],
        durationSec: Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000)),
      });
      setResultMsg(
        `Xong bộ: đúng ${correct}/${bank.length}${
          res.scoreFormatted ? ` · Quy đổi ${res.scoreFormatted}` : ""
        }${
          res.countedInEstimate
            ? " · Đã tính vào điểm Core ước tính (lần làm đầu)"
            : " · Bộ đã làm trước đây — chỉ để ôn, không tính vào điểm ước tính"
        }`
      );
      onProgressUpdated();
    } catch {
      submittedRef.current = false;
    }
  };

  const handleChoose = async (optIdx: number) => {
    if (answered) return;
    const nextAnswers = { ...answers, [item.id]: optIdx };
    setAnswers(nextAnswers);
    if (optIdx !== item.correctIndex) {
      await api.saveReviewCard({
        itemType: "grammar",
        skill: "grammar",
        grammarCode: item.code,
        frontLabel: `Aptis Core Grammar · ${item.code}`,
        frontPrompt: item.prompt,
        backAnswer: item.options[item.correctIndex],
        backEn: item.explainEn,
        backVi: item.explainVi,
      });
      setSavedToast("Đã tự lưu câu sai vào Kho FSRS chung");
      onProgressUpdated();
      setTimeout(() => setSavedToast(null), 2200);
    }
    void submitSetResult(nextAnswers);
  };

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--accent)]">
            {item.isDialogue ? "Hội thoại Spoken Grammar" : "Written Grammar · 3 lựa chọn A/B/C"}
          </span>
          <button
            type="button"
            onClick={() => onInspectGrammar(item.code)}
            className="font-mono-num cursor-pointer rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)]"
          >
            Mã {item.code}
          </button>
        </div>

        <span className="font-mono-num text-[12px] font-semibold text-[var(--ink-secondary)]">
          Câu {idx + 1}/{bank.length} · Đúng {correctTotal}/{answeredTotal}
        </span>
      </div>

      {(setTitle || !isFreshSet) && (
        <div
          className={`mt-2 rounded-lg px-3 py-1.5 text-[11.5px] ${
            isFreshSet
              ? "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
              : "bg-[var(--gold-soft)] text-[var(--gold)]"
          }`}
        >
          {isFreshSet
            ? setTitle
            : `Đã hết bộ trắc nghiệm mới — đang làm lại "${setTitle ?? "bộ cũ"}" (không tính vào điểm ước tính). Nhờ Antigravity tạo thêm bộ mới.`}
        </div>
      )}

      <div className="my-auto space-y-4 py-3">
        <div className="whitespace-pre-line rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[16px] font-medium leading-relaxed text-[var(--ink-primary)]">
          {item.prompt}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {item.options.map((opt, oIdx) => {
            const isRight = oIdx === item.correctIndex;
            const isPicked = chosen === oIdx;
            let cls =
              "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 text-[var(--ink-primary)] hover:border-[var(--accent)]";
            if (answered && isRight) {
              cls = "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-bold";
            } else if (answered && isPicked && !isRight) {
              cls = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={answered}
                onClick={() => void handleChoose(oIdx)}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-left text-[14.5px] font-medium transition ${cls}`}
              >
                <strong className="font-mono-num mr-2 opacity-65">
                  {String.fromCharCode(65 + oIdx)}.
                </strong>
                {opt}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5">
              <DualLangText
                en={item.explainEn}
                vi={item.explainVi}
                defaultLang={explainDefaultLang}
                compact
              />
            </div>

            <QuestionDocLinkBar
              input={{
                code: item.code,
                prompt: item.prompt,
                options: item.options,
                answer: item.options[item.correctIndex],
                explainEn: item.explainEn,
                explainVi: item.explainVi,
                skill: "grammar",
              }}
            />
          </div>
        )}

        {resultMsg && (
          <div className="rounded-xl border border-emerald-500/35 bg-[var(--success-soft)] px-3.5 py-2.5 text-[12.5px] font-semibold text-[var(--success)]">
            {resultMsg}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
        <span className="text-[11.5px] text-[var(--ink-muted)]">
          {savedToast ?? "Dạng câu Core Grammar Aptis (3 phương án A, B, C)."}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-[12px] font-medium disabled:opacity-35"
          >
            ← Trước
          </button>
          <button
            type="button"
            onClick={() => setIdx((i) => (i + 1) % bank.length)}
            className="cursor-pointer rounded-xl bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white"
          >
            Câu tiếp →
          </button>
        </div>
      </div>
    </div>
  );
}
