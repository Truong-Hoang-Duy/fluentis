import { useState } from "react";
import { api } from "../../lib/api";
import {
  computeExamOverall,
  daysBetweenDates,
  daysUntilDate,
  formatDateVi,
  formatExamScoreFull,
} from "../../lib/examUtils";
import type { ExamFamily, ExamTrack } from "../../types/vstep";
import { DetailModal } from "../common/DetailModal";
import { Badge, Button } from "../ui/Primitives";

interface ExamSwitcherModalProps {
  open: boolean;
  activeExam: ExamTrack;
  examTracks: ExamTrack[];
  globalTotalMinutes: number;
  totalReviewCards: number;
  onClose: () => void;
  onSelectExam: (examId: string) => Promise<void>;
  onReload: () => Promise<void>;
}

const PRESETS: Array<{
  label: string;
  name: string;
  subtitle: string;
  examFamily: ExamFamily;
  targetLabel: string;
  targetScore: number;
  scaleMax: number;
  scoreUnit: string;
  examCenter: string;
}> = [
  {
    label: "TOEIC",
    name: "TOEIC Listening & Reading",
    subtitle: "IIG Việt Nam",
    examFamily: "toeic",
    targetLabel: "750+ / 990",
    targetScore: 750,
    scaleMax: 990,
    scoreUnit: "/990",
    examCenter: "IIG Việt Nam",
  },
  {
    label: "Aptis Advanced C1",
    name: "Aptis ESOL Advanced",
    subtitle: "British Council · B1–C2",
    examFamily: "aptis",
    targetLabel: "CEFR C1 (≥ 42/50)",
    targetScore: 43,
    scaleMax: 50,
    scoreUnit: "/50",
    examCenter: "Hội đồng Anh",
  },
  {
    label: "PTE Academic",
    name: "PTE Academic",
    subtitle: "Pearson VUE",
    examFamily: "custom",
    targetLabel: "PTE 65+",
    targetScore: 65,
    scaleMax: 90,
    scoreUnit: "/90",
    examCenter: "Pearson VUE",
  },
];

export function ExamSwitcherModal({
  open,
  activeExam,
  examTracks,
  globalTotalMinutes,
  totalReviewCards,
  onClose,
  onSelectExam,
  onReload,
}: ExamSwitcherModalProps) {
  const [view, setView] = useState<"list" | "edit" | "create">("list");
  const [editing, setEditing] = useState<ExamTrack | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit fields
  const [editStart, setEditStart] = useState("");
  const [editTargetDate, setEditTargetDate] = useState("");
  const [editTargetLabel, setEditTargetLabel] = useState("");
  const [editTargetScore, setEditTargetScore] = useState(38);
  const [editTotalDays, setEditTotalDays] = useState(148);

  // Create fields
  const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const futureIso = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const [newName, setNewName] = useState(PRESETS[0].name);
  const [newFamily, setNewFamily] = useState<ExamFamily>(PRESETS[0].examFamily);
  const [newTargetLabel, setNewTargetLabel] = useState(PRESETS[0].targetLabel);
  const [newTargetScore, setNewTargetScore] = useState(PRESETS[0].targetScore);
  const [newScaleMax, setNewScaleMax] = useState(PRESETS[0].scaleMax);
  const [newScoreUnit, setNewScoreUnit] = useState(PRESETS[0].scoreUnit);
  const [newCenter, setNewCenter] = useState(PRESETS[0].examCenter);
  const [newStart, setNewStart] = useState(tomorrowIso);
  const [newEnd, setNewEnd] = useState(futureIso);

  const startEdit = (tr: ExamTrack) => {
    setEditing(tr);
    setEditStart(tr.sprintStartDate);
    setEditTargetDate(tr.examTargetDate);
    setEditTargetLabel(tr.targetLabel);
    setEditTargetScore(tr.targetScore);
    setEditTotalDays(tr.totalDays);
    setView("edit");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    try {
      await api.updateExam(editing.id, {
        sprintStartDate: editStart,
        examTargetDate: editTargetDate,
        targetLabel: editTargetLabel,
        targetScore: Number(editTargetScore),
        totalDays: Math.max(14, Math.min(365, Number(editTotalDays))),
      });
      await onReload();
      setView("list");
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    setBusy(true);
    try {
      const days = Math.max(14, Math.min(365, daysBetweenDates(newStart, newEnd) || 60));
      await api.createExam({
        name: newName.trim(),
        subtitle: newCenter,
        examFamily: newFamily,
        targetLabel: newTargetLabel.trim(),
        targetScore: Number(newTargetScore),
        scaleMax: Number(newScaleMax),
        scoreUnit: newScoreUnit,
        sprintStartDate: newStart,
        examTargetDate: newEnd,
        examCenter: newCenter,
        totalDays: days,
        activateNow: true,
      });
      await onReload();
      setView("list");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DetailModal
      open={open}
      title={
        view === "edit"
          ? `Chỉnh lịch thi · ${editing?.name ?? ""}`
          : view === "create"
            ? "Thêm kỳ thi mới vào Fluentis"
            : "Chọn kỳ thi đang học (Fluentis Studio)"
      }
      subtitle={`Kho năng lực chung: ${totalReviewCards} thẻ FSRS · ${(globalTotalMinutes / 60).toFixed(1)}h tích lũy (kế thừa 100% giữa mọi kỳ thi)`}
      badge={activeExam.name}
      onClose={() => {
        setView("list");
        onClose();
      }}
    >
      {view === "list" && (
        <div className="space-y-3">
          <div className="space-y-2">
            {examTracks.map((tr) => {
              const isCurrent = tr.id === activeExam.id;
              const overall = computeExamOverall(tr);
              const left = daysUntilDate(tr.examTargetDate);

              return (
                <div
                  key={tr.id}
                  className={`flex flex-col gap-3 rounded-xl border p-3.5 transition sm:flex-row sm:items-center sm:justify-between ${
                    isCurrent
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                        {tr.name}
                      </span>
                      <Badge tone="accent">{tr.targetLabel}</Badge>
                      {isCurrent && <Badge tone="success">Đang bật</Badge>}
                    </div>
                    <div className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                      Hiện tại:{" "}
                      <strong className="font-mono-num text-[var(--ink-primary)]">
                        {formatExamScoreFull(overall, tr)}
                      </strong>{" "}
                      · Thi {formatDateVi(tr.examTargetDate)} (còn {left} ngày) · Ngày{" "}
                      {tr.currentDay}/{tr.totalDays}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => startEdit(tr)}
                    >
                      Sửa lịch
                    </Button>
                    {!isCurrent && (
                      <Button
                        variant="primary"
                        size="xs"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onSelectExam(tr.id);
                            onClose();
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Học kỳ này
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <a
              href="/api/export/backup"
              download
              className="text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:underline"
            >
              Tải file sao lưu toàn bộ tiến độ (.json)
            </a>
            <Button
              variant="soft"
              size="sm"
              onClick={() => setView("create")}
            >
              + Thêm kỳ thi khác (TOEIC, PTE...)
            </Button>
          </div>
        </div>
      )}

      {view === "edit" && editing && (
        <form onSubmit={handleSaveEdit} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Ngày bắt đầu</span>
              <input
                type="date"
                value={editStart}
                onChange={(e) => {
                  setEditStart(e.target.value);
                  const d = daysBetweenDates(e.target.value, editTargetDate);
                  if (d >= 14 && d <= 365) setEditTotalDays(d);
                }}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Ngày thi dự kiến</span>
              <input
                type="date"
                value={editTargetDate}
                onChange={(e) => {
                  setEditTargetDate(e.target.value);
                  const d = daysBetweenDates(editStart, e.target.value);
                  if (d >= 14 && d <= 365) setEditTotalDays(d);
                }}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Mục tiêu</span>
              <input
                type="text"
                value={editTargetLabel}
                onChange={(e) => setEditTargetLabel(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Điểm đích</span>
              <input
                type="number"
                step="0.5"
                value={editTargetScore}
                onChange={(e) => setEditTargetScore(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Số ngày học</span>
              <input
                type="number"
                value={editTotalDays}
                onChange={(e) => setEditTotalDays(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setView("list")}
              className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 font-semibold text-white"
            >
              Lưu thay đổi
            </button>
          </div>
        </form>
      )}

      {view === "create" && (
        <form onSubmit={handleCreate} className="space-y-3 text-[12.5px]">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setNewName(p.name);
                  setNewFamily(p.examFamily);
                  setNewTargetLabel(p.targetLabel);
                  setNewTargetScore(p.targetScore);
                  setNewScaleMax(p.scaleMax);
                  setNewScoreUnit(p.scoreUnit);
                  setNewCenter(p.examCenter);
                }}
                className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium hover:border-[var(--accent)]"
              >
                Mẫu {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Tên kỳ thi *</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Nhãn mục tiêu *</span>
              <input
                type="text"
                required
                value={newTargetLabel}
                onChange={(e) => setNewTargetLabel(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Ngày bắt đầu</span>
              <input
                type="date"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Ngày thi</span>
              <input
                type="date"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setView("list")}
              className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 font-semibold text-white"
            >
              Tạo & Kích hoạt
            </button>
          </div>
        </form>
      )}
    </DetailModal>
  );
}
