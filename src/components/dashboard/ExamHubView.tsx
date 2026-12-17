import { useState } from "react";
import { api } from "../../lib/api";
import {
  computeExamOverall,
  daysBetweenDates,
  daysUntilDate,
  formatDateVi,
  formatExamScoreFull,
  getExamCefrBadge,
} from "../../lib/examUtils";
import { GRAMMAR_TAXONOMY } from "../../lib/grammar";
import type {
  DashboardResponse,
  ExamFamily,
  ExamTrack,
  GrammarCode,
  NavSection,
} from "../../types/vstep";
import { DetailModal } from "../common/DetailModal";

interface ExamHubViewProps {
  data: DashboardResponse;
  onSelectAndEnterExam: (examId: string, targetSection?: NavSection) => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onInspectGrammar: (code: GrammarCode) => void;
  onReload: () => Promise<void>;
}

const EXAM_PRESETS: Array<{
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
    label: "TOEIC (2/4 Kỹ năng)",
    name: "TOEIC Listening & Reading",
    subtitle: "IIG Việt Nam · Quốc tế",
    examFamily: "toeic",
    targetLabel: "750+ / 990",
    targetScore: 750,
    scaleMax: 990,
    scoreUnit: "/990",
    examCenter: "IIG Việt Nam",
  },
  {
    label: "Aptis Advanced (C1)",
    name: "Aptis ESOL Advanced",
    subtitle: "British Council · B1–C2",
    examFamily: "aptis",
    targetLabel: "CEFR C1 (≥ 42/50)",
    targetScore: 43,
    scaleMax: 50,
    scoreUnit: "/50",
    examCenter: "Hội đồng Anh (British Council)",
  },
  {
    label: "PTE Academic",
    name: "PTE Academic",
    subtitle: "Pearson Test of English",
    examFamily: "custom",
    targetLabel: "PTE 65+ (B2+)",
    targetScore: 65,
    scaleMax: 90,
    scoreUnit: "/90",
    examCenter: "Pearson VUE",
  },
  {
    label: "Tự đặt kỳ thi khác",
    name: "",
    subtitle: "Lộ trình ôn thi cá nhân",
    examFamily: "custom",
    targetLabel: "Đạt chuẩn B2",
    targetScore: 7.5,
    scaleMax: 10,
    scoreUnit: "/10",
    examCenter: "Trung tâm khảo thí",
  },
];

export function ExamHubView({
  data,
  onSelectAndEnterExam,
  onNavigate,
  onInspectGrammar,
  onReload,
}: ExamHubViewProps) {
  const {
    activeExam,
    examTracks,
    globalTotalMinutes,
    totalReviewCards,
    dueReviewCount,
    topGrammarWeaknesses,
  } = data;

  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [editingTrack, setEditingTrack] = useState<ExamTrack | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // State chỉnh sửa lịch thi / mục tiêu
  const [editStart, setEditStart] = useState("");
  const [editTargetDate, setEditTargetDate] = useState("");
  const [editTargetLabel, setEditTargetLabel] = useState("");
  const [editTargetScore, setEditTargetScore] = useState(38);
  const [editTotalDays, setEditTotalDays] = useState(150);
  const [editCenter, setEditCenter] = useState("");

  // State tạo kỳ thi mới
  const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const defaultFutureIso = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const [newName, setNewName] = useState(EXAM_PRESETS[0].name);
  const [newSubtitle, setNewSubtitle] = useState(EXAM_PRESETS[0].subtitle);
  const [newFamily, setNewFamily] = useState<ExamFamily>(EXAM_PRESETS[0].examFamily);
  const [newTargetLabel, setNewTargetLabel] = useState(EXAM_PRESETS[0].targetLabel);
  const [newTargetScore, setNewTargetScore] = useState(EXAM_PRESETS[0].targetScore);
  const [newScaleMax, setNewScaleMax] = useState(EXAM_PRESETS[0].scaleMax);
  const [newScoreUnit, setNewScoreUnit] = useState(EXAM_PRESETS[0].scoreUnit);
  const [newCenter, setNewCenter] = useState(EXAM_PRESETS[0].examCenter);
  const [newStart, setNewStart] = useState(tomorrowIso);
  const [newTargetDate, setNewTargetDate] = useState(defaultFutureIso);

  const openEditModal = (track: ExamTrack) => {
    setEditingTrack(track);
    setEditStart(track.sprintStartDate);
    setEditTargetDate(track.examTargetDate);
    setEditTargetLabel(track.targetLabel);
    setEditTargetScore(track.targetScore);
    setEditTotalDays(track.totalDays);
    setEditCenter(track.examCenter);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack || saving) return;
    setSaving(true);
    try {
      await api.updateExam(editingTrack.id, {
        sprintStartDate: editStart,
        examTargetDate: editTargetDate,
        targetLabel: editTargetLabel,
        targetScore: Number(editTargetScore),
        totalDays: Math.max(14, Math.min(365, Number(editTotalDays))),
        examCenter: editCenter,
      });
      setEditingTrack(null);
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (idx: number) => {
    const p = EXAM_PRESETS[idx];
    setNewName(p.name);
    setNewSubtitle(p.subtitle);
    setNewFamily(p.examFamily);
    setNewTargetLabel(p.targetLabel);
    setNewTargetScore(p.targetScore);
    setNewScaleMax(p.scaleMax);
    setNewScoreUnit(p.scoreUnit);
    setNewCenter(p.examCenter);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || saving) return;
    setSaving(true);
    try {
      const autoDays = Math.max(
        14,
        Math.min(365, daysBetweenDates(newStart, newTargetDate) || 60)
      );
      await api.createExam({
        name: newName.trim(),
        subtitle: newSubtitle.trim() || "Lộ trình ôn thi cá nhân",
        examFamily: newFamily,
        targetLabel: newTargetLabel.trim(),
        targetScore: Number(newTargetScore),
        scaleMax: Number(newScaleMax),
        scoreUnit: newScoreUnit,
        sprintStartDate: newStart,
        examTargetDate: newTargetDate,
        examCenter: newCenter.trim() || "Trung tâm khảo thí",
        totalDays: autoDays,
        activateNow: true,
      });
      setCreateOpen(false);
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (examId: string, enterDashboard: boolean) => {
    setSwitchingId(examId);
    try {
      await onSelectAndEnterExam(examId, enterDashboard ? "dashboard" : "hub");
    } finally {
      setSwitchingId(null);
    }
  };

  const activeOverall = computeExamOverall(activeExam);
  const activeCountdown = daysUntilDate(activeExam.examTargetDate);
  const startsTomorrow = daysUntilDate(activeExam.sprintStartDate) === 1;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-3.5">
      {/* KHỐI 1: Banner Kỳ thi đang ưu tiên + Tài sản tiếng Anh tích lũy chung */}
      <div className="grid shrink-0 grid-cols-12 gap-3">
        {/* Trái (7/12): Kỳ thi đang học chính */}
        <div className="col-span-7 flex flex-col justify-between rounded-xl border border-[var(--accent)]/35 bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-white">
                  Kỳ thi đang ôn tập chính
                </span>
                <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                  Đích: {activeExam.targetLabel}
                </span>
                {startsTomorrow && (
                  <span className="rounded-md bg-[var(--gold-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--gold)]">
                    Khởi hành từ ngày mai ({formatDateVi(activeExam.sprintStartDate)})
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => openEditModal(activeExam)}
                className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
              >
                Chỉnh ngày thi / mục tiêu
              </button>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-3">
              <div>
                <h1 className="text-[19px] font-bold tracking-tight text-[var(--ink-primary)]">
                  {activeExam.name}{" "}
                  <span className="text-[13.5px] font-medium text-[var(--ink-secondary)]">
                    · {activeExam.subtitle}
                  </span>
                </h1>
                <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
                  Lộ trình:{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {formatDateVi(activeExam.sprintStartDate)} →{" "}
                    {formatDateVi(activeExam.examTargetDate)}
                  </strong>{" "}
                  ({activeExam.totalDays} ngày · còn{" "}
                  <strong className="font-mono-num text-[var(--accent)]">
                    {activeCountdown} ngày
                  </strong>{" "}
                  tới kỳ thi tại {activeExam.examCenter})
                </p>
              </div>

              <div className="shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-right">
                <div className="text-[10.5px] font-medium text-[var(--ink-muted)]">
                  Ước tính hiện tại
                </div>
                <div className="font-mono-num text-[14.5px] font-bold text-[var(--ink-primary)]">
                  {formatExamScoreFull(activeOverall, activeExam)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {!activeExam.diagnosticDone ? (
                <button
                  type="button"
                  onClick={() => onNavigate("diagnostic")}
                  className="cursor-pointer rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-95"
                >
                  Bắt đầu bài Đầu vào {activeExam.name} (15 phút) để mở khóa Ngày 1 →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("dashboard")}
                  className="cursor-pointer rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-95"
                >
                  Vào lộ trình {activeExam.name} (Ngày {activeExam.currentDay}/{activeExam.totalDays}) →
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate("vocab_grammar")}
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {activeExam.examFamily === "aptis" ? "Core Vocab & Matching" : "Từ & Ngữ pháp"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("writing")}
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {activeExam.examFamily === "aptis" ? "Writing CLB 4 Parts" : "Writing Studio"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("speaking")}
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {activeExam.examFamily === "aptis" ? "Speaking Tả Tranh" : "Speaking Studio"}
              </button>
            </div>
          </div>
        </div>

        {/* Phải (5/12): Kho Năng lực Tiếng Anh Dùng Chung (Cross-Exam Core) */}
        <div className="col-span-5 flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[var(--ink-primary)]">
                Kho Năng Lực Dùng Chung Mọi Kỳ Thi
              </span>
              <span className="rounded bg-[var(--success-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--success)]">
                Kế thừa 100%
              </span>
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-[var(--ink-muted)]">
              Từ vựng, mẫu câu nâng cấp B2 và thống kê lỗi ngữ pháp bạn tích lũy khi ôn{" "}
              <strong>{activeExam.name}</strong> sẽ giữ nguyên khi chuyển sang VSTEP, IELTS hoặc kỳ thi mới.
            </p>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2">
                <div className="text-[10.5px] text-[var(--ink-muted)]">Tổng giờ tích lũy</div>
                <div className="font-mono-num mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">
                  {(globalTotalMinutes / 60).toFixed(1)}h
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2">
                <div className="text-[10.5px] text-[var(--ink-muted)]">Thẻ FSRS đang nuôi</div>
                <div className="font-mono-num mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">
                  {totalReviewCards} thẻ
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2">
                <div className="text-[10.5px] text-[var(--ink-muted)]">Đến hạn hôm nay</div>
                <div className="font-mono-num mt-0.5 text-[15px] font-bold text-[var(--accent)]">
                  {dueReviewCount} thẻ
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
              <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">Lỗi chung:</span>
              {topGrammarWeaknesses.length === 0 ? (
                <span className="text-[11px] text-[var(--ink-secondary)]">Chưa có lỗi tồn đọng</span>
              ) : (
                topGrammarWeaknesses.map((w) => (
                  <button
                    key={w.code}
                    type="button"
                    onClick={() => onInspectGrammar(w.code)}
                    title={GRAMMAR_TAXONOMY[w.code]?.nameVi}
                    className="font-mono-num cursor-pointer rounded border border-red-500/30 bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--danger)] hover:brightness-95"
                  >
                    {w.code} ({w.count})
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate("review")}
              className="shrink-0 cursor-pointer text-[12px] font-semibold text-[var(--accent)] hover:underline"
            >
              Ôn kho FSRS chung →
            </button>
          </div>
        </div>
      </div>

      {/* KHỐI 2: Danh sách tất cả kỳ thi (Exam Hub Cards) + Nút thêm kỳ thi mới */}
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
        <div className="flex shrink-0 items-center justify-between px-0.5">
          <div>
            <h2 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
              Danh mục kỳ thi của bạn · Thi gì bật đó ({examTracks.length} lộ trình)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="cursor-pointer rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--accent)] transition hover:opacity-90"
          >
            + Thêm kỳ thi mới (TOEIC, PTE, Aptis C1...)
          </button>
        </div>

        <div className="thin-scroll grid min-h-0 flex-1 grid-cols-12 content-start gap-3 overflow-y-auto pr-0.5">
          {examTracks.map((track) => {
            const isActive = track.id === activeExam.id;
            const overall = computeExamOverall(track);
            const cefr = getExamCefrBadge(overall, track.examFamily);
            const completedDays = track.completedDaysCount ?? 0;
            const pct = Math.min(100, Math.round((completedDays / Math.max(1, track.totalDays)) * 100));
            const daysLeft = daysUntilDate(track.examTargetDate);
            const isSwitching = switchingId === track.id;

            return (
              <div
                key={track.id}
                className={`col-span-4 flex flex-col justify-between rounded-xl border bg-[var(--bg-surface)] p-3.5 transition ${
                  isActive
                    ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/30"
                    : "border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                        isActive
                          ? "bg-[var(--accent)] text-white"
                          : track.status === "paused"
                            ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                            : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      {isActive
                        ? "Đang ôn tập"
                        : track.status === "paused"
                          ? "Tạm nghỉ · Đã lưu"
                          : "Sẵn sàng học"}
                    </span>

                    <span className="font-mono-num text-[11px] font-semibold text-[var(--ink-secondary)]">
                      Đích: {track.targetLabel}
                    </span>
                  </div>

                  <div className="mt-2">
                    <h3 className="text-[15px] font-bold text-[var(--ink-primary)]">
                      {track.name}
                    </h3>
                    <div className="truncate text-[11.5px] text-[var(--ink-muted)]">
                      {track.subtitle} · {track.examCenter}
                    </div>
                  </div>

                  {/* Thông số điểm & ngày thi */}
                  <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-[var(--bg-subtle)] p-2.5 text-[11.5px]">
                    <div>
                      <div className="text-[10.5px] text-[var(--ink-muted)]">Mức hiện tại</div>
                      <div className="font-mono-num mt-0.5 font-bold text-[var(--ink-primary)]">
                        {formatExamScoreFull(overall, track)}
                        {cefr && track.examFamily !== "aptis" ? ` (${cefr})` : ""}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[var(--ink-muted)]">Mốc thi dự kiến</div>
                      <div className="font-mono-num mt-0.5 font-semibold text-[var(--ink-primary)]">
                        {formatDateVi(track.examTargetDate)}{" "}
                        <span className="text-[10.5px] text-[var(--ink-muted)]">({daysLeft}d)</span>
                      </div>
                    </div>
                  </div>

                  {/* Tiến độ ngày học & kho đề */}
                  <div className="mt-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                      <span>
                        Ngày <strong className="font-mono-num">{track.currentDay}</strong>/
                        {track.totalDays} ({completedDays} ngày đã tích lũy)
                      </span>
                      <span className="font-mono-num text-[var(--ink-muted)]">
                        {track.exerciseCount ?? 0} bộ đề
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isActive ? "bg-[var(--accent)]" : "bg-emerald-600/70"
                        }`}
                        style={{ width: `${Math.max(isActive ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    {track.strategyTipVi}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(track)}
                    className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    Lịch & Đích
                  </button>

                  {isActive ? (
                    <button
                      type="button"
                      onClick={() => onNavigate("dashboard")}
                      className="cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white transition hover:opacity-95"
                    >
                      Vào học ngay →
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(switchingId)}
                      onClick={() => void handleActivate(track.id, true)}
                      className="cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--ink-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                    >
                      {isSwitching ? "Đang chuyển..." : `Chuyển sang ${track.name} →`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Thẻ dấu cộng: Thêm kỳ thi bất kỳ trong tương lai */}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="col-span-4 flex min-h-[210px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 p-4 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[18px] font-bold text-[var(--accent)]">
              +
            </div>
            <div className="text-[13.5px] font-bold text-[var(--ink-primary)]">
              Thêm kỳ thi mới khi cần
            </div>
            <p className="max-w-[240px] text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
              TOEIC, Aptis Advanced C1, PTE, Cambridge... Sau này cần chứng chỉ nào, tạo lộ trình mới và thừa hưởng ngay kho từ vựng FSRS chung.
            </p>
          </button>
        </div>
      </div>

      {/* MODAL 1: Chỉnh ngày bắt đầu / ngày thi / mục tiêu của kỳ thi */}
      <DetailModal
        open={Boolean(editingTrack)}
        title={editingTrack ? `Cài đặt lộ trình · ${editingTrack.name}` : ""}
        subtitle="Điều chỉnh ngày bắt đầu, tháng thi dự kiến và điểm mục tiêu bất kỳ lúc nào"
        badge={editingTrack?.examFamily.toUpperCase()}
        onClose={() => setEditingTrack(null)}
      >
        {editingTrack && (
          <form onSubmit={handleSaveEdit} className="space-y-3 text-[12.5px]">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Ngày bắt đầu ôn</span>
                <input
                  type="date"
                  value={editStart}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setEditStart(nextStart);
                    const diff = daysBetweenDates(nextStart, editTargetDate);
                    if (diff >= 14 && diff <= 365) setEditTotalDays(diff);
                  }}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Ngày thi mục tiêu</span>
                <input
                  type="date"
                  value={editTargetDate}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    setEditTargetDate(nextEnd);
                    const diff = daysBetweenDates(editStart, nextEnd);
                    if (diff >= 14 && diff <= 365) setEditTotalDays(diff);
                  }}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Nhãn mục tiêu</span>
                <input
                  type="text"
                  value={editTargetLabel}
                  onChange={(e) => setEditTargetLabel(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Điểm đích (/{editingTrack.scaleMax})
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={editingTrack.scaleMax}
                  value={editTargetScore}
                  onChange={(e) => setEditTargetScore(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Tổng số ngày học</span>
                <input
                  type="number"
                  min={14}
                  max={365}
                  value={editTotalDays}
                  onChange={(e) => setEditTotalDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Đơn vị tổ chức thi</span>
              <input
                type="text"
                value={editCenter}
                onChange={(e) => setEditCenter(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 font-medium text-[var(--ink-secondary)]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 font-semibold text-white"
              >
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        )}
      </DetailModal>

      {/* MODAL 2: Tạo kỳ thi mới vào Hub */}
      <DetailModal
        open={createOpen}
        title="Thêm kỳ thi mới vào Exam Hub"
        subtitle="Chọn mẫu có sẵn hoặc tự đặt tên kỳ thi — kho FSRS và lỗi ngữ pháp sẽ tự động dùng chung"
        badge="Mở rộng"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateExam} className="space-y-3 text-[12.5px]">
          <div className="flex flex-wrap gap-1.5">
            {EXAM_PRESETS.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(idx)}
                className="cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Tên kỳ thi *</span>
              <input
                type="text"
                required
                placeholder="VD: TOEIC 4 Kỹ năng / Cambridge B2..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Đơn vị / Ghi chú phụ</span>
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Nhãn mục tiêu *</span>
              <input
                type="text"
                required
                value={newTargetLabel}
                onChange={(e) => setNewTargetLabel(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Điểm mục tiêu</span>
              <input
                type="number"
                step="0.5"
                value={newTargetScore}
                onChange={(e) => setNewTargetScore(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Thang điểm tối đa</span>
              <input
                type="number"
                step="0.5"
                value={newScaleMax}
                onChange={(e) => setNewScaleMax(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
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
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ink-secondary)]">Ngày thi dự kiến</span>
              <input
                type="date"
                value={newTargetDate}
                onChange={(e) => setNewTargetDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--ink-primary)]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 font-medium text-[var(--ink-secondary)]"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 font-semibold text-white"
            >
              {saving ? "Đang tạo..." : "Tạo & Bắt đầu học →"}
            </button>
          </div>
        </form>
      </DetailModal>
    </div>
  );
}
