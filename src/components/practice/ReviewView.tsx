import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type ReviewCardRecord, type ReviewQueueResponse } from "../../lib/api";
import { playNeuralSpeech } from "../../lib/audio";
import { DualLangText } from "../common/DualLangText";
import { IconVolume } from "../common/Icons";
import { QuestionDocLinkBar } from "../guide/GrammarReferenceDrawer";

interface ReviewViewProps {
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

type FilterType = "all" | "vocab" | "grammar" | "upgrade" | "mistake";

const TYPE_META: Record<
  ReviewCardRecord["itemType"],
  { label: string; cls: string; promptTitle: string }
> = {
  vocab: {
    label: "Từ & Cụm từ",
    cls: "bg-[var(--accent-soft)] text-[var(--accent)]",
    promptTitle: "Nhớ lại nghĩa / cụm từ gốc",
  },
  grammar: {
    label: "Sửa lỗi Ngữ pháp",
    cls: "bg-[var(--danger-soft)] text-[var(--danger)]",
    promptTitle: "Tìm lỗi sai và sửa lại câu cho chuẩn",
  },
  upgrade: {
    label: "Nâng cấp A2 → B2",
    cls: "bg-[var(--gold-soft)] text-[var(--gold)]",
    promptTitle: "Diễn đạt lại ý A2 dưới đây lên chuẩn B2",
  },
  mistake: {
    label: "Câu từng sai",
    cls: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
    promptTitle: "Làm lại câu bạn từng chọn nhầm",
  },
};

export function ReviewView({
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
}: ReviewViewProps) {
  const [queue, setQueue] = useState<ReviewQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [includeUpcoming, setIncludeUpcoming] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [typedAttempt, setTypedAttempt] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getReviewQueue();
      setQueue(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const pool = useMemo(() => {
    if (!queue) return [];
    const base = includeUpcoming ? [...queue.dueItems, ...queue.upcomingItems] : queue.dueItems;
    if (filter === "all") return base;
    return base.filter((i) => i.itemType === filter);
  }, [filter, includeUpcoming, queue]);

  const current = pool[0] ?? null;

  useEffect(() => {
    if (!current) {
      onContextChange(
        "Kho Luyện Lại 4-trong-1 (FSRS)",
        "Tôi vừa dọn xong Kho Luyện Lại hôm nay trên Fluentis. Hãy tạo giúp tôi thêm 1 bài mini tổng hợp ôn lại chủ đề hiện tại."
      );
      return;
    }
    onContextChange(
      `Luyện lại · ${current.front.label ?? TYPE_META[current.itemType].label}`,
      `Giải thích giúp tôi thẻ ôn tập này trong Fluentis: "${current.front.prompt ?? ""}" -> Đáp án "${current.back.answer ?? ""}" và cho thêm 1 ví dụ thực tế dễ nhớ.`
    );
  }, [current, onContextChange]);

  const handleRate = useCallback(
    async (rating: 1 | 2 | 3 | 4) => {
      if (!current || busy) return;
      setBusy(true);
      try {
        // Không cộng phút theo số thẻ — đồng hồ học tự đo thời gian ôn thật
        const res = await api.answerReviewCard({
          id: current.id,
          rating,
        });
        setToast(
          `Đã hẹn ôn lại sau ${res.nextLabelVi} (lượt #${res.reps})${
            res.errorResolved === true
              ? ` · Lỗi ${current.grammarCode ?? ""} này đã nhớ vững ≥ 14 ngày → tính là ĐÃ KHẮC PHỤC`
              : res.errorResolved === false
                ? ` · Quên → lỗi ${current.grammarCode ?? ""} được mở lại`
                : ""
          }`
        );
        setFlipped(false);
        setTypedAttempt("");
        await loadQueue();
        onProgressUpdated();
      } finally {
        setBusy(false);
      }
    },
    [busy, current, loadQueue, onProgressUpdated]
  );

  const handleDeleteCard = async () => {
    if (!current || busy) return;
    setBusy(true);
    try {
      await api.deleteReviewCard(current.id);
      setToast(
        current.itemType === "grammar"
          ? "Đã xóa thẻ — lỗi ngữ pháp gốc được tính là đã khắc phục."
          : "Đã xóa thẻ khỏi kho luyện lại."
      );
      setFlipped(false);
      setTypedAttempt("");
      await loadQueue();
      onProgressUpdated();
    } finally {
      setBusy(false);
    }
  };

  // Phím tắt Space lật thẻ, 1-4 chấm độ nhớ FSRS
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space" && !flipped) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void handleRate(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, flipped, handleRate]);

  if (loading || !queue) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải Kho Luyện Lại FSRS...
      </div>
    );
  }

  const filterButtons: Array<{ id: FilterType; label: string; count: number }> = [
    { id: "all", label: "Tất cả đến hạn", count: queue.counts.due },
    { id: "vocab", label: "Từ & Cụm", count: queue.counts.vocab },
    { id: "grammar", label: "Ngữ pháp", count: queue.counts.grammar },
    { id: "upgrade", label: "Nâng cấp B2", count: queue.counts.upgrade },
    { id: "mistake", label: "Câu từng sai", count: queue.counts.mistake },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 py-2 lg:overflow-hidden">
      {/* Thanh lọc 4-trong-1 */}
      <div className="card-elevated flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {filterButtons.map((fb) => (
            <button
              key={fb.id}
              type="button"
              onClick={() => {
                setFilter(fb.id);
                setFlipped(false);
                setTypedAttempt("");
              }}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                filter === fb.id
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {fb.label}{" "}
              <span className="font-mono-num ml-1 opacity-80">({fb.count})</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setIncludeUpcoming((v) => !v);
            setFlipped(false);
            setTypedAttempt("");
          }}
          className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
            includeUpcoming
              ? "border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]"
              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          }`}
        >
          {includeUpcoming
            ? `Đang ôn cả thẻ sắp tới (${queue.counts.total})`
            : `Ôn trước (tổng ${queue.counts.total} thẻ)`}
        </button>
      </div>

      {/* Khung thẻ chính */}
      <div className="card-elevated flex min-h-0 flex-1 flex-col justify-between rounded-2xl p-4 sm:p-5">
        {!current ? (
          <div className="my-auto mx-auto max-w-md space-y-3 text-center">
            <div className="mx-auto w-fit rounded-full bg-[var(--success-soft)] px-3 py-1 text-[12px] font-bold text-[var(--success)]">
              Hoàn tất 100% lịch ôn hôm nay
            </div>
            <h2 className="text-[18px] font-bold text-[var(--ink-primary)]">
              Không còn thẻ lỗi sai nào đến hạn
            </h2>
            <p className="text-[13px] text-[var(--ink-secondary)]">
              Thuật toán FSRS đã lên lịch ôn đúng thời điểm sắp quên. Nếu bạn vẫn còn hứng học tiếp (Overdrive), bấm nút bên dưới để ôn trước các thẻ sắp tới.
            </p>
            {queue.upcomingItems.length > 0 && (
              <button
                type="button"
                onClick={() => setIncludeUpcoming(true)}
                className="cursor-pointer rounded-lg bg-[var(--gold)] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90"
              >
                Ôn trước {queue.upcomingItems.length} thẻ sắp tới (Overdrive)
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Header của thẻ đang ôn */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                    TYPE_META[current.itemType].cls
                  }`}
                >
                  {current.front.label || TYPE_META[current.itemType].label}
                </span>
                {current.grammarCode && (
                  <span className="font-mono-num rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--danger)]">
                    {current.grammarCode}
                  </span>
                )}
                <span className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                  Còn {pool.length} thẻ trong lượt
                </span>
              </div>

              <div className="flex items-center gap-2">
                {current.back.answer && (
                  <button
                    type="button"
                    onClick={() =>
                      void playNeuralSpeech(current.back.answer!, { accent: "US", gender: "female" })
                    }
                    className="flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <IconVolume />
                    <span>Nghe</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteCard}
                  className="cursor-pointer rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11.5px] text-[var(--ink-muted)] hover:border-red-500/40 hover:text-[var(--danger)]"
                >
                  Đã thuộc hẳn (Xóa)
                </button>
              </div>
            </div>

            {/* Nội dung mặt trước / mặt sau */}
            <div className="my-auto mx-auto w-full max-w-2xl space-y-4">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  {TYPE_META[current.itemType].promptTitle}
                </div>
                <div className="mt-2 text-[17px] font-bold leading-snug text-[var(--ink-primary)]">
                  {current.front.prompt}
                </div>
              </div>

              {!flipped ? (
                <div className="space-y-3 text-center">
                  <input
                    type="text"
                    value={typedAttempt}
                    onChange={(e) => setTypedAttempt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setFlipped(true);
                      }
                    }}
                    placeholder="Thử gõ nhanh đáp án trước khi lật (hoặc bấm Space để xem luôn)..."
                    spellCheck={false}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-center text-[14px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="cursor-pointer rounded-lg bg-[var(--accent)] px-5 py-2 text-[13px] font-semibold text-white hover:opacity-90"
                  >
                    Kiểm tra đáp án (Space)
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-500/35 bg-[var(--success-soft)] p-4">
                    <div className="text-[11px] font-semibold uppercase text-[var(--success)]">
                      Đáp án chuẩn B2
                    </div>
                    <div className="mt-1 text-[16px] font-bold text-[var(--ink-primary)]">
                      {current.back.answer}
                    </div>
                    {typedAttempt.trim() && (
                      <div className="mt-1.5 text-[12px] text-[var(--ink-secondary)]">
                        Bạn vừa gõ: <strong className="text-[var(--ink-primary)]">{typedAttempt}</strong>
                      </div>
                    )}
                    <div className="mt-2.5 border-t border-emerald-500/20 pt-2">
                      <DualLangText
                        en={current.back.en ?? ""}
                        vi={current.back.vi ?? ""}
                        defaultLang={explainDefaultLang}
                      />
                    </div>
                  </div>

                  {(current.grammarCode ||
                    current.itemType === "grammar" ||
                    current.itemType === "mistake") && (
                    <QuestionDocLinkBar
                      compact
                      input={{
                        code: current.grammarCode,
                        prompt: current.front.prompt,
                        answer: current.back.answer,
                        explainEn: current.back.en,
                        explainVi: current.back.vi,
                        skill: current.skill,
                      }}
                    />
                  )}

                  <div className="space-y-1.5">
                    <div className="text-center text-[11.5px] text-[var(--ink-muted)]">
                      Chọn mức độ nhớ (phím 1–4) để FSRS xếp lịch ôn lại:
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { r: 1 as const, label: "1 · Quên", cls: "border-red-500/40 text-[var(--danger)] hover:bg-[var(--danger-soft)]" },
                        { r: 2 as const, label: "2 · Khó", cls: "border-amber-500/40 text-[var(--gold)] hover:bg-[var(--gold-soft)]" },
                        { r: 3 as const, label: "3 · Tốt", cls: "border-emerald-500/40 text-[var(--success)] hover:bg-[var(--success-soft)]" },
                        { r: 4 as const, label: "4 · Dễ", cls: "border-indigo-500/40 text-[var(--accent)] hover:bg-[var(--accent-soft)]" },
                      ].map((btn) => (
                        <button
                          key={btn.r}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRate(btn.r)}
                          className={`cursor-pointer rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] font-semibold transition disabled:opacity-40 ${btn.cls}`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-2.5 text-[11.5px] text-[var(--ink-muted)]">
              {toast ?? "Mẹo: Dùng Space lật thẻ → bấm phím 1/2/3/4 để chạy chuỗi ôn lại siêu nhanh."}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
