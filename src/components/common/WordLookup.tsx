import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, type WordLookupResult } from "../../lib/api";
import { getSavedAccentMode, playNeuralSpeech } from "../../lib/audio";
import { IconCheck, IconVolume, IconX } from "./Icons";

export interface WordLookupMeta {
  sentenceEn?: string;
  sourceExerciseId?: string;
  sourceTitle?: string;
  skill?: string;
  onSavedWord?: (saved: {
    id: string;
    term: string;
    meaningVi: string;
    phonetic?: string;
    posVi?: string;
    sentenceEn?: string;
  }) => void;
}

interface WordLookupContextValue {
  lookupWord: (word: string, anchorRect: DOMRect, meta?: WordLookupMeta) => void;
  closeLookup: () => void;
}

const WordLookupContext = createContext<WordLookupContextValue | null>(null);

const clientLookupCache = new Map<string, WordLookupResult>();

interface ActivePopupState {
  word: string;
  rect: { top: number; bottom: number; left: number; right: number; width: number };
  meta?: WordLookupMeta;
  loading: boolean;
  data: WordLookupResult | null;
  error: string | null;
  saving: boolean;
  saved: boolean;
}

function extractSentenceAroundWord(text: string, word: string): string {
  if (!text) return "";
  const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  for (const line of lines) {
    const sents = line.split(/(?<=[.!?])\s+/);
    const hit = sents.find((s) => s.toLowerCase().includes(word.toLowerCase()));
    if (hit) return hit.replace(/^\d+\.\s*/, "").trim();
  }
  return text.slice(0, 180).trim();
}

export function WordLookupProvider({
  children,
  onCardSaved,
}: {
  children: ReactNode;
  onCardSaved?: () => void;
}) {
  const [popup, setPopup] = useState<ActivePopupState | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const reqSeqRef = useRef(0);

  const closeLookup = useCallback(() => {
    setPopup(null);
  }, []);

  const lookupWord = useCallback(
    (rawWord: string, anchorRect: DOMRect, meta?: WordLookupMeta) => {
      const clean = rawWord
        .trim()
        .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")
        .replace(/\s+/g, " ");
      if (!clean || clean.length < 1) return;

      const rect = {
        top: anchorRect.top,
        bottom: anchorRect.bottom,
        left: anchorRect.left,
        right: anchorRect.right,
        width: anchorRect.width,
      };
      const ctxKey = (meta?.sentenceEn ?? "").trim().toLowerCase();
      const cacheKey = `${clean.toLowerCase()}::${ctxKey}`;
      const cached = clientLookupCache.get(cacheKey);
      const seq = ++reqSeqRef.current;

      if (cached) {
        setPopup({
          word: cached.word,
          rect,
          meta,
          loading: false,
          data: cached,
          error: null,
          saving: false,
          saved: false,
        });
        return;
      }

      setPopup({
        word: clean,
        rect,
        meta,
        loading: true,
        data: null,
        error: null,
        saving: false,
        saved: false,
      });

      void api
        .lookupWord(clean, meta?.sentenceEn)
        .then((res) => {
          if (res.hasMeaningVi !== false && !res.meaningVi.startsWith("Chưa tra được")) {
            clientLookupCache.set(cacheKey, res);
          }
          if (reqSeqRef.current !== seq) return;
          setPopup((prev) =>
            prev ? { ...prev, word: res.word, loading: false, data: res, error: null } : null
          );
        })
        .catch((err) => {
          if (reqSeqRef.current !== seq) return;
          setPopup((prev) =>
            prev
              ? {
                  ...prev,
                  loading: false,
                  error: err instanceof Error ? err.message : "Không thể tra nghĩa lúc này",
                }
              : null
          );
        });
    },
    []
  );

  useEffect(() => {
    if (!popup) return;
    const onMouseDown = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setPopup(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopup(null);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popup]);

  const handleSaveWord = async () => {
    if (!popup || !popup.data || popup.saving || popup.saved) return;
    setPopup((prev) => (prev ? { ...prev, saving: true } : null));
    try {
      const d = popup.data;
      const cp = d.contextPhrase;
      const termToSave = cp?.phrase || d.word;
      const meaningToSave = cp?.meaningVi || d.meaningVi;
      const ipaToSave = cp?.ipa || d.phonetic;
      const posToSave = cp ? "cụm từ" : d.posVi;
      const sentence = popup.meta?.sentenceEn || d.exampleEn || termToSave;
      const titleSuffix = popup.meta?.sourceTitle ? ` · ${popup.meta.sourceTitle}` : "";
      const res = await api.saveReviewCard({
        itemType: termToSave.includes(" ") ? "upgrade" : "vocab",
        skill: popup.meta?.skill || "vocab",
        frontLabel: `Tra từ nhanh${titleSuffix}`,
        frontPrompt: termToSave,
        meaningVi: meaningToSave,
        backAnswer: meaningToSave,
        backEn: sentence ? `Context: "${sentence}"` : d.definitionEn || termToSave,
        backVi: `${meaningToSave}${sentence && sentence !== termToSave ? ` · Ngữ cảnh: "${sentence}"` : ""}`,
        sourceExerciseId: popup.meta?.sourceExerciseId,
      });

      popup.meta?.onSavedWord?.({
        id: res.id,
        term: termToSave,
        meaningVi: meaningToSave,
        phonetic: ipaToSave,
        posVi: posToSave,
        sentenceEn: sentence,
      });
      onCardSaved?.();
      setPopup((prev) => (prev ? { ...prev, saving: false, saved: true } : null));
    } catch {
      setPopup((prev) => (prev ? { ...prev, saving: false } : null));
    }
  };

  // Tính tọa độ nổi gọn trong khung nhìn (tự lật lên trên nếu gần đáy màn hình)
  const popupStyle = (() => {
    if (!popup || typeof window === "undefined") return undefined;
    const width = Math.min(316, window.innerWidth - 24);
    const estHeight = 220;
    const spaceBelow = window.innerHeight - popup.rect.bottom;
    const showAbove = spaceBelow < estHeight && popup.rect.top > estHeight;
    const rawLeft = popup.rect.left + popup.rect.width / 2 - width / 2;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - width - 12, rawLeft));
    if (showAbove) {
      return {
        width: `${width}px`,
        left: `${clampedLeft}px`,
        bottom: `${Math.max(12, window.innerHeight - popup.rect.top + 8)}px`,
      };
    }
    return {
      width: `${width}px`,
      left: `${clampedLeft}px`,
      top: `${Math.min(window.innerHeight - 100, popup.rect.bottom + 8)}px`,
    };
  })();

  return (
    <WordLookupContext.Provider value={{ lookupWord, closeLookup }}>
      {children}

      {popup && (
        <div
          ref={popupRef}
          style={popupStyle}
          className="popover-elevated animate-pop-in fixed z-[100] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[15.5px] font-bold text-[var(--accent)]">
                  {popup.word}
                </span>
                {popup.data?.phonetic && (
                  <span className="font-mono-num text-[12px] text-[var(--ink-muted)]">
                    {popup.data.phonetic}
                  </span>
                )}
              </div>
              {popup.data?.posVi && (
                <span className="mt-0.5 inline-block rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-secondary)]">
                  {popup.data.posVi}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  void playNeuralSpeech(popup.word, {
                    accent: getSavedAccentMode(),
                    gender: "female",
                    toggleIfSame: true,
                  })
                }
                aria-label="Nghe phát âm"
                title="Nghe phát âm"
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 text-[var(--ink-secondary)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
              >
                <IconVolume className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={closeLookup}
                aria-label="Đóng"
                title="Đóng (Esc)"
                className="cursor-pointer rounded-lg border border-transparent p-1.5 text-[var(--ink-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5">
            {popup.loading ? (
              <div className="text-[12.5px] text-[var(--ink-muted)]">
                Đang tra nghĩa tiếng Việt...
              </div>
            ) : popup.error ? (
              <div className="text-[12px] text-[var(--danger)]">{popup.error}</div>
            ) : popup.data ? (
              <div className="space-y-2">
                {popup.data.contextPhrase && (
                  <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/70 p-2.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--accent)]">
                        Cụm từ trong câu này
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void playNeuralSpeech(popup.data!.contextPhrase!.phrase, {
                            accent: getSavedAccentMode(),
                            gender: "female",
                            toggleIfSame: true,
                          })
                        }
                        aria-label="Nghe cả cụm từ"
                        title="Nghe cả cụm từ"
                        className="cursor-pointer rounded bg-[var(--bg-surface)] p-1 text-[var(--accent)] hover:brightness-95"
                      >
                        <IconVolume className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                      <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                        {popup.data.contextPhrase.phrase}
                      </span>
                      {popup.data.contextPhrase.ipa && (
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {popup.data.contextPhrase.ipa}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12.5px] font-semibold text-[var(--ink-primary)]">
                      {popup.data.contextPhrase.meaningVi}
                    </div>
                  </div>
                )}

                <div className={popup.data.contextPhrase ? "text-[12.5px] text-[var(--ink-secondary)]" : "text-[14px] font-semibold leading-snug text-[var(--ink-primary)]"}>
                  {popup.data.contextPhrase && (
                    <span className="font-semibold text-[var(--ink-muted)]">Nghĩa từ lẻ: </span>
                  )}
                  {popup.data.meaningVi}
                </div>

                {popup.data.meaningsByPos.length > 0 && (
                  <div className="max-h-28 space-y-1 overflow-y-auto thin-scroll border-t border-[var(--border-hairline)] pt-2 text-[11.5px]">
                    {popup.data.meaningsByPos.map((group, gIdx) => (
                      <div key={`${group.posVi}-${gIdx}`} className="leading-snug">
                        <span className="font-semibold text-[var(--accent)]">
                          {group.posVi}:{" "}
                        </span>
                        <span className="text-[var(--ink-secondary)]">
                          {group.terms.join(", ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {popup.data.definitionEn && (
                  <p className="border-t border-[var(--border-hairline)] pt-1.5 text-[11.5px] italic leading-relaxed text-[var(--ink-muted)]">
                    {popup.data.definitionEn}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                  <button
                    type="button"
                    disabled={popup.saving || popup.saved}
                    onClick={() => void handleSaveWord()}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                      popup.saved
                        ? "bg-[var(--success-soft)] text-[var(--success)]"
                        : "bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-95"
                    }`}
                  >
                    {popup.saved ? (
                      <>
                        <IconCheck className="h-3 w-3" />
                        <span>Đã lưu vào sổ từ</span>
                      </>
                    ) : popup.saving ? (
                      <span>Đang lưu...</span>
                    ) : (
                      <span>
                        {popup.data.contextPhrase
                          ? `+ Lưu cụm "${popup.data.contextPhrase.phrase}"`
                          : "+ Lưu vào sổ từ"}
                      </span>
                    )}
                  </button>
                  <span className="text-[10.5px] text-[var(--ink-muted)]">Esc để đóng</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </WordLookupContext.Provider>
  );
}

export function useWordLookup() {
  return useContext(WordLookupContext);
}

interface ClickableEnglishTextProps {
  text: string;
  sentenceEn?: string;
  sourceExerciseId?: string;
  sourceTitle?: string;
  skill?: string;
  onSavedWord?: WordLookupMeta["onSavedWord"];
}

/**
 * Biến từng từ tiếng Anh trong đoạn văn thành nút tra nghĩa kiểu eJOY khi click đơn,
 * đồng thời giữ nguyên thao tác kéo bôi đen nhiều từ bình thường.
 */
export function ClickableEnglishText({
  text,
  sentenceEn,
  sourceExerciseId,
  sourceTitle,
  skill,
  onSavedWord,
}: ClickableEnglishTextProps) {
  const ctx = useWordLookup();
  if (!ctx || !text) return <>{text}</>;

  const tokens = text.split(/([A-Za-z][A-Za-z'-]*)/g);
  return (
    <>
      {tokens.map((tok, idx) => {
        if (!/^[A-Za-z][A-Za-z'-]*$/.test(tok)) {
          return <span key={idx}>{tok}</span>;
        }
        return (
          <span
            key={idx}
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              const sel = window.getSelection()?.toString().trim() ?? "";
              if (sel.length >= 2) return;
              e.stopPropagation();
              ctx.lookupWord(tok, e.currentTarget.getBoundingClientRect(), {
                sentenceEn: sentenceEn ?? extractSentenceAroundWord(text, tok),
                sourceExerciseId,
                sourceTitle,
                skill,
                onSavedWord,
              });
            }}
            className="cursor-pointer rounded-[3px] transition-colors hover:bg-[var(--accent-soft)]/80 hover:text-[var(--accent)] hover:underline hover:decoration-dotted hover:underline-offset-4"
            title={`Bấm xem nghĩa của "${tok}"`}
          >
            {tok}
          </span>
        );
      })}
    </>
  );
}
