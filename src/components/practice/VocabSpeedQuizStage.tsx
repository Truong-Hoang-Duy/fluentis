import { useEffect, useMemo, useState } from "react";
import { api, type VocabCardItem } from "../../lib/api";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
} from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconVolume } from "../common/Icons";

interface VocabSpeedQuizStageProps {
  cards: VocabCardItem[];
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
}

const FALLBACK_DISTRACTORS = [
  "in charge of",
  "put up with",
  "make up for",
  "as a result of",
  "keep in touch",
  "out of order",
  "in advance",
  "at first glance",
];

export function VocabSpeedQuizStage({
  cards,
  explainDefaultLang,
  onProgressUpdated,
}: VocabSpeedQuizStageProps) {
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<"meaning" | "cloze" | "blind_audio">("cloze");
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const card = cards[idx];

  useEffect(() => {
    if (!card) return;
    const nextCard = cards[(idx + 1) % Math.max(1, cards.length)];
    const toPreload = [card.exampleEn, card.term];
    if (nextCard) toPreload.push(nextCard.exampleEn, nextCard.term);
    void preloadNeuralSpeech(toPreload, {
      accent: getSavedAccentMode(),
      gender: "female",
    });
  }, [card, cards, idx]);

  const options = useMemo(() => {
    if (!card) return [];
    const pool = cards
      .filter((c) => c.id !== card.id)
      .map((c) => c.term)
      .concat(FALLBACK_DISTRACTORS);
    const uniqueWrong = Array.from(new Set(pool)).filter(
      (t) => t.toLowerCase() !== card.term.toLowerCase()
    );
    // Deterministic shuffle per index so UI doesn't jitter
    const threeWrong = uniqueWrong
      .sort((a, b) => ((a.charCodeAt(0) + idx * 7) % 13) - ((b.charCodeAt(0) + idx * 7) % 13))
      .slice(0, 3);
    const four = [...threeWrong, card.term];
    return four.sort(
      (a, b) => ((a.length * 5 + idx * 3) % 11) - ((b.length * 5 + idx * 3) % 11)
    );
  }, [card, cards, idx]);

  if (!card) return null;

  const clozeSentence = (() => {
    const firstPart = card.term.split("/")[0].trim();
    const reg = new RegExp(firstPart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    if (reg.test(card.exampleEn)) {
      return card.exampleEn.replace(reg, "___________");
    }
    return `${card.exampleEn} (Chọn cụm tương đương: "${card.a2Equivalent}")`;
  })();

  const handlePick = async (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const right = opt === card.term;
    if (right) {
      setScore((s) => s + 1);
      void playNeuralSpeech(card.term, { accent: "UK", gender: "female" });
    } else {
      await api.saveReviewCard({
        itemType: "vocab",
        skill: "vocab",
        frontLabel: "Phản xạ Từ vựng Aptis",
        frontPrompt: `${card.meaningVi} (${clozeSentence})`,
        backAnswer: card.term,
        backEn: card.tipEn,
        backVi: card.tipVi,
      });
      onProgressUpdated();
    }
  };

  const nextQuestion = () => {
    setPicked(null);
    setIdx((i) => (i + 1) % cards.length);
  };

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("cloze");
              setPicked(null);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1 text-[12px] font-semibold transition ${
              mode === "cloze"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            Điền cụm vào câu
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("meaning");
              setPicked(null);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1 text-[12px] font-semibold transition ${
              mode === "meaning"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            Nhìn nghĩa chọn từ
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("blind_audio");
              setPicked(null);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1 text-[12px] font-bold transition ${
              mode === "blind_audio"
                ? "bg-[var(--gold)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            🙈 Thi nghe mù (Ẩn câu đọc)
          </button>
        </div>

        <span className="font-mono-num text-[12px] font-semibold text-[var(--ink-secondary)]">
          Câu {idx + 1}/{cards.length} · Đúng {score}
        </span>
      </div>

      <div className="my-auto space-y-4 py-3">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          {mode === "blind_audio" && !picked ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-2 text-center">
              <div className="text-[12px] font-bold text-[var(--gold)] uppercase">
                🙈 Chế độ Thi · Câu đọc & Nghĩa tiếng Việt đang ẩn
              </div>
              <button
                type="button"
                onClick={() =>
                  void playNeuralSpeech(card.exampleEn, {
                    accent: getSavedAccentMode(),
                    gender: "female",
                    toggleIfSame: true,
                  })
                }
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-sm transition hover:brightness-105"
              >
                <IconVolume />
                <span>Bấm nghe câu đọc tiếng Anh</span>
              </button>
              <div className="text-[12px] text-[var(--ink-muted)]">
                Nghe câu trên và chọn đúng cụm từ B2 xuất hiện trong câu (chọn xong sẽ mở toàn bộ chữ):
              </div>
            </div>
          ) : (
            <>
              <div className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
                {mode === "blind_audio"
                  ? "Nguyên văn câu đọc vừa nghe"
                  : mode === "cloze"
                    ? "Chọn từ/cụm khớp ngữ cảnh câu B2"
                    : "Chọn từ/cụm khớp nghĩa sau"}
              </div>
              <p className="mt-1.5 text-[16px] leading-relaxed font-semibold text-[var(--ink-primary)]">
                {mode === "blind_audio"
                  ? card.exampleEn
                  : mode === "cloze"
                    ? clozeSentence
                    : card.meaningVi}
              </p>
              <div className="mt-1.5 text-[12px] text-[var(--ink-muted)]">
                {mode === "meaning"
                  ? `Tương đương A2: ${card.a2Equivalent}`
                  : `Nghĩa: ${card.meaningVi}`}
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {options.map((opt, oIdx) => {
            const isCorrect = opt === card.term;
            const isChosen = picked === opt;
            let cls =
              "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 text-[var(--ink-primary)] hover:border-[var(--accent)]";
            if (picked && isCorrect) {
              cls = "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-bold";
            } else if (picked && isChosen && !isCorrect) {
              cls = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={Boolean(picked)}
                onClick={() => void handlePick(opt)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-left text-[14px] font-medium transition ${cls}`}
              >
                <span>
                  <strong className="font-mono-num mr-2 opacity-65">
                    {String.fromCharCode(65 + oIdx)}.
                  </strong>
                  {opt}
                </span>
              </button>
            );
          })}
        </div>

        {picked && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-bold text-[var(--ink-primary)]">
                {card.term} <span className="font-mono-num font-normal text-[var(--ink-muted)]">{card.phonetic}</span>
              </span>
              <button
                type="button"
                onClick={() => void playNeuralSpeech(card.exampleEn, { accent: "UK", gender: "female" })}
                className="flex cursor-pointer items-center gap-1 text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
              >
                <IconVolume />
                <span>Nghe cả câu</span>
              </button>
            </div>
            <DualLangText
              en={card.tipEn}
              vi={card.tipVi}
              defaultLang={explainDefaultLang}
              compact
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
        <span className="text-[11.5px] text-[var(--ink-muted)]">
          Chọn sai tự động đẩy vào Kho FSRS để ôn lại.
        </span>
        <button
          type="button"
          onClick={nextQuestion}
          className="cursor-pointer rounded-xl bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white"
        >
          Câu tiếp theo →
        </button>
      </div>
    </div>
  );
}
