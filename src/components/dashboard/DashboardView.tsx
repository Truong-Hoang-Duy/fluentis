import type {
  DashboardResponse,
  GrammarCode,
  NavSection,
  SessionStatus,
} from "../../types/vstep";
import { formatDateVi } from "../../lib/examUtils";
import { GRAMMAR_TAXONOMY } from "../../lib/grammar";
import { Heatmap90 } from "./Heatmap90";
import { OverdriveRing } from "./OverdriveRing";
import { SkillProgress } from "./SkillProgress";

interface DashboardViewProps {
  data: DashboardResponse;
  busy: boolean;
  onUpdateSlot: (
    slot: "morningStatus" | "afternoonStatus" | "eveningStatus",
    next: SessionStatus,
    addMinutes: number
  ) => void;
  onToggleLiteMode: () => void;
  onAddBonusDrill: () => void;
  onSelectDay: (day: number) => void;
  onNavigate: (section: NavSection) => void;
  onInspectGrammar: (code: GrammarCode) => void;
}

export function DashboardView({
  data,
  busy,
  onUpdateSlot,
  onToggleLiteMode,
  onAddBonusDrill,
  onSelectDay,
  onNavigate,
  onInspectGrammar,
}: DashboardViewProps) {
  const {
    activeExam,
    profile,
    todayPlan,
    allPlans,
    todayExercises,
    dueReviewCount,
    streakDays,
    overdriveDays,
    totalMinutes,
    topGrammarWeaknesses,
  } = data;

  const isAptis = activeExam.examFamily === "aptis";
  const third = Math.max(1, Math.floor(activeExam.totalDays / 3));

  const stages = isAptis
    ? [
        { p: 1, label: `GĐ1 · 1–${third}`, desc: "Core & Nền B1" },
        { p: 2, label: `GĐ2 · ${third + 1}–${third * 2}`, desc: "Format Aptis B2" },
        { p: 3, label: `GĐ3 · ${third * 2 + 1}–${activeExam.totalDays}`, desc: "Thực chiến BC" },
      ]
    : [
        { p: 1, label: `GĐ1 · 1–${third}`, desc: "Nền tảng → B1" },
        { p: 2, label: `GĐ2 · ${third + 1}–${third * 2}`, desc: "Tăng tốc B2-" },
        {
          p: 3,
          label: `GĐ3 · ${third * 2 + 1}–${activeExam.totalDays}`,
          desc: `Đích ${activeExam.targetLabel}`,
        },
      ];

  const activeStageInfo = stages.find((s) => s.p === todayPlan.phase) ?? stages[0];
  const phaseLabel = `${activeExam.name} · ${activeStageInfo.desc}`;

  const morningEx = todayExercises.filter((e) => e.slot === "morning");
  const afternoonEx = todayExercises.filter((e) => e.slot === "afternoon");
  const eveningEx = todayExercises.filter((e) => e.slot === "evening");

  // Lịch luân phiên Chẵn / Lẻ thông minh để phủ kín cả 5 phần thi (Core, Listening, Reading, Writing, Speaking) mà chỉ tốn 35-40p/ngày
  const isEvenDay = activeExam.currentDay % 2 === 0;
  const primaryMorningSection: NavSection = isEvenDay ? "listening" : "vocab_grammar";
  const secondaryMorningSection: NavSection = isEvenDay ? "vocab_grammar" : "listening";
  const primaryAfternoonSection: NavSection = isEvenDay ? "writing" : "reading";
  const secondaryAfternoonSection: NavSection = isEvenDay ? "reading" : "writing";

  const pickedMorningEx =
    morningEx.find((e) =>
      isEvenDay ? e.skill === "listening" : e.skill === "vocab" || e.skill === "grammar"
    ) ?? morningEx[0];
  const pickedAfternoonEx =
    afternoonEx.find((e) => (isEvenDay ? e.skill === "writing" : e.skill === "reading")) ??
    afternoonEx[0];

  const sessionCards: Array<{
    slotField: "morningStatus" | "afternoonStatus" | "eveningStatus";
    title: string;
    timeLabel: string;
    modeTag: string;
    focusLine: string;
    subLine: string;
    status: SessionStatus;
    targetSection: NavSection;
    primaryBtnLabel: string;
    secondarySection: NavSection;
    secondaryBtnLabel: string;
    minutes: number;
  }> = [
    {
      slotField: "morningStatus",
      title: isEvenDay ? "Phiên Sáng (Ngày chẵn · Nghe)" : "Phiên Sáng (Ngày lẻ · Core)",
      timeLabel: todayPlan.liteMode ? "5p nhẹ" : "10 phút",
      modeTag: "Im lặng",
      focusLine:
        pickedMorningEx?.title ??
        (isEvenDay
          ? isAptis
            ? "Aptis Listening (Nghe 2 lần · Mỏ điểm B2/C)"
            : "Luyện Nghe hiểu đa giọng"
          : isAptis
            ? "Aptis Core Vocab Matching (5 chọn 10) & Ngữ pháp"
            : "Từ vựng trọng tâm & Vá lỗi ngữ pháp"),
      subLine: isEvenDay
        ? "Lượt 1 bắt ý chính · Lượt 2 soi bẫy đổi ý phút chót + Nghe chép âm đuôi"
        : isAptis
          ? "Nối từ Matching 5-10 · Flashcard B2 · Vá lỗi ngữ pháp làm phao nâng bậc"
          : "5 từ vựng B1–B2 · 3p sửa lỗi ngữ pháp",
      status: todayPlan.morningStatus,
      targetSection: primaryMorningSection,
      primaryBtnLabel: isEvenDay ? "Vào luyện Nghe →" : "Vào Core Từ & NP →",
      secondarySection: secondaryMorningSection,
      secondaryBtnLabel: isEvenDay ? "Core Từ & NP" : "Luyện Nghe",
      minutes: todayPlan.liteMode ? 5 : 10,
    },
    {
      slotField: "afternoonStatus",
      title: isEvenDay ? "Phiên Chiều (Ngày chẵn · Viết)" : "Phiên Chiều (Ngày lẻ · Đọc)",
      timeLabel: todayPlan.liteMode ? "5p nhẹ" : "15 phút",
      modeTag: "Im lặng",
      focusLine:
        pickedAfternoonEx?.title ??
        (isEvenDay
          ? isAptis
            ? "Aptis Writing CLB 4 Parts (Cặp Email 50w + 140w)"
            : "Writing Guided Studio B2"
          : isAptis
            ? "Aptis Reading 4 Parts (Xếp câu & Ghép 4 người)"
            : "Đọc hiểu Split-Pane"),
      subLine: isEvenDay
        ? isAptis
          ? "Rèn độ chênh văn phong Bạn thân (Informal) vs Quản lý CLB (Formal ≥ 40/50)"
          : "Viết theo khung B2 tắt spellcheck & gửi Antigravity chấm Diff"
        : isAptis
          ? "Săn móc xích xếp câu Part 2 & đọc quét theo từng người A-B-C-D ở Part 3"
          : "Đọc ẩn dịch, highlight dẫn chứng & lưu cụm từ hay",
      status: todayPlan.afternoonStatus,
      targetSection: primaryAfternoonSection,
      primaryBtnLabel: isEvenDay ? "Vào luyện Viết →" : "Vào luyện Đọc →",
      secondarySection: secondaryAfternoonSection,
      secondaryBtnLabel: isEvenDay ? "Luyện Đọc" : "Luyện Viết",
      minutes: todayPlan.liteMode ? 5 : 15,
    },
    {
      slotField: "eveningStatus",
      title: "Phiên Tối (Nói & FSRS)",
      timeLabel: todayPlan.liteMode ? "5p nhẹ" : "15 phút",
      modeTag: "Nói to ở nhà",
      focusLine:
        eveningEx[0]?.title ??
        (isAptis ? "Aptis Speaking: Tả Tranh & So sánh 2 Tranh (45s)" : "Speaking Studio"),
      subLine: `Thu âm gửi Antigravity chấm (${activeExam.targetLabel}) · Ôn ${dueReviewCount} thẻ FSRS đến hạn`,
      status: todayPlan.eveningStatus,
      targetSection: "speaking",
      primaryBtnLabel: "Vào phòng Nói →",
      secondarySection: "review",
      secondaryBtnLabel: `FSRS (${dueReviewCount})`,
      minutes: todayPlan.liteMode ? 5 : 15,
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-3.5">
      {/* Thanh tiêu đề ngày gọn 1 dòng */}
      <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("hub")}
              className="shrink-0 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              title="Quay về Màn hình Tổng (Danh sách các kỳ thi)"
            >
              ← Màn hình Tổng
            </button>
            <span className="shrink-0 rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
              {phaseLabel}
            </span>
            <h1 className="truncate text-[14px] font-bold text-[var(--ink-primary)]">
              {todayPlan.topicVi}
            </h1>
            <span className="hidden truncate text-[11.5px] text-[var(--ink-muted)] 2xl:inline">
              · Bắt đầu {formatDateVi(activeExam.sprintStartDate)} → Thi{" "}
              {formatDateVi(activeExam.examTargetDate)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!activeExam.diagnosticDone && (
            <button
              type="button"
              onClick={() => onNavigate("diagnostic")}
              className="cursor-pointer whitespace-nowrap rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11.5px] font-semibold text-white transition hover:opacity-90"
            >
              Đầu vào {activeExam.name.split(" ")[0]} (15p)
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onToggleLiteMode}
            className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
              todayPlan.liteMode
                ? "border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
            title="Hôm nay mệt hoặc bận? Rút ngắn xuống 5p/phiên để giữ chuỗi"
          >
            {todayPlan.liteMode ? "Chế độ nhẹ 5p" : "Hôm nay đuối"}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onAddBonusDrill}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-amber-500/50 bg-[var(--gold-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--gold)] transition hover:brightness-95"
            title="Ghi nhận thêm 1 vòng học vượt mức (+15 phút)"
          >
            + Học thêm
          </button>

          <a
            href="/api/export/backup"
            download
            className="whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
            title="Tải bản sao lưu JSON toàn bộ các kỳ thi & kho FSRS"
          >
            Sao lưu
          </a>
        </div>
      </div>

      {/* Hàng 1: 3 khung phiên học Sáng / Chiều / Tối */}
      <div className="grid shrink-0 grid-cols-3 gap-3">
        {sessionCards.map((card) => {
          const isDone = card.status === "done";
          const isLite = card.status === "lite";
          const completed = isDone || isLite;

          return (
            <div
              key={card.slotField}
              className={`flex flex-col justify-between rounded-xl border bg-[var(--bg-surface)] p-3.5 transition ${
                completed
                  ? "border-emerald-500/40"
                  : "border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                      {card.title}
                    </span>
                    <span className="font-mono-num whitespace-nowrap rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)]">
                      {card.timeLabel}
                    </span>
                  </div>
                  <span className="whitespace-nowrap text-[11px] font-medium text-[var(--ink-muted)]">
                    {card.modeTag}
                  </span>
                </div>
                <p className="mt-2 truncate text-[12.5px] font-semibold text-[var(--ink-primary)]">
                  {card.focusLine}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--ink-muted)]">
                  {card.subLine}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(card.targetSection)}
                    className="cursor-pointer text-[12px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    {card.primaryBtnLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(card.secondarySection)}
                    className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    {card.secondaryBtnLabel}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onUpdateSlot(
                      card.slotField,
                      completed ? "pending" : todayPlan.liteMode ? "lite" : "done",
                      completed ? 0 : card.minutes
                    )
                  }
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                    completed
                      ? "bg-[var(--success-soft)] text-[var(--success)]"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--border-hairline)]"
                  }`}
                >
                  {isDone ? "Đã xong" : isLite ? "Xong (Nhẹ)" : "Đánh dấu xong"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Hàng 2: 3 khung phân tích cân đối không khoảng trống chết */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-3">
        {/* Cột 1 (5/12): Overdrive Ring + 3 chỉ số + Heatmap lộ trình */}
        <div className="col-span-5 flex min-h-0 flex-col justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <OverdriveRing
              minutesSpent={todayPlan.minutesSpent}
              floorMinutes={profile.dailyFloorMinutes}
              bonusDrills={todayPlan.bonusDrills}
            />
            <div className="grid shrink-0 grid-cols-1 gap-1 text-right text-[11.5px]">
              <div className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                Chuỗi:{" "}
                <strong className="font-mono-num text-[var(--ink-primary)]">{streakDays}d</strong>
              </div>
              <div className="rounded bg-[var(--gold-soft)] px-2 py-0.5 text-[var(--gold)]">
                Vượt mức: <strong className="font-mono-num">{overdriveDays}d ★</strong>
              </div>
              <div className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                Kỳ này:{" "}
                <strong className="font-mono-num text-[var(--ink-primary)]">
                  {(totalMinutes / 60).toFixed(1)}h
                </strong>
              </div>
            </div>
          </div>

          {/* Thanh tiến độ 3 giai đoạn động theo tổng ngày kỳ thi */}
          <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
            {stages.map((stage) => {
              const activeStage = todayPlan.phase === stage.p;
              const passedStage = todayPlan.phase > stage.p;
              return (
                <div
                  key={stage.p}
                  className={`rounded-md border px-2 py-1 ${
                    activeStage
                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                      : passedStage
                        ? "border-emerald-500/30 bg-[var(--success-soft)] text-[var(--success)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                  }`}
                >
                  <div className="font-mono-num font-semibold">{stage.label}</div>
                  <div className="truncate opacity-85">{stage.desc}</div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-2">
            <Heatmap90
              plans={allPlans}
              totalDays={activeExam.totalDays}
              currentDay={activeExam.currentDay}
              floorMinutes={profile.dailyFloorMinutes}
              onSelectDay={onSelectDay}
            />
          </div>
        </div>

        {/* Cột 2 (4/12): Tiến độ kỹ năng theo đúng thang điểm kỳ thi */}
        <div className="col-span-4 min-h-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <SkillProgress exam={activeExam} />
        </div>

        {/* Cột 3 (3/12): Top 3 Lỗi Ngữ Pháp chung cần vá trước */}
        <div className="col-span-3 flex min-h-0 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
              Lỗi chung cần vá
            </h3>
            <span className="text-[11px] text-[var(--ink-muted)]">Bấm xem</span>
          </div>

          <div className="flex flex-1 flex-col justify-evenly gap-2 py-1">
            {topGrammarWeaknesses.length === 0 ? (
              <p className="text-[12px] text-[var(--ink-muted)]">
                Chưa ghi nhận lỗi nào. Làm bài Đầu vào để hệ thống chẩn đoán.
              </p>
            ) : (
              topGrammarWeaknesses.map((w) => {
                const rule = GRAMMAR_TAXONOMY[w.code];
                return (
                  <button
                    key={w.code}
                    type="button"
                    onClick={() => onInspectGrammar(w.code)}
                    className="w-full cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-left transition hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-[var(--danger)]">
                        {w.code}
                      </span>
                      <span className="font-mono-num text-[10.5px] text-[var(--ink-muted)]">
                        {w.count} lần
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                      {rule?.nameVi ?? w.code}
                    </div>
                    {w.latestFixed && (
                      <div className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                        {w.latestFixed}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <p className="text-[11px] text-[var(--ink-muted)]">
            Vá dứt điểm 3 lỗi này giúp tăng điểm cả Aptis, VSTEP lẫn IELTS.
          </p>
        </div>
      </div>
    </div>
  );
}
