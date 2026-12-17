import { useState } from "react";
import { formatExamScoreFull } from "../../lib/examUtils";
import type { CoachNote, ExamTrack, SubmissionRecord } from "../../types/vstep";
import { BrandLogo } from "../common/BrandLogo";
import { DualLangText } from "../common/DualLangText";
import { IconCopy, IconRefresh } from "../common/Icons";
import { Button } from "../ui/Primitives";

interface AntigravityPanelProps {
  open: boolean;
  syncing: boolean;
  activeExam: ExamTrack;
  contextTitle: string;
  contextPrompt: string;
  explainDefaultLang: "en" | "vi";
  pendingSubmissions: SubmissionRecord[];
  recentGraded: SubmissionRecord[];
  coachNotes: CoachNote[];
  onClose: () => void;
  onRefresh: () => void;
  onOpenNoteDetail: (note: CoachNote) => void;
  onOpenSubmissionDetail: (sub: SubmissionRecord) => void;
  onToggleExplainDefault: () => void;
}

export function AntigravityPanel({
  open,
  syncing,
  activeExam,
  contextTitle,
  contextPrompt,
  explainDefaultLang,
  pendingSubmissions,
  recentGraded,
  coachNotes,
  onClose,
  onRefresh,
  onOpenNoteDetail,
  onOpenSubmissionDetail,
  onToggleExplainDefault,
}: AntigravityPanelProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const latestNote = coachNotes[0] ?? null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(contextPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Lớp mờ nhẹ bấm ra ngoài để đóng ngay */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/20 backdrop-blur-[1px] transition-opacity"
      />

      <aside className="relative z-50 flex h-full w-[330px] max-w-[90vw] flex-col justify-between border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl">
        <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
          {/* Header ngăn kéo */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" iconOnly />
              <div>
                <h2 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                  Fluentis · Gia Sư AI
                </h2>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                  <span>{syncing ? "Đang đồng bộ..." : `Chế độ chấm ${activeExam.name}`}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleExplainDefault}
                className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-secondary)]"
                title="Đổi ngôn ngữ giải thích mặc định"
              >
                {explainDefaultLang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-md px-2 py-0.5 text-[14px] font-bold text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                title="Đóng ngăn kéo (Esc hoặc ])"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Ngữ cảnh bài đang mở */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Đang xem trên màn hình
            </div>
            <div className="mt-0.5 text-[12px] font-semibold text-[var(--ink-primary)]">
              {contextTitle}
            </div>
          </div>

          {/* Bài đang chờ chấm */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--ink-primary)]">
                Bài chờ chấm trong chat
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-[var(--gold)]">
                {pendingSubmissions.length} bài
              </span>
            </div>
            {pendingSubmissions.length === 0 ? (
              <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">
                Nộp bài Viết / Nói rồi nhắn chat "Chấm bài vừa nộp".
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {pendingSubmissions.slice(0, 3).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-lg bg-[var(--gold-soft)] px-2.5 py-1.5 text-[11.5px]"
                  >
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {sub.exerciseTitle}
                    </span>
                    <span className="font-mono-num shrink-0 pl-2 text-[10.5px] font-semibold text-[var(--gold)]">
                      Chờ chấm
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ghi chú mới nhất */}
          {latestNote && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                  {latestNote.titleVi}
                </span>
                <span className="shrink-0 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                  {latestNote.badge}
                </span>
              </div>
              <DualLangText
                en={latestNote.summaryEn}
                vi={latestNote.summaryVi}
                defaultLang={explainDefaultLang}
                compact
                onOpenDetail={() => onOpenNoteDetail(latestNote)}
                detailLabel="Xem chi tiết"
              />
            </div>
          )}

          {/* Đã chấm gần đây */}
          {recentGraded.length > 0 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                Kết quả đã chấm gần đây
              </div>
              <div className="mt-2 space-y-1.5">
                {recentGraded.slice(0, 3).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onOpenSubmissionDetail(sub)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] px-2.5 py-1.5 text-left text-[11.5px] hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {sub.exerciseTitle}
                    </span>
                    <span className="font-mono-num shrink-0 pl-2 font-bold text-[var(--success)]">
                      {sub.scoreVstep != null
                        ? formatExamScoreFull(sub.scoreVstep, activeExam)
                        : "—"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2 nút cố định ở đáy */}
        <div className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-3">
          <Button
            variant="primary"
            size="md"
            fullWidth
            leftIcon={<IconCopy />}
            onClick={handleCopyPrompt}
          >
            {copied ? "Đã copy — dán vào chat!" : "Copy câu hỏi gửi Antigravity"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            disabled={syncing}
            leftIcon={<IconRefresh className={syncing ? "animate-spin" : ""} />}
            onClick={onRefresh}
          >
            {syncing ? "Đang đồng bộ..." : "Làm mới dữ liệu (R)"}
          </Button>
        </div>
      </aside>
    </div>
  );
}
