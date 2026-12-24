import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type WritingExerciseRecord } from "../../lib/api";
import { formatExamScoreFull } from "../../lib/examUtils";
import { pickNextExercise, staleContentNoticeVi } from "../../lib/exercisePicker";
import { checkRegister, detectPartRegister } from "../../lib/registerCheck";
import {
  B2_COMPLEX_MARKERS,
  B2_CONNECTORS,
  WRITING_TEMPLATES,
} from "../../lib/writingTemplates";
import type { ExamTrack } from "../../types/vstep";
import { DetailModal } from "../common/DetailModal";
import { DualLangText } from "../common/DualLangText";
import { IconBookOpen } from "../common/Icons";
import type { PracticeFocus } from "../layout/GuidedSessionBar";

interface WritingViewProps {
  focus?: PracticeFocus | null;
  currentDay: number;
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function isPart4(part: { id: string; label: string; register?: "formal" | "informal" }): boolean {
  return part.id.toLowerCase().includes("p4") || detectPartRegister(part) !== null;
}

/** Bài nộp gần nhất đã có Part 4 chưa (để ngày chẵn viết tiếp Part 4 của đề hôm qua) */
function hasPart4Answer(ex: WritingExerciseRecord): boolean {
  const p4Parts = (ex.content.aptisParts ?? []).filter(isPart4);
  if (p4Parts.length === 0) return true;
  const ans = ex.latestSubmission?.userAnswer?.partsAnswer ?? {};
  return p4Parts.every((p) => countWords(ans[p.id] ?? "") >= Math.min(8, p.minWords));
}

/**
 * Chọn đề theo bước học:
 *  - writing_rewrite: đề có bài ĐÃ CHẤM gần nhất (chưa nộp bản viết lại)
 *  - writing_part4: ưu tiên đề hôm qua đã làm Part 1–3 nhưng chưa có Part 4
 *  - còn lại: đề CHƯA làm (theo ngày học), hết đề mới mới mở lại đề cũ
 */
function chooseWritingExercise(
  items: WritingExerciseRecord[],
  focus: PracticeFocus | null | undefined,
  currentDay: number
): { id: string | null; isFresh: boolean; noteVi: string | null } {
  if (focus === "writing_rewrite") {
    const graded = items
      .filter((i) => i.latestSubmission?.status === "graded" && i.latestGraded)
      .sort((a, b) =>
        (b.latestGraded?.gradedAt ?? "").localeCompare(a.latestGraded?.gradedAt ?? "")
      );
    if (graded[0]) {
      return {
        id: graded[0].id,
        isFresh: true,
        noteVi:
          "Bước Viết lại: đọc nhận xét ở tab Kết quả chấm, rồi bấm \"Viết lại theo nhận xét\" — sửa đúng các lỗi đã chỉ ra và nộp lại để Antigravity so sánh.",
      };
    }
    const pick = pickNextExercise(items, currentDay);
    return {
      id: pick.item?.id ?? null,
      isFresh: pick.isFresh,
      noteVi:
        "Chưa có bài viết nào được chấm để viết lại. Nộp một bài rồi nhắn Antigravity \"Chấm bài vừa nộp\"; trong lúc chờ, hãy viết tiếp đề này.",
    };
  }

  if (focus === "writing_part4") {
    const continuing = items
      .filter((i) => (i.attemptCount ?? 0) > 0 && !hasPart4Answer(i))
      .sort((a, b) => (b.lastAttemptAt ?? "").localeCompare(a.lastAttemptAt ?? ""));
    if (continuing[0]) {
      return {
        id: continuing[0].id,
        isFresh: true,
        noteVi: "Tiếp tục đề hôm trước: bạn đã làm Part 1–3, hôm nay viết Part 4 (2 email).",
      };
    }
  }

  const pick = pickNextExercise(items, currentDay);
  return { id: pick.item?.id ?? null, isFresh: pick.isFresh, noteVi: null };
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function WritingView({
  focus,
  currentDay,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
}: WritingViewProps) {
  const [examTrack, setExamTrack] = useState<ExamTrack | null>(null);
  const [items, setItems] = useState<WritingExerciseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [openedFresh, setOpenedFresh] = useState(true);
  const [selectionNote, setSelectionNote] = useState<string | null>(null);
  // Mã bài đã chấm mà bản đang soạn sẽ viết lại theo nhận xét
  const [rewriteOf, setRewriteOf] = useState<string | null>(null);
  const choiceKeyRef = useRef<string | null>(null);
  const [scaffoldLevel, setScaffoldLevel] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState("");
  const [partsDraft, setPartsDraft] = useState<Record<string, string>>({});
  const [focusedPartId, setFocusedPartId] = useState<string>("");
  const [showPromptVi, setShowPromptVi] = useState(true);
  const [rightTab, setRightTab] = useState<"editor" | "grading">("editor");
  const [gradingTab, setGradingTab] = useState<"diff" | "upgrades" | "model">("diff");
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [activeTemplateId, setActiveTemplateId] = useState("task1-informal");
  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [savedUpgradeIdx, setSavedUpgradeIdx] = useState<Record<number, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const loadWriting = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getWritingExercises();
      setExamTrack(res.exam);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWriting();
  }, [loadWriting]);

  // Chọn đề theo bước học (1 lần cho mỗi bước; tải lại sau khi nộp sẽ không đổi đề đang làm)
  useEffect(() => {
    if (items.length === 0) return;
    const key = focus ?? "default";
    if (choiceKeyRef.current === key) return;
    choiceKeyRef.current = key;
    const choice = chooseWritingExercise(items, focus, currentDay);
    setSelectionNote(choice.noteVi);
    setOpenedFresh(choice.isFresh);
    setRewriteOf(null);
    if (choice.id) setSelectedId(choice.id);
  }, [items, focus, currentDay]);

  const exercise = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  const aptisParts = exercise?.content.aptisParts ?? null;

  // Tải lại nháp từ localStorage hoặc bài nộp gần nhất khi đổi đề
  useEffect(() => {
    if (!exercise) return;
    const storageKey = `vstep_writing_draft_${exercise.id}`;
    const partsStorageKey = `vstep_writing_parts_${exercise.id}`;
    let savedDraft = "";
    let savedParts: Record<string, string> | null = null;
    try {
      savedDraft = localStorage.getItem(storageKey) ?? "";
      const rawParts = localStorage.getItem(partsStorageKey);
      if (rawParts) savedParts = JSON.parse(rawParts) as Record<string, string>;
    } catch {
      /* ignore */
    }
    const subText = exercise.latestSubmission?.userAnswer?.text ?? "";
    const subParts = exercise.latestSubmission?.userAnswer?.partsAnswer ?? null;
    setDraft(savedDraft || subText);
    setPartsDraft(savedParts ?? subParts ?? {});
    if (exercise.content.aptisParts && exercise.content.aptisParts.length > 0) {
      setFocusedPartId(exercise.content.aptisParts[0].id);
    }
    setElapsedSec(0);
    setShowPromptVi(true);
    setSubmitBanner(null);
    setSavedUpgradeIdx({});
    if (exercise.content.templateId) {
      setActiveTemplateId(exercise.content.templateId);
    }
    if (exercise.latestSubmission?.status === "graded") {
      setRightTab("grading");
    } else {
      setRightTab("editor");
    }
  }, [exercise]);

  // Bước học chỉ định phần cần làm: Part 4 (ngày chẵn) hoặc Part 1–3 (ngày lẻ) → focus & cuộn tới phần đó
  useEffect(() => {
    if (!exercise?.content.aptisParts?.length) return;
    const parts = exercise.content.aptisParts;
    const target =
      focus === "writing_part4"
        ? parts.find(isPart4)
        : focus === "writing_parts123"
          ? parts.find((p) => !isPart4(p))
          : null;
    if (!target) return;
    setFocusedPartId(target.id);
    window.setTimeout(() => {
      document
        .getElementById(`writing-part-${target.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [exercise?.id, exercise?.content.aptisParts, focus]);

  // Tự lưu nháp khi đang gõ để tránh mất bài
  useEffect(() => {
    if (!exercise) return;
    try {
      localStorage.setItem(`vstep_writing_draft_${exercise.id}`, draft);
      if (aptisParts) {
        localStorage.setItem(`vstep_writing_parts_${exercise.id}`, JSON.stringify(partsDraft));
      }
    } catch {
      /* ignore */
    }
  }, [aptisParts, draft, exercise, partsDraft]);

  // Đồng hồ đếm thời gian làm bài
  useEffect(() => {
    if (!exercise || rightTab !== "editor") return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [exercise, rightTab]);

  // Đồng bộ ngữ cảnh với Góc Gia Sư Antigravity
  useEffect(() => {
    if (!exercise) return;
    onContextChange(
      `Viết luận · ${exercise.title}`,
      exercise.latestSubmission?.status === "pending_grading"
        ? `Chấm bài Writing (${exercise.title}) tôi vừa nộp trên Fluentis, gắn mã lỗi G01–G11 (G11 = giọng văn trang trọng/thân mật) và gợi ý nâng cấp A2 → B2.`
        : `Tôi đang viết bài "${exercise.title}" (${exercise.part}). Hãy gợi ý cho tôi 3 ý tưởng ngắn và 5 cụm từ B2 dễ dùng cho đề này.`
    );
  }, [exercise, onContextChange]);

  const effectiveText = useMemo(() => {
    if (!aptisParts || aptisParts.length === 0) return draft;
    return aptisParts
      .map((p) => {
        const ans = (partsDraft[p.id] ?? "").trim();
        return ans ? `[${p.label}]\n${ans}` : "";
      })
      .filter(Boolean)
      .join("\n\n");
  }, [aptisParts, draft, partsDraft]);

  // Live B2 Power-Up Checklist
  const liveStats = useMemo(() => {
    if (!exercise) {
      return { words: 0, paragraphs: 0, connectors: [] as string[], complex: [] as string[] };
    }
    const words = countWords(effectiveText);
    const paragraphs = effectiveText
      .split(/\n\s*\n|\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0).length;
    const lower = ` ${effectiveText.toLowerCase()} `;
    const connectors = B2_CONNECTORS.filter((c) => lower.includes(c));
    const complex = B2_COMPLEX_MARKERS.filter((m) => lower.includes(m));
    return { words, paragraphs, connectors, complex };
  }, [effectiveText, exercise]);

  const insertTextAtCursor = (snippet: string) => {
    if (aptisParts && aptisParts.length > 0) {
      const targetKey = focusedPartId || aptisParts[aptisParts.length - 1].id;
      setPartsDraft((prev) => {
        const cur = prev[targetKey] ?? "";
        return { ...prev, [targetKey]: cur ? `${cur} ${snippet}` : snippet };
      });
      setRightTab("editor");
      return;
    }
    const el = editorRef.current;
    if (!el) {
      setDraft((prev) => (prev ? `${prev} ${snippet}` : snippet));
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const needsSpaceBefore = start > 0 && !/\s/.test(draft[start - 1]);
    const inserted = `${needsSpaceBefore ? " " : ""}${snippet}`;
    const next = draft.slice(0, start) + inserted + draft.slice(end);
    setDraft(next);
    setRightTab("editor");
    setTimeout(() => {
      el.focus();
      const pos = start + inserted.length;
      el.setSelectionRange(pos, pos);
    }, 20);
  };

  const handleSubmitWriting = async () => {
    if (!exercise || submitting || liveStats.words < 10) return;
    setSubmitting(true);
    setSubmitBanner("Đang lưu bài viết...");
    try {
      const res = await api.submitWriting({
        exerciseId: exercise.id,
        text: effectiveText,
        partsAnswer: aptisParts ? partsDraft : undefined,
        wordCount: liveStats.words,
        scaffoldLevel,
        durationSec: Math.max(0, elapsedSec),
        ...(rewriteOf ? { rewriteOf } : {}),
      });
      setSubmitBanner(
        `Đã nộp bài (${res.submissionId})! Quay lại chat nhắn: "Chấm bài vừa nộp".`
      );
      setRewriteOf(null);
      await loadWriting();
      onProgressUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveUpgrade = async (
    idx: number,
    up: { a2: string; b2: string; noteEn: string; noteVi: string }
  ) => {
    await api.saveReviewCard({
      itemType: "upgrade",
      skill: "writing",
      frontLabel: "Nâng cấp A2 → B2",
      frontPrompt: up.a2,
      backAnswer: up.b2,
      backEn: up.noteEn,
      backVi: up.noteVi,
      sourceExerciseId: exercise?.id,
    });
    setSavedUpgradeIdx((prev) => ({ ...prev, [idx]: true }));
    onProgressUpdated();
  };

  if (loading || !exercise) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải Writing Studio...
      </div>
    );
  }

  const latestSub = exercise.latestSubmission;
  const isGraded = latestSub?.status === "graded" && latestSub.grading;
  const isPending = latestSub?.status === "pending_grading";
  const activeTemplate =
    WRITING_TEMPLATES.find((t) => t.id === activeTemplateId) ?? WRITING_TEMPLATES[0];

  // Viết lại theo nhận xét: nạp lại đúng bài đã chấm để sửa các lỗi đã chỉ ra
  const startRewrite = () => {
    const graded =
      exercise.latestGraded ?? (latestSub?.status === "graded" ? latestSub : null);
    if (graded) {
      setRewriteOf(graded.id);
      setDraft(graded.userAnswer.text ?? "");
      setPartsDraft(graded.userAnswer.partsAnswer ?? {});
    }
    setElapsedSec(0);
    setRightTab("editor");
  };

  // Kiểm tra giọng văn (register) cho các phần email Part 4
  const registerParts = (aptisParts ?? [])
    .map((p) => ({ part: p, target: detectPartRegister(p) }))
    .filter((x): x is { part: (typeof x)["part"]; target: "formal" | "informal" } =>
      Boolean(x.target)
    );
  const registerIssuesByPart: Record<string, ReturnType<typeof checkRegister>> = {};
  for (const { part, target } of registerParts) {
    registerIssuesByPart[part.id] = checkRegister(partsDraft[part.id] ?? "", target);
  }
  const registerWarnCount = Object.values(registerIssuesByPart).reduce(
    (n, list) => n + list.filter((i) => i.severity === "warn").length,
    0
  );
  const registerReady =
    registerParts.length > 0 &&
    registerParts.every(({ part }) => countWords(partsDraft[part.id] ?? "") >= 8);

  const checklist = [
    {
      label: `Số từ an toàn (≥ ${exercise.content.safeWords}w)`,
      ok: liveStats.words >= exercise.content.safeWords,
      detail: `${liveStats.words}/${exercise.content.safeWords}`,
    },
    {
      label: `Bố cục chuẩn (≥ ${exercise.content.minParagraphs} đoạn)`,
      ok: liveStats.paragraphs >= exercise.content.minParagraphs,
      detail: `${liveStats.paragraphs} đoạn`,
    },
    {
      label: "Từ nối B2 (Furthermore, However...)",
      ok: liveStats.connectors.length >= 2,
      detail: `${liveStats.connectors.length}/2`,
    },
    {
      label: "Câu phức ăn điểm B2 (which, although, if...)",
      ok: liveStats.complex.length >= 2,
      detail: `${liveStats.complex.length}/2`,
    },
    ...(registerParts.length > 0
      ? [
          {
            label: "Giọng văn Part 4 (thân mật ↔ trang trọng)",
            ok: registerReady && registerWarnCount === 0,
            detail: registerReady ? `${registerWarnCount} cảnh báo` : "chưa viết",
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      {/* Thanh trên: Chọn đề + 3 cấp Giàn giáo + Template B2 + Đồng hồ */}
      <div className="card-elevated flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {items.map((it) => {
            const active = it.id === exercise.id;
            const badge =
              it.latestSubmission?.status === "graded" && it.latestSubmission.scoreVstep != null
                ? examTrack
                  ? formatExamScoreFull(it.latestSubmission.scoreVstep, examTrack, "writing")
                  : it.latestSubmission.scoreVstep.toFixed(1)
                : it.latestSubmission?.status === "pending_grading"
                  ? "Chờ"
                  : (it.attemptCount ?? 0) === 0
                    ? "mới"
                    : null;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  setSelectedId(it.id);
                  setOpenedFresh((it.attemptCount ?? 0) === 0 || it.id === exercise.id);
                  setRewriteOf(null);
                  setSelectionNote(null);
                }}
                className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {it.part.split("·")[0].trim()} · {it.level}
                {badge && (
                  <span className="font-mono-num ml-1.5 rounded bg-[var(--bg-surface)] px-1 text-[10.5px] text-[var(--success)]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* 3 cấp độ Giàn giáo */}
          <div className="flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
            {[
              { lv: 1 as const, label: "1. Hướng dẫn" },
              { lv: 2 as const, label: "2. Dàn ý" },
              { lv: 3 as const, label: `3. Thi ${examTrack?.name.split(" ")[0] ?? "thật"}` },
            ].map((s) => (
              <button
                key={s.lv}
                type="button"
                onClick={() => setScaffoldLevel(s.lv)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2 py-0.5 font-medium transition ${
                  scaffoldLevel === s.lv
                    ? "bg-[var(--bg-surface)] font-semibold text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
          >
            <IconBookOpen />
            <span>Template B2</span>
          </button>

          <span className="font-mono-num rounded-md bg-[var(--bg-subtle)] px-2 py-1 text-[11.5px] font-semibold text-[var(--ink-secondary)]">
            {formatClock(elapsedSec)} / {exercise.content.suggestedMinutes}p
          </span>
        </div>
      </div>

      {(selectionNote || !openedFresh) && (
        <div
          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11.5px] ${
            !openedFresh
              ? "bg-[var(--gold-soft)] text-[var(--gold)]"
              : "bg-[var(--accent-soft)] text-[var(--accent)]"
          }`}
        >
          {!openedFresh
            ? items.every((i) => (i.attemptCount ?? 0) > 0)
              ? staleContentNoticeVi("đề viết")
              : "Đề này bạn đã làm trước đây — các đề có nhãn \"mới\" là đề chưa làm."
            : selectionNote}
        </div>
      )}

      {/* Khung chính Split-Pane Responsive */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
        {/* Khung Trái (5/12): Đề bài + Giàn giáo + Live B2 Checklist */}
        <div className="card-elevated flex min-h-0 flex-col justify-between gap-2.5 rounded-2xl p-4 lg:col-span-5">
          <div className="thin-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {exercise.part}
                </div>
                <h2 className="mt-0.5 text-[14.5px] font-bold text-[var(--ink-primary)]">
                  {exercise.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPromptVi((v) => !v)}
                className="shrink-0 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
              >
                {showPromptVi ? "Ẩn dịch đề" : "Dịch đề"}
              </button>
            </div>

            <div className="whitespace-pre-line rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[13px] leading-relaxed text-[var(--ink-primary)]">
              {exercise.content.promptEn}
            </div>

            {showPromptVi && (
              <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                {exercise.content.promptVi}
              </div>
            )}

            {/* Giàn giáo Cấp 1: Khung từng đoạn + từ vựng tủ bấm chèn nhanh */}
            {scaffoldLevel === 1 && exercise.content.guidedSections && (
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
                  Khung gợi ý từng đoạn (bấm câu mở để chèn)
                </div>
                {exercise.content.guidedSections.map((sec) => (
                  <div
                    key={sec.step}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-bold text-[var(--ink-primary)]">
                        {sec.step}
                      </span>
                      <button
                        type="button"
                        onClick={() => insertTextAtCursor(sec.starterEn)}
                        className="cursor-pointer text-[11px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        + Chèn mở đoạn
                      </button>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                      {sec.hintVi}
                    </div>
                  </div>
                ))}

                {exercise.content.targetVocab && (
                  <div className="pt-1">
                    <div className="mb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                      Cụm từ ăn điểm nên gài vào bài (bấm để chèn):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {exercise.content.targetVocab.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => insertTextAtCursor(v)}
                          className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          + {v}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Từ vựng ăn điểm cho đề Aptis Multi-Part khi không có guidedSections */}
            {scaffoldLevel === 1 && !exercise.content.guidedSections && exercise.content.targetVocab && (
              <div className="pt-1">
                <div className="mb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                  Cụm từ ăn điểm B2 nên gài vào bài (bấm để chèn vào ô đang gõ):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {exercise.content.targetVocab.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => insertTextAtCursor(v)}
                      className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      + {v}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Giàn giáo Cấp 2: Chỉ dàn ý 3-4 gạch đầu dòng */}
            {scaffoldLevel === 2 && exercise.content.outlineBullets && (
              <div className="space-y-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <div className="text-[11.5px] font-semibold text-[var(--ink-primary)]">
                  Dàn ý nhanh (Level 2)
                </div>
                <ul className="list-disc space-y-1 pl-4 text-[12px] text-[var(--ink-secondary)]">
                  {exercise.content.outlineBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Cấp 3: Không gợi ý — giống phòng thi máy tính */}
            {scaffoldLevel === 3 && (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-3 text-[12px] text-[var(--ink-muted)]">
                Chế độ thi thật: đã ẩn toàn bộ khung gợi ý và từ vựng mẫu. Tập trung trả lời ĐỦ từng ý của đề, đúng giọng văn và soát lỗi trước khi nộp.
              </div>
            )}
          </div>

          {/* Live B2 Power-Up Checklist ghim cố định dưới khung trái */}
          <div className="shrink-0 space-y-1.5 border-t border-[var(--border-hairline)] pt-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Live B2 Checklist
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {checklist.map((c) => (
                <div
                  key={c.label}
                  className={`flex items-center justify-between gap-1 rounded-md border px-2 py-1 text-[11px] ${
                    c.ok
                      ? "border-emerald-500/40 bg-[var(--success-soft)] text-[var(--success)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <span className="truncate font-medium">{c.label}</span>
                  <span className="font-mono-num shrink-0 font-bold">{c.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Khung Phải (7/12): Editor tắt Spellcheck hoặc Kết quả chấm Git-Diff */}
        <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRightTab("editor")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                  rightTab === "editor"
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                Soạn bài (Tắt Spellcheck)
              </button>
              {isGraded && (
                <button
                  type="button"
                  onClick={() => setRightTab("grading")}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                    rightTab === "grading"
                      ? "bg-[var(--success)] text-white"
                      : "bg-[var(--success-soft)] text-[var(--success)]"
                  }`}
                >
                  Kết quả chấm ·{" "}
                  {latestSub?.scoreVstep != null && examTrack
                    ? formatExamScoreFull(latestSub.scoreVstep, examTrack, "writing")
                    : latestSub?.scoreVstep?.toFixed(1)}
                </button>
              )}
            </div>

            <div className="font-mono-num text-[12px]">
              <span
                className={`font-bold ${
                  liveStats.words >= exercise.content.safeWords
                    ? "text-[var(--success)]"
                    : liveStats.words >= exercise.content.minWords
                      ? "text-[var(--gold)]"
                      : "text-[var(--ink-primary)]"
                }`}
              >
                {liveStats.words}
              </span>
              <span className="text-[var(--ink-muted)]">
                {" "}
                / {exercise.content.minWords}+ từ (an toàn {exercise.content.safeWords})
              </span>
            </div>
          </div>

          {rightTab === "editor" ? (
            <>
              {rewriteOf && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-[11.5px] text-[var(--accent)]">
                  <span>
                    Đang VIẾT LẠI bài đã chấm ({rewriteOf}) — sửa đúng các lỗi ở tab Kết quả chấm rồi
                    nộp lại để so sánh tiến bộ.
                  </span>
                  <button
                    type="button"
                    onClick={() => setRewriteOf(null)}
                    className="shrink-0 cursor-pointer font-semibold underline"
                  >
                    Huỷ viết lại
                  </button>
                </div>
              )}
              {aptisParts && aptisParts.length > 0 ? (
                <div className="thin-scroll my-3 flex-1 space-y-3 overflow-y-auto pr-1">
                  {aptisParts.map((part) => {
                    const val = partsDraft[part.id] ?? "";
                    const wCount = countWords(val);
                    const inRange = wCount >= part.minWords && wCount <= part.maxWords;
                    const overRange = wCount > part.maxWords;
                    const registerTarget = detectPartRegister(part);
                    const registerIssues = registerIssuesByPart[part.id] ?? [];

                    return (
                      <div
                        key={part.id}
                        id={`writing-part-${part.id}`}
                        className={`rounded-xl border bg-[var(--bg-canvas)] p-3 transition ${
                          focusedPartId === part.id
                            ? "border-[var(--accent)]"
                            : "border-[var(--border-hairline)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                            {part.label}
                          </span>
                          <span
                            className={`font-mono-num rounded px-2 py-0.5 text-[11px] font-bold ${
                              inRange
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : overRange
                                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                  : "bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                            }`}
                          >
                            {wCount} / {part.minWords}–{part.maxWords} từ {inRange ? "✓" : ""}
                          </span>
                        </div>

                        {part.promptEn && (
                          <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                            {part.promptEn}
                          </p>
                        )}

                        {part.questions && (
                          <div className="mt-1 grid grid-cols-1 gap-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                            {part.questions.map((q) => (
                              <div key={q}>{q}</div>
                            ))}
                          </div>
                        )}

                        {scaffoldLevel < 3 && (
                          <div className="mt-1 text-[11px] text-[var(--accent)]">
                            Gợi ý: {part.hintVi}
                          </div>
                        )}

                        <textarea
                          rows={part.id.includes("p4_formal") ? 5 : part.id === "p3" ? 4 : 3}
                          value={val}
                          onFocus={() => setFocusedPartId(part.id)}
                          onChange={(e) =>
                            setPartsDraft((prev) => ({ ...prev, [part.id]: e.target.value }))
                          }
                          spellCheck={false}
                          autoCorrect="off"
                          autoCapitalize="off"
                          placeholder={part.placeholder ?? "Gõ câu trả lời tại đây..."}
                          className="mt-2 w-full resize-y rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[13.5px] leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                        />

                        {registerTarget && wCount >= 8 && (
                          <div className="mt-2 space-y-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
                            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                              Giọng văn ·{" "}
                              {registerTarget === "formal"
                                ? "Trang trọng (gửi quản lý)"
                                : "Thân mật (gửi bạn)"}
                            </div>
                            {registerIssues.length === 0 ? (
                              <div className="text-[11.5px] font-medium text-[var(--success)]">
                                ✓ Chưa thấy lỗi giọng văn nào theo mẫu kiểm tra.
                              </div>
                            ) : (
                              registerIssues.map((iss) => (
                                <div
                                  key={iss.id}
                                  className={`text-[11.5px] leading-snug ${
                                    iss.severity === "warn"
                                      ? "text-[var(--danger)]"
                                      : "text-[var(--ink-secondary)]"
                                  }`}
                                >
                                  {iss.severity === "warn" ? "⚠ " : "• "}
                                  {iss.messageVi}
                                  {iss.found && iss.found.length > 0 && (
                                    <span className="font-mono-num ml-1 text-[11px] opacity-80">
                                      ({iss.found.join(" · ")})
                                    </span>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  ref={editorRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  placeholder="Bắt đầu gõ bài viết của bạn tại đây (đã tắt gạch chân sửa chính tả giống phòng thi — lỗi chỉ hiện khi Antigravity chấm)..."
                  className="thin-scroll my-3 flex-1 resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[14.5px] leading-[1.75] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--ink-muted)]">
                  {submitBanner ??
                    (isPending
                      ? 'Bài gần nhất đang chờ chấm — quay lại chat nhắn "Chấm bài vừa nộp".'
                      : 'Tự lưu nháp · Viết xong bấm "Chấm bài" rồi nhắn trong chat.')}
                </span>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={!effectiveText || submitting}
                    onClick={() => {
                      setDraft("");
                      setPartsDraft({});
                    }}
                    className="cursor-pointer rounded-md border border-[var(--border-hairline)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                  >
                    Xóa nháp
                  </button>
                  <button
                    type="button"
                    disabled={submitting || liveStats.words < 10}
                    onClick={handleSubmitWriting}
                    className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
                  >
                    {submitting ? "Đang lưu..." : "Chấm bài"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* KẾT QUẢ CHẤM GIT-DIFF TỪ ANTIGRAVITY */
            latestSub?.grading && (
              <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
                {/* 4 tiêu chí VSTEP + tab con */}
                <div className="space-y-2.5">
                  {latestSub.grading.criteria && (
                    <div className="grid grid-cols-4 gap-2">
                      {Object.entries(latestSub.grading.criteria).map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
                        >
                          <div className="truncate text-[10.5px] text-[var(--ink-muted)]">{k}</div>
                          <div className="font-mono-num text-[14px] font-bold text-[var(--ink-primary)]">
                            {Number(v).toFixed(1)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                    <DualLangText
                      en={latestSub.grading.summaryEn}
                      vi={latestSub.grading.summaryVi}
                      defaultLang={explainDefaultLang}
                      compact
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {[
                      {
                        id: "diff" as const,
                        label: `Sửa lỗi Diff (${latestSub.grading.inlineDiffs?.length ?? 0})`,
                      },
                      {
                        id: "upgrades" as const,
                        label: `Nâng cấp A2→B2 (${latestSub.grading.upgrades?.length ?? 0})`,
                      },
                      { id: "model" as const, label: "Bài mẫu B2" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setGradingTab(t.id)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                          gradingTab === t.id
                            ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                            : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Vùng cuộn nội bộ nhỏ gọn cho Diff / Upgrades / Model */}
                <div className="thin-scroll my-2.5 flex-1 space-y-2 overflow-y-auto pr-1">
                  {gradingTab === "diff" &&
                    (latestSub.grading.inlineDiffs?.length ? (
                      latestSub.grading.inlineDiffs.map((d, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[12.5px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="line-through text-[var(--danger)]">{d.wrong}</span>
                            {d.code && (
                              <span className="font-mono-num shrink-0 rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--danger)]">
                                {d.code}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-semibold text-[var(--success)]">
                            + {d.right}
                          </div>
                          <div className="mt-1.5">
                            <DualLangText
                              en={d.noteEn}
                              vi={d.noteVi}
                              defaultLang={explainDefaultLang}
                              compact
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-[12.5px] text-[var(--ink-muted)]">
                        Không có lỗi ngữ pháp nghiêm trọng nào được gắn cờ.
                      </p>
                    ))}

                  {gradingTab === "upgrades" &&
                    (latestSub.grading.upgrades?.length ? (
                      latestSub.grading.upgrades.map((u, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
                        >
                          <div className="space-y-1 text-[12.5px]">
                            <div className="text-[var(--ink-muted)]">A2: {u.a2}</div>
                            <div className="font-semibold text-[var(--accent)]">B2: {u.b2}</div>
                            <DualLangText
                              en={u.noteEn}
                              vi={u.noteVi}
                              defaultLang={explainDefaultLang}
                              compact
                            />
                          </div>
                          <button
                            type="button"
                            disabled={savedUpgradeIdx[idx]}
                            onClick={() => handleSaveUpgrade(idx, u)}
                            className="shrink-0 cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] disabled:text-[var(--success)]"
                          >
                            {savedUpgradeIdx[idx] ? "Đã lưu" : "+ Lưu FSRS"}
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-[12.5px] text-[var(--ink-muted)]">
                        Chưa có gợi ý nâng cấp thêm.
                      </p>
                    ))}

                  {gradingTab === "model" && (
                    <div className="whitespace-pre-line rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-[13px] leading-relaxed text-[var(--ink-primary)]">
                      {latestSub.grading.modelAnswerB2 ||
                        "Chưa có bài mẫu B2 đính kèm cho lượt chấm này."}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Viết lại đúng bài này theo nhận xét để sửa triệt để lỗi cũ.
                  </span>
                  <button
                    type="button"
                    onClick={startRewrite}
                    className="shrink-0 cursor-pointer rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[12px] font-semibold text-white"
                  >
                    Viết lại theo nhận xét
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Modal 4 bộ Template chuẩn B2 VLU */}
      <DetailModal
        open={templateModalOpen}
        title="Ngăn kéo Template B2 (dùng làm khung, phải viết theo đúng ý của đề)"
        subtitle="4 bộ khung giúp viết đủ ý, đủ từ và đạt bố cục B2 trong phòng thi máy tính"
        badge="Writing B2"
        onClose={() => setTemplateModalOpen(false)}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {WRITING_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setActiveTemplateId(tpl.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                  tpl.id === activeTemplate.id
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tpl.titleVi}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-[12px]">
            <div className="flex items-center justify-between font-semibold text-[var(--ink-primary)]">
              <span>{activeTemplate.titleVi}</span>
              <span className="font-mono-num text-[var(--accent)]">
                {activeTemplate.taskLabel}
              </span>
            </div>
            <p className="mt-1 text-[var(--ink-secondary)]">{activeTemplate.whenToUseVi}</p>
          </div>

          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
              Khung câu từng phần:
            </div>
            {activeTemplate.skeleton.map((line, i) => (
              <div
                key={i}
                className="whitespace-pre-line rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--ink-primary)]"
              >
                {line}
              </div>
            ))}
          </div>

          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              Cụm câu B2 hay dùng (bấm để chèn vào bài đang viết):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeTemplate.b2Phrases.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    insertTextAtCursor(p);
                    setTemplateModalOpen(false);
                  }}
                  className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  + {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      </DetailModal>
    </div>
  );
}
