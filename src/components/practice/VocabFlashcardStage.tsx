import { useCallback, useEffect, useRef, useState } from "react";
import { api, type VocabCardItem } from "../../lib/api";
import { playNeuralSpeech, type AccentCode } from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconVolume } from "../common/Icons";

interface VocabFlashcardStageProps {
  exerciseTitle: string;
  cards: VocabCardItem[];
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
  /** Số lần bắt buộc gõ lại từ trước khi chấm (0 = cho phép lật nhanh) */
  defaultCopyTarget?: 0 | 1 | 2 | 3;
  /** Gọi khi đã chấm xong thẻ cuối cùng của lượt */
  onBatchComplete?: () => void;
}

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMaskHint(term: string): string {
  return term
    .split(" ")
    .map((word) => {
      if (word.length <= 2) return word;
      return `${word[0]}${"_".repeat(Math.min(word.length - 1, 7))}`;
    })
    .join("  ");
}

/** Tạo câu ví dụ điền khuyết cho mặt trước thẻ để học từ trong ngữ cảnh thay vì học từ trơ trọi */
function buildClozeExample(exampleEn: string, term: string): string | null {
  if (!exampleEn || !term) return null;
  const exactRx = new RegExp(`\\b${escapeRx(term.trim())}\\b`, "i");
  if (exactRx.test(exampleEn)) {
    return exampleEn.replace(exactRx, "_______");
  }
  const firstWord = term.trim().split(/\s+/)[0];
  if (firstWord && firstWord.length >= 4) {
    const stem = firstWord.slice(0, -1);
    const flexRx = new RegExp(`\\b${escapeRx(stem)}\\w*\\b`, "i");
    if (flexRx.test(exampleEn)) {
      return exampleEn.replace(flexRx, "_______");
    }
  }
  return null;
}

/** Che tự động các gốc từ trong gợi ý A2 nếu trùng với đáp án (VD: che 'member' khi đáp án là 'membership') */
function buildSafeA2Hint(a2Equivalent: string, term: string): string {
  const termWords = term
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  return a2Equivalent
    .split(/(\s+)/)
    .map((tok) => {
      const clean = tok.replace(/[^a-zA-Z]/g, "").toLowerCase();
      if (clean.length < 4) return tok;
      const leaksRoot = termWords.some(
        (tw) =>
          tw.includes(clean.slice(0, 4)) ||
          clean.includes(tw.slice(0, 4))
      );
      if (!leaksRoot) return tok;
      return `${tok[0]}${"_".repeat(Math.max(3, clean.length - 1))}`;
    })
    .join("");
}

export function VocabFlashcardStage({
  exerciseTitle,
  cards,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
  defaultCopyTarget = 0,
  onBatchComplete,
}: VocabFlashcardStageProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [copyTarget, setCopyTarget] = useState<1 | 2 | 3>(
    defaultCopyTarget > 0 ? (defaultCopyTarget as 1 | 2 | 3) : 2
  );
  const [copiedReps, setCopiedReps] = useState(0);
  const [typed, setTyped] = useState("");
  const [frontGuess, setFrontGuess] = useState("");
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [skippedCopy, setSkippedCopy] = useState(defaultCopyTarget === 0);
  const [showExampleVi, setShowExampleVi] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [accent, setAccent] = useState<AccentCode>("US");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const speakEnglish = useCallback(
    (text: string, forcedAccent?: AccentCode) => {
      void playNeuralSpeech(text, { accent: forcedAccent ?? accent, gender: "female" });
    },
    [accent]
  );

  const card = cards[index];

  useEffect(() => {
    if (!card) return;
    onContextChange(
      `Từ & Cụm từ · ${card.term}`,
      `Giải thích thêm cách dùng "${card.term}" (${card.meaningVi}) ở trình độ B2 (dùng trong bài thi Aptis) và cho tôi thêm 2 câu ví dụ thực tế.`
    );
  }, [card, onContextChange]);

  const resetCardState = useCallback(() => {
    setFlipped(false);
    setCopiedReps(0);
    setTyped("");
    setFrontGuess("");
    setHintLevel(0);
    setSkippedCopy(defaultCopyTarget === 0);
    setShowExampleVi(false);
  }, [defaultCopyTarget]);

  useEffect(() => {
    if (flipped && !skippedCopy && copiedReps < copyTarget) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [flipped, skippedCopy, copiedReps, copyTarget]);

  const readyToRate = flipped && (copiedReps >= copyTarget || skippedCopy);

  const handleRate = useCallback(
    async (rating: 1 | 2 | 3 | 4) => {
      if (!card || ratingBusy) return;
      setRatingBusy(true);
      try {
        const res = await api.rateFsrsCard({
          cardKey: `vocab:${card.id}:${card.term}`,
          itemType: card.kind === "phrase" ? "upgrade" : "vocab",
          skill: "vocab",
          frontLabel: card.kind === "phrase" ? "Cụm từ B2" : "Từ vựng B1–B2",
          frontPrompt: card.a2Equivalent
            ? `${card.meaningVi} (A2: ${card.a2Equivalent})`
            : card.meaningVi,
          backAnswer: card.term,
          backEn: card.exampleEn ? `${card.tipEn} · e.g. ${card.exampleEn}` : card.tipEn,
          backVi: card.tipVi,
          rating,
        });

        setFeedbackBanner(`Đã lưu "${card.term}" · hẹn ôn lại sau ${res.nextLabelVi}`);
        setCompletedCount((c) => c + 1);
        onProgressUpdated();

        if (index < cards.length - 1) {
          setIndex((i) => i + 1);
          resetCardState();
        } else {
          onBatchComplete?.();
        }
      } finally {
        setRatingBusy(false);
      }
    },
    [card, cards.length, index, onBatchComplete, onProgressUpdated, ratingBusy, resetCardState]
  );

  // Phím tắt Space lật thẻ, 1-4 chấm độ nhớ khi đã chép xong
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space" && !flipped) {
        e.preventDefault();
        setFlipped(true);
        if (card) speakEnglish(card.term);
      } else if (readyToRate && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flipped, handleRate, readyToRate]);

  if (!card) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Chưa có thẻ từ vựng nào cho bộ bài này.
      </div>
    );
  }

  const normalizedTarget = card.term.trim().toLowerCase();
  const normalizedTyped = typed.trim().toLowerCase();
  const isExactMatch = normalizedTyped === normalizedTarget;

  const handleCopySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isExactMatch) return;
    const nextReps = copiedReps + 1;
    setCopiedReps(nextReps);
    setTyped("");
    if (nextReps < copyTarget) {
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 overflow-hidden">
      {/* Thanh thông tin trên thẻ */}
      <div className="flex shrink-0 items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--ink-primary)]">{exerciseTitle}</span>
          <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            Thẻ {index + 1} / {cards.length}
          </span>
          {completedCount > 0 && (
            <span className="text-[11.5px] text-[var(--success)]">
              Đã chấm {completedCount} thẻ
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[var(--ink-muted)]">Chép tay:</span>
          {([1, 2, 3] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCopyTarget(n)}
              className={`font-mono-num cursor-pointer rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                copyTarget === n
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              ×{n}
            </button>
          ))}
        </div>
      </div>

      {/* Khung thẻ tập trung ở giữa (Responsive Mobile & Desktop) */}
      <div className="card-elevated flex min-h-0 flex-1 flex-col justify-between rounded-2xl p-4 sm:p-5">
        {/* Header của thẻ */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                card.kind === "phrase"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
              }`}
            >
              {card.kind === "phrase" ? "Cụm từ hay đi cùng nhau (B2)" : "Từ đơn B1–B2"}
            </span>
            <span className="text-[11.5px] text-[var(--ink-muted)]">{card.pos}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {(["US", "UK", "AU"] as const).map((acc) => (
              <button
                key={acc}
                type="button"
                onClick={() => {
                  setAccent(acc);
                  if (flipped) speakEnglish(card.term, acc);
                }}
                className={`font-mono-num cursor-pointer rounded px-1.5 py-0.5 text-[10.5px] font-semibold transition ${
                  accent === acc
                    ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
                title={`Đổi giọng phát âm Neural sang ${acc}`}
              >
                {acc}
              </button>
            ))}
            <button
              type="button"
              onClick={() => speakEnglish(card.term)}
              className="flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              title="Nghe phát âm Neural"
            >
              <IconVolume />
              <span>Nghe</span>
            </button>
          </div>
        </div>

        {/* Nội dung mặt trước / mặt sau */}
        {!flipped ? (
          <div className="my-auto mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-3 text-center">
            <div className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              Đoán từ / cụm từ trong câu ngữ cảnh
            </div>

            {buildClozeExample(card.exampleEn, card.term) && (
              <div className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-[15.5px] font-medium leading-relaxed text-[var(--ink-primary)]">
                "{buildClozeExample(card.exampleEn, card.term)}"
              </div>
            )}

            <h2 className="max-w-xl text-[21px] font-bold leading-snug text-[var(--ink-primary)]">
              {card.meaningVi}
            </h2>

            {/* Gợi ý ẩn mặc định để không làm lộ đáp án (như 'being a member' -> 'membership') */}
            {hintLevel >= 1 && card.a2Equivalent && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[12.5px] text-[var(--ink-secondary)]">
                Gợi ý diễn đạt A2:{" "}
                <strong className="text-[var(--ink-primary)]">
                  {buildSafeA2Hint(card.a2Equivalent, card.term)}
                </strong>
              </div>
            )}
            {hintLevel >= 2 && (
              <div className="font-mono-num text-[15px] tracking-widest text-[var(--ink-muted)]">
                {buildMaskHint(card.term)}
              </div>
            )}

            {/* Gõ đoán trực tiếp ngay mặt trước — nếu đúng tự lật & hoàn thành lượt chép */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (frontGuess.trim().toLowerCase() === normalizedTarget) {
                  setCopiedReps(copyTarget);
                  setFlipped(true);
                  speakEnglish(card.term);
                } else {
                  setFlipped(true);
                  speakEnglish(card.term);
                }
              }}
              className="mt-1 flex w-full max-w-md gap-2"
            >
              <input
                type="text"
                value={frontGuess}
                onChange={(e) => setFrontGuess(e.target.value)}
                placeholder="Gõ thử từ tiếng Anh vào đây rồi Enter..."
                autoComplete="off"
                spellCheck={false}
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-[13.5px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:opacity-90"
              >
                {frontGuess.trim() ? "Kiểm tra ↵" : "Lật xem"}
              </button>
            </form>

            <div className="flex items-center gap-3 pt-0.5 text-[12px]">
              {hintLevel < 2 && (
                <button
                  type="button"
                  onClick={() =>
                    setHintLevel((h) =>
                      h === 0 ? (card.a2Equivalent ? 1 : 2) : 2
                    )
                  }
                  className="cursor-pointer font-medium text-[var(--accent)] hover:underline"
                >
                  💡 {hintLevel === 0 ? "Xem gợi ý nhẹ" : "Hiện gợi ý chữ đầu"}
                </button>
              )}
              <span className="text-[var(--ink-muted)]">
                hoặc bấm phím <kbd className="rounded border px-1 text-[10.5px]">Space</kbd> để xem đáp án
              </span>
            </div>
          </div>
        ) : (
          <div className="my-auto grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Trái: Đáp án + Ngữ cảnh + Mẹo EN/VI */}
            <div className="flex flex-col justify-between gap-2.5 border-b border-[var(--border-hairline)] pb-4 lg:col-span-6 lg:border-r lg:border-b-0 lg:pr-4 lg:pb-0">
              <div>
                <div className="text-[22px] font-bold tracking-tight text-[var(--accent)]">
                  {card.term}
                </div>
                <div className="font-mono-num text-[12px] text-[var(--ink-muted)]">
                  {card.phonetic ? `${card.phonetic} · ` : ""}
                  <span className="font-sans">{card.meaningVi}</span>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                  <span>Ví dụ ngữ cảnh</span>
                  {card.exampleVi ? (
                    <button
                      type="button"
                      onClick={() => setShowExampleVi((v) => !v)}
                      className="cursor-pointer font-medium normal-case text-[var(--accent)] hover:underline"
                    >
                      {showExampleVi ? "Ẩn dịch" : "Dịch ví dụ"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => speakEnglish(card.exampleEn)}
                      className="cursor-pointer font-medium normal-case text-[var(--accent)] hover:underline"
                    >
                      Nghe câu ví dụ
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-primary)]">
                  {card.exampleEn}
                </p>
                {showExampleVi && (
                  <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{card.exampleVi}</p>
                )}
              </div>

              <DualLangText
                en={card.tipEn}
                vi={card.tipVi}
                defaultLang={explainDefaultLang}
                compact
              />
            </div>

            {/* Phải: Chép tay ghi nhớ (Active Copy-Drill) + Chấm FSRS */}
            <div className="flex flex-col justify-between gap-3 lg:col-span-6">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Chép tay nhớ mặt chữ
                  </span>
                  <span className="font-mono-num text-[11.5px] font-semibold text-[var(--accent)]">
                    {Math.min(copiedReps, copyTarget)} / {copyTarget} lần
                  </span>
                </div>

                {/* Hiển thị kiểm tra từng ký tự real-time */}
                <div className="font-mono-num mt-2 flex flex-wrap gap-0.5 text-[14px] tracking-wide">
                  {card.term.split("").map((char, cIdx) => {
                    const inputChar = typed[cIdx];
                    let color = "text-[var(--ink-muted)] opacity-55";
                    if (copiedReps >= copyTarget) {
                      color = "text-[var(--success)] font-semibold";
                    } else if (inputChar !== undefined) {
                      color =
                        inputChar.toLowerCase() === char.toLowerCase()
                          ? "text-[var(--success)] font-semibold"
                          : "bg-[var(--danger-soft)] text-[var(--danger)] font-bold rounded px-0.5";
                    }
                    return (
                      <span key={cIdx} className={color}>
                        {char === " " ? "\u00A0" : char}
                      </span>
                    );
                  })}
                </div>

                {copiedReps < copyTarget && !skippedCopy ? (
                  <form onSubmit={handleCopySubmit} className="mt-2.5 flex gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      placeholder={`Gõ lại: ${card.term}`}
                      autoComplete="off"
                      spellCheck={false}
                      className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[13px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      disabled={!isExactMatch}
                      className="cursor-pointer rounded-lg bg-[var(--success)] px-3 py-1.5 text-[12px] font-semibold text-white transition disabled:opacity-35"
                    >
                      Xác nhận ↵
                    </button>
                  </form>
                ) : (
                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[var(--success)]">
                      {copiedReps >= copyTarget
                        ? "Đã gõ đủ lượt — chọn mức độ nhớ bên dưới."
                        : "Chế độ lật nhanh: bấm phím 1–4 bên dưới để chấm độ nhớ ngay."}
                    </span>
                    {skippedCopy && (
                      <button
                        type="button"
                        onClick={() => setSkippedCopy(false)}
                        className="shrink-0 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)]"
                      >
                        Bật gõ nhẩm
                      </button>
                    )}
                  </div>
                )}

                {copiedReps < copyTarget && !skippedCopy && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSkippedCopy(true)}
                      className="cursor-pointer text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:underline"
                    >
                      Bỏ qua chép tay
                    </button>
                  </div>
                )}
              </div>

              {/* 4 nút FSRS */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-medium text-[var(--ink-secondary)]">
                  Đánh giá mức nhớ (FSRS tự hẹn lịch ôn):
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {[
                    { r: 1 as const, label: "1 · Quên", cls: "border-red-500/40 text-[var(--danger)] hover:bg-[var(--danger-soft)]" },
                    { r: 2 as const, label: "2 · Khó", cls: "border-amber-500/40 text-[var(--gold)] hover:bg-[var(--gold-soft)]" },
                    { r: 3 as const, label: "3 · Tốt", cls: "border-emerald-500/40 text-[var(--success)] hover:bg-[var(--success-soft)]" },
                    { r: 4 as const, label: "4 · Dễ", cls: "border-indigo-500/40 text-[var(--accent)] hover:bg-[var(--accent-soft)]" },
                  ].map((btn) => (
                    <button
                      key={btn.r}
                      type="button"
                      disabled={!readyToRate || ratingBusy}
                      onClick={() => handleRate(btn.r)}
                      className={`cursor-pointer rounded-lg border bg-[var(--bg-surface)] px-2 py-2 text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dòng thông báo FSRS gọn ở đáy thẻ */}
        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[11.5px]">
          <span className="truncate text-[var(--ink-muted)]">
            {feedbackBanner ?? "Mẹo: Dùng Space lật thẻ → chép tay → bấm phím 1/2/3/4 để chạy nhanh."}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => {
                setIndex((i) => Math.max(0, i - 1));
                resetCardState();
              }}
              className="cursor-pointer rounded border border-[var(--border-hairline)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              ← Trước
            </button>
            <button
              type="button"
              disabled={index >= cards.length - 1}
              onClick={() => {
                setIndex((i) => Math.min(cards.length - 1, i + 1));
                resetCardState();
              }}
              className="cursor-pointer rounded border border-[var(--border-hairline)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
            >
              Tiếp →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
