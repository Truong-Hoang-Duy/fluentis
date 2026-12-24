import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { playNeuralSpeech } from "../../lib/audio";
import {
  GRAMMAR_DOCS,
  getGrammarCategoryDoc,
  resolveQuestionDocLink,
  type GrammarCategoryDoc,
  type GrammarTopicDoc,
  type QuestionDocLinkInput,
} from "../../lib/grammarDocs";
import type { GrammarCode } from "../../types/vstep";
import { IconBookOpen, IconCompass, IconVolume, IconX } from "../common/Icons";
import { Badge, Button } from "../ui/Primitives";

export interface DocTarget {
  code: GrammarCode;
  topicId?: string;
}

interface GrammarDocNavContextValue {
  openDocDrawer: (target: DocTarget) => void;
  openDocInGuide: (target: DocTarget) => void;
}

export const GrammarDocNavContext = createContext<GrammarDocNavContextValue>({
  openDocDrawer: () => {},
  openDocInGuide: () => {},
});

export function useGrammarDocNav() {
  return useContext(GrammarDocNavContext);
}

/**
 * Thanh liên kết đặt ngay dưới phần giải thích của MỌI câu hỏi (dù trả lời Đúng hay Sai),
 * giúp trỏ thẳng tới bài Tài liệu Ngữ pháp / Cấu trúc đã biên soạn sẵn.
 */
export function QuestionDocLinkBar({
  input,
  onInspectFallback,
  compact = false,
}: {
  input: QuestionDocLinkInput;
  onInspectFallback?: (code: GrammarCode) => void;
  compact?: boolean;
}) {
  const { openDocDrawer, openDocInGuide } = useGrammarDocNav();
  const resolved = useMemo(() => resolveQuestionDocLink(input), [input]);

  return (
    <div
      className={`flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/55 ${
        compact ? "px-3 py-2" : "px-3.5 py-2.5"
      } sm:flex-row sm:items-center`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2 py-0.5 text-[10.5px] font-bold text-white">
            <IconBookOpen className="h-3 w-3" />
            <span>Tài liệu · {resolved.code}</span>
          </span>
          <span className="text-[12.5px] font-bold text-[var(--ink-primary)]">
            {resolved.topic.titleVi}
          </span>
        </div>
        <div className="font-mono-num mt-1 truncate text-[11.5px] text-[var(--ink-secondary)]">
          Công thức: {resolved.topic.formula}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            openDocDrawer({ code: resolved.code, topicId: resolved.topic.id });
            onInspectFallback?.(resolved.code);
          }}
          className="cursor-pointer rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-2xs transition hover:opacity-90"
        >
          Đọc bài giảng tại chỗ
        </button>
        <button
          type="button"
          onClick={() => openDocInGuide({ code: resolved.code, topicId: resolved.topic.id })}
          className="cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          title="Mở toàn bộ chuyên đề này trong trang Cẩm nang"
        >
          Cẩm nang ↗
        </button>
      </div>
    </div>
  );
}

export function GrammarTopicArticleCard({
  topic,
  highlighted = false,
  innerRef,
}: {
  topic: GrammarTopicDoc;
  highlighted?: boolean;
  innerRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={innerRef}
      className={`rounded-2xl border p-4 transition ${
        highlighted
          ? "border-[var(--accent)] bg-[var(--accent-soft)]/35 ring-2 ring-[var(--accent)]/25"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={highlighted ? "accent" : "neutral"}>{topic.shortBadgeVi}</Badge>
          {highlighted && (
            <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10.5px] font-bold text-white">
              Đang xem từ câu hỏi
            </span>
          )}
        </div>
      </div>

      <h3 className="mt-2 text-[15px] font-bold leading-snug text-[var(--ink-primary)]">
        {topic.titleVi}
      </h3>

      {/* Hộp công thức đóng khung */}
      <div className="mt-2.5 rounded-xl border border-[var(--accent)]/25 bg-[var(--bg-canvas)] px-3.5 py-2.5">
        <div className="text-[10.5px] font-bold tracking-wider text-[var(--accent)] uppercase">
          Công thức cốt lõi
        </div>
        <div className="font-mono-num mt-0.5 text-[13px] font-semibold text-[var(--ink-primary)]">
          {topic.formula}
        </div>
      </div>

      {/* Giải thích bản chất */}
      <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
        {topic.summaryVi}
      </p>

      {/* Dấu hiệu nhận biết nhanh */}
      <div className="mt-3">
        <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
          Dấu hiệu nhận biết nhanh trong câu
        </div>
        <ul className="mt-1.5 space-y-1 text-[12.5px] text-[var(--ink-primary)]">
          {topic.signals.map((sig) => (
            <li key={sig} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
              <span>{sig}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Ví dụ Sai -> Đúng đối chiếu */}
      <div className="mt-3 space-y-2">
        <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
          Ví dụ thực tế chuẩn đề thi
        </div>
        {topic.examples.map((ex, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[12.5px]"
          >
            {ex.wrong && (
              <div className="mb-1 text-[var(--danger)] line-through opacity-90">
                ✗ {ex.wrong}
              </div>
            )}
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-[var(--success)]">✓ {ex.right}</div>
              <button
                type="button"
                onClick={() =>
                  void playNeuralSpeech(ex.right, { accent: "UK", gender: "female" })
                }
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                title="Nghe phát âm câu chuẩn"
              >
                <IconVolume className="h-3 w-3" />
                <span>Nghe</span>
              </button>
            </div>
            <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">→ {ex.noteVi}</p>
          </div>
        ))}
      </div>

      {/* Bẫy phòng thi */}
      <div className="mt-3 rounded-xl border border-amber-500/35 bg-[var(--gold-soft)]/60 px-3 py-2 text-[12px] leading-relaxed text-[var(--ink-primary)]">
        <strong className="text-[var(--gold)]">⚠ Bẫy phòng thi: </strong>
        {topic.examTrapVi}
      </div>
    </div>
  );
}

/**
 * Ngăn trượt (Slide-over Drawer) mở ngay bên phải màn hình khi đang làm đề/ôn bài,
 * không làm mất trạng thái câu hỏi đang làm dở.
 */
export function GrammarReferenceDrawer({
  target,
  onClose,
  onSelectCategory,
  onOpenFullGuide,
}: {
  target: DocTarget | null;
  onClose: () => void;
  onSelectCategory: (next: DocTarget) => void;
  onOpenFullGuide: (target: DocTarget) => void;
}) {
  const activeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!target) return;
    const timer = window.setTimeout(() => {
      activeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  if (!target) return null;

  const category = getGrammarCategoryDoc(target.code);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-2xl"
      >
        {/* Header cố định */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">Tài liệu biên soạn · {category.code}</Badge>
              <span className="text-[11.5px] text-[var(--ink-muted)]">
                {category.examFrequencyVi}
              </span>
            </div>
            <h2 className="mt-1 text-[17px] font-bold text-[var(--ink-primary)]">
              {category.nameVi}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
              {category.taglineVi}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="soft"
              size="xs"
              leftIcon={<IconCompass className="h-3.5 w-3.5" />}
              onClick={() => onOpenFullGuide(target)}
            >
              Mở trang Cẩm nang
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              title="Đóng tài liệu để làm tiếp (Esc)"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thanh chuyển nhanh sang các chuyên đề G01–G11 khác */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-5 py-2">
          {GRAMMAR_DOCS.map((cat) => {
            const active = cat.code === category.code;
            return (
              <button
                key={cat.code}
                type="button"
                onClick={() =>
                  onSelectCategory({ code: cat.code, topicId: cat.topics[0]?.id })
                }
                className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {cat.code} · {cat.nameVi.split("(")[0].trim()}
              </button>
            );
          })}
        </div>

        {/* Nội dung cuộn */}
        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {/* Quy tắc nhớ 10 giây */}
          <div className="rounded-2xl border border-emerald-500/35 bg-[var(--success-soft)]/55 p-3.5 text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
            <strong className="text-[var(--success)]">⚡ Quy tắc nhớ nhanh 10 giây: </strong>
            {category.quickRuleVi}
          </div>

          {category.topics.map((tp) => {
            const isTarget = target.topicId
              ? tp.id === target.topicId
              : tp.id === category.topics[0]?.id;
            return (
              <GrammarTopicArticleCard
                key={tp.id}
                topic={tp}
                highlighted={isTarget}
                innerRef={isTarget ? activeRef : undefined}
              />
            );
          })}
        </div>

        {/* Footer đóng nhanh để quay lại câu đang làm */}
        <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3 text-[12px]">
          <span className="text-[var(--ink-muted)]">
            Bài đang làm bên dưới vẫn được giữ nguyên tiến độ.
          </span>
          <Button variant="primary" size="sm" onClick={onClose}>
            Đóng & Tiếp tục làm bài
          </Button>
        </div>
      </aside>
    </div>
  );
}

/**
 * Toàn bộ chuyên mục "📚 Tài liệu Ngữ pháp & Cấu trúc B1–B2" nằm trong trang Cẩm nang (/huong-dan).
 */
export function GrammarHandbookSection({
  initialTarget,
  onPracticeGrammar,
}: {
  initialTarget?: DocTarget | null;
  onPracticeGrammar?: () => void;
}) {
  const [selectedCode, setSelectedCode] = useState<GrammarCode | "ALL">(
    initialTarget?.code ?? "ALL"
  );
  const [search, setSearch] = useState("");
  const topicRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!initialTarget) return;
    setSelectedCode(initialTarget.code);
    if (initialTarget.topicId) {
      const tid = initialTarget.topicId;
      const timer = window.setTimeout(() => {
        topicRefs.current[tid]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 90);
      return () => window.clearTimeout(timer);
    }
  }, [initialTarget]);

  const filteredCategories = useMemo<GrammarCategoryDoc[]>(() => {
    const q = search.trim().toLowerCase();
    const base =
      selectedCode === "ALL"
        ? GRAMMAR_DOCS
        : GRAMMAR_DOCS.filter((c) => c.code === selectedCode);
    if (!q) return base;

    return base
      .map((cat) => {
        const catMatches =
          cat.nameVi.toLowerCase().includes(q) ||
          cat.quickRuleVi.toLowerCase().includes(q) ||
          cat.code.toLowerCase().includes(q);
        if (catMatches) return cat;
        const matchedTopics = cat.topics.filter(
          (t) =>
            t.titleVi.toLowerCase().includes(q) ||
            t.formula.toLowerCase().includes(q) ||
            t.summaryVi.toLowerCase().includes(q) ||
            t.signals.some((s) => s.toLowerCase().includes(q))
        );
        return { ...cat, topics: matchedTopics };
      })
      .filter((cat) => cat.topics.length > 0);
  }, [search, selectedCode]);

  return (
    <div className="space-y-4">
      {/* Thanh tìm kiếm & Lọc chuyên đề G01–G11 */}
      <div className="card-elevated space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
              Kho Tài liệu Ngữ pháp & Cấu trúc Trọng tâm B1–B2 (G01–G11)
            </h2>
            <p className="text-[12.5px] text-[var(--ink-secondary)]">
              Biên soạn đầy đủ công thức, dấu hiệu nhận biết, ví dụ đối chiếu Đúng/Sai và bẫy phòng thi — liên kết trực tiếp với mọi câu hỏi trong đề luyện hằng ngày.
            </p>
          </div>
          {onPracticeGrammar && (
            <Button variant="primary" size="sm" onClick={onPracticeGrammar}>
              Luyện trắc nghiệm Ngữ pháp →
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm nhanh: hiện tại hoàn thành, by the time, look forward to, although, would rather..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCode("ALL")}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
              selectedCode === "ALL"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Tất cả (11 chuyên đề)
          </button>
          {GRAMMAR_DOCS.map((cat) => (
            <button
              key={cat.code}
              type="button"
              onClick={() => setSelectedCode(cat.code)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                selectedCode === cat.code
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {cat.code} · {cat.nameVi.split("(")[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách bài biên soạn */}
      {filteredCategories.length === 0 ? (
        <div className="card-elevated rounded-2xl p-8 text-center text-[13px] text-[var(--ink-muted)]">
          Không tìm thấy cấu trúc khớp từ khóa "{search}". Hãy thử gõ tên thì, liên từ hoặc mã G01–G11.
        </div>
      ) : (
        filteredCategories.map((cat) => (
          <section key={cat.code} className="card-elevated overflow-hidden rounded-2xl">
            <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="dark">{cat.code}</Badge>
                <span className="text-[11.5px] font-medium text-[var(--ink-muted)]">
                  {cat.examFrequencyVi}
                </span>
              </div>
              <h3 className="mt-1 text-[17px] font-bold text-[var(--ink-primary)]">
                {cat.nameVi}
              </h3>
              <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
                <strong className="text-[var(--success)]">⚡ Tóm tắt 10s:</strong>{" "}
                {cat.quickRuleVi}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5">
              {cat.topics.map((tp) => (
                <GrammarTopicArticleCard
                  key={tp.id}
                  topic={tp}
                  highlighted={initialTarget?.topicId === tp.id}
                  innerRef={(el) => {
                    topicRefs.current[tp.id] = el;
                  }}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
