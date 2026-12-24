import { useState } from "react";
import { formatExamScoreFull } from "../../lib/examUtils";
import type { CoachNote, ExamTrack, SubmissionRecord } from "../../types/vstep";
import { BrandLogo } from "../common/BrandLogo";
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
  explainDefaultLang,
  pendingSubmissions,
  recentGraded,
  onClose,
  onRefresh,
  onOpenSubmissionDetail,
  onToggleExplainDefault,
}: AntigravityPanelProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyGradeCommand = async () => {
    const text =
      pendingSubmissions.length > 0
        ? "Chấm bài vừa nộp giúp tôi và lưu kết quả vào hệ thống."
        : `Hỗ trợ tôi bài đang học (${contextTitle}).`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px] transition-opacity"
      />

      <aside className="relative z-50 flex h-full w-[350px] max-w-[92vw] flex-col justify-between border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl">
        <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" iconOnly />
              <div>
                <h2 className="text-[14px] font-bold text-[var(--ink-primary)]">
                  Chấm bài
                </h2>
                <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Chấm trực tiếp trong chat & lưu vào MongoDB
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
                title="Đóng (Esc)"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Hướng dẫn 2 bước gọn */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
            <strong className="text-[var(--ink-primary)]">Cách chấm bài:</strong>
            <br />
            1. Làm bài Viết / Nói rồi bấm <strong>Nộp bài</strong>.
            <br />
            2. Quay lại chat và nhắn <strong>"Chấm bài vừa nộp"</strong> — kết quả, lỗi sai & bài
            mẫu B2 sẽ tự lưu về đây.
          </div>

          {/* Bài chờ chấm */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                Bài đang chờ chấm
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[var(--gold)]">
                {pendingSubmissions.length} bài
              </span>
            </div>

            {pendingSubmissions.length === 0 ? (
              <p className="mt-1.5 text-[12px] text-[var(--ink-muted)]">
                Chưa có bài nào chờ chấm.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {pendingSubmissions.slice(0, 6).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-lg bg-[var(--gold-soft)]/70 px-2.5 py-2 text-[11.5px]"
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

          {/* Bài đã chấm gần đây */}
          {recentGraded.length > 0 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="text-[12px] font-bold text-[var(--ink-primary)]">
                Bài đã chấm gần đây
              </div>
              <div className="mt-2 space-y-1.5">
                {recentGraded.slice(0, 6).map((sub) => (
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
            onClick={() => void handleCopyGradeCommand()}
          >
            {copied ? "Đã copy — dán vào chat!" : "Copy lệnh chấm bài"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            disabled={syncing}
            leftIcon={<IconRefresh className={syncing ? "animate-spin" : ""} />}
            onClick={onRefresh}
          >
            {syncing ? "Đang làm mới..." : "Làm mới kết quả (R)"}
          </Button>
        </div>
      </aside>
    </div>
  );
}
