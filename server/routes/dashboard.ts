import { Hono } from "hono";
import { z } from "zod";
import { getCollections } from "../db/client";
import type { ExamDailyPlanDoc } from "../db/schema";
import {
  ensureDailyPlansForTrack,
  getActiveExamTrack,
  mapExamTrackRow,
  resolveTodayStr,
  syncTrackDayWithCalendar,
} from "../db/examHelpers";
import { attemptOf, computeContentStock, getAttemptMap } from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import type { ContextualReviewSummary, GrammarCode, SkillType } from "../../src/types/vstep";

const router = new Hono();

function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

function isPlanActive(p: ExamDailyPlanDoc | undefined): boolean {
  if (!p) return false;
  return (
    p.morningStatus !== "pending" ||
    p.afternoonStatus !== "pending" ||
    p.eveningStatus !== "pending" ||
    p.minutesSpent > 0
  );
}

router.get("/dashboard", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();

  const requestedExamId = c.req.query("examId");
  const todayStr = resolveTodayStr(c.req.query("today"));
  const { profile: profileRow, track: rawActiveExam } = await getActiveExamTrack(requestedExamId);

  const activeExam = await syncTrackDayWithCalendar(rawActiveExam, todayStr);
  await ensureDailyPlansForTrack(activeExam.id, activeExam.totalDays, activeExam.examFamily);

  const [trackRows, everyPlanRow, allExerciseRows, attemptMap] = await Promise.all([
    col.examTracks.find({}).sort({ sortOrder: 1 }).toArray(),
    col.examDailyPlans.find({}).sort({ dayNumber: 1 }).toArray(),
    col.exercises.find({}).toArray(),
    getAttemptMap(),
  ]);

  const exerciseMap = new Map(allExerciseRows.map((e) => [e.id, e]));

  const examTracksSummary = trackRows.map((t) => {
    const tPlans = everyPlanRow.filter((p) => p.examId === t.id);
    const completedDaysCount = tPlans.filter((p) => isPlanActive(p)).length;
    const totalMinutesSpent = tPlans.reduce((sum, p) => sum + p.minutesSpent, 0);
    const exerciseCount = allExerciseRows.filter((e) => e.examId === t.id).length;

    const mapped = mapExamTrackRow(t);
    return {
      ...mapped,
      currentDay: t.id === activeExam.id ? activeExam.currentDay : mapped.currentDay,
      completedDaysCount,
      totalMinutesSpent,
      exerciseCount,
    };
  });

  const globalTotalMinutes = everyPlanRow.reduce((sum, p) => sum + p.minutesSpent, 0);

  const allPlanRows = everyPlanRow.filter((p) => p.examId === activeExam.id);
  const currentDay = activeExam.currentDay ?? 1;
  const todayPlanRow =
    allPlanRows.find((p) => p.dayNumber === currentDay) ?? allPlanRows[0];

  const examExercises = allExerciseRows
    .filter((e) => e.examId === activeExam.id && e.slot !== "diagnostic")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  let todayExRows = examExercises.filter((e) => e.dayNumber === currentDay);
  if (todayExRows.length === 0) {
    todayExRows = examExercises.filter((e) => attemptOf(attemptMap, e.id).count === 0).slice(0, 6);
  }

  const nowIso = new Date().toISOString();
  const [
    pendingSubRows,
    gradedSubRows,
    dueReviewCount,
    totalReviewCards,
    errorRows,
    noteRows,
    contentStock,
  ] = await Promise.all([
    col.submissions
      .find({ examId: activeExam.id, status: "pending_grading" })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray(),
    col.submissions
      .find({ examId: activeExam.id, status: "graded" })
      .sort({ gradedAt: -1 })
      .limit(6)
      .toArray(),
    col.reviewItems.countDocuments({ nextReviewAt: { $lte: nowIso } }),
    col.reviewItems.countDocuments({}),
    col.grammarErrorLogs.find({}).sort({ createdAt: -1 }).toArray(),
    col.coachNotes
      .find({ examId: activeExam.id })
      .sort({ createdAt: -1 })
      .limit(6)
      .toArray(),
    computeContentStock(activeExam.id, attemptMap),
  ]);

  // Tổng hợp trạng thái Luyện đề ↔ Ôn bài cũ theo ngữ cảnh cho màn Đang học
  const trackSubRows = await col.submissions
    .find({})
    .sort({ createdAt: -1 })
    .limit(250)
    .toArray();

  const reviewableSkills = new Set(["reading", "listening", "grammar", "vocab"]);
  const lastPracticeByEx = new Map<string, string>();
  const lastReviewByEx = new Map<string, string>();
  let practicedTodayCount = 0;
  let reviewedTodayCount = 0;

  for (const s of trackSubRows) {
    if (s.slot === "diagnostic") continue;
    const ans = safeJsonParse<{ mode?: string }>(s.userAnswerJson, {});
    const mode = ans.mode ?? "practice";
    const createdDay = s.createdAt.slice(0, 10);

    if (mode === "contextual_review" || mode === "reread") {
      if (createdDay === todayStr) reviewedTodayCount += 1;
      const prev = lastReviewByEx.get(s.exerciseId);
      if (!prev || s.createdAt > prev) lastReviewByEx.set(s.exerciseId, s.createdAt);
      continue;
    }

    if (mode === "dictation") continue;

    const ex = exerciseMap.get(s.exerciseId);
    if (!ex || ex.slot === "diagnostic" || !reviewableSkills.has(ex.skill)) continue;

    if (createdDay === todayStr) practicedTodayCount += 1;
    const prev = lastPracticeByEx.get(s.exerciseId);
    if (!prev || s.createdAt > prev) lastPracticeByEx.set(s.exerciseId, s.createdAt);
  }

  const completedEntries = Array.from(lastPracticeByEx.entries())
    .map(([exId, lastPracticeAt]) => {
      const ex = exerciseMap.get(exId)!;
      const lastReviewAt = lastReviewByEx.get(exId) ?? null;
      const needsReview = !lastReviewAt || lastPracticeAt > lastReviewAt;
      // Ưu tiên bài Đọc & Nghe trước vì có đoạn văn đầy đủ nhất để rút từ ngữ cảnh
      const skillPriority =
        ex.skill === "reading" ? 3 : ex.skill === "listening" ? 2 : 1;
      return { ex, lastPracticeAt, needsReview, skillPriority };
    })
    .sort((a, b) => {
      if (a.needsReview !== b.needsReview) return a.needsReview ? -1 : 1;
      if (a.lastPracticeAt.slice(0, 10) === b.lastPracticeAt.slice(0, 10)) {
        if (a.skillPriority !== b.skillPriority) return b.skillPriority - a.skillPriority;
      }
      return b.lastPracticeAt.localeCompare(a.lastPracticeAt);
    });

  const unreviewedEntries = completedEntries.filter((e) => e.needsReview);
  const topPick = unreviewedEntries[0] ?? completedEntries[0] ?? null;

  const contextualReview: ContextualReviewSummary = {
    completedCount: completedEntries.length,
    unreviewedCount: unreviewedEntries.length,
    recommendedExerciseId: topPick?.ex.id ?? null,
    recommendedTitle: topPick?.ex.title ?? null,
    recommendedSkill: (topPick?.ex.skill as SkillType | undefined) ?? null,
    practicedTodayCount,
    reviewedTodayCount,
  };

  const errorAgg = new Map<
    string,
    {
      count: number;
      resolvedCount: number;
      latestWrong: string;
      latestFixed: string;
      latestNoteEn: string;
      latestNoteVi: string;
    }
  >();
  for (const row of errorRows) {
    let stat = errorAgg.get(row.code);
    if (!stat) {
      stat = {
        count: 0,
        resolvedCount: 0,
        latestWrong: "",
        latestFixed: "",
        latestNoteEn: "",
        latestNoteVi: "",
      };
      errorAgg.set(row.code, stat);
    }
    if (row.resolved) {
      stat.resolvedCount += 1;
      continue;
    }
    stat.count += 1;
    if (!stat.latestWrong) {
      stat.latestWrong = row.wrongSentence;
      stat.latestFixed = row.fixedSentence;
      stat.latestNoteEn = row.noteEn;
      stat.latestNoteVi = row.noteVi;
    }
  }

  const topGrammarWeaknesses = Array.from(errorAgg.entries())
    .filter(([, stat]) => stat.count > 0)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 3)
    .map(([code, stat]) => ({
      code: code as GrammarCode,
      ...stat,
    }));

  const resolvedErrorTotal = Array.from(errorAgg.values()).reduce(
    (sum, s) => sum + s.resolvedCount,
    0
  );
  const unresolvedErrorTotal = Array.from(errorAgg.values()).reduce(
    (sum, s) => sum + s.count,
    0
  );

  const floorMin = profileRow?.dailyFloorMinutes ?? 30;
  let overdriveDays = 0;
  let totalMinutes = 0;
  let activeDaysCount = 0;

  for (const p of allPlanRows) {
    totalMinutes += p.minutesSpent;
    if (isPlanActive(p)) activeDaysCount += 1;
    if (p.bonusDrills > 0 || p.minutesSpent > floorMin) {
      overdriveDays += 1;
    }
  }

  const planByDay = new Map(allPlanRows.map((p) => [p.dayNumber, p]));
  let streakDays = 0;
  let cursor = currentDay;
  if (!isPlanActive(planByDay.get(cursor))) cursor -= 1;
  while (cursor >= 1 && isPlanActive(planByDay.get(cursor))) {
    streakDays += 1;
    cursor -= 1;
  }

  const mapPlan = (p: ExamDailyPlanDoc) => ({
    examId: p.examId,
    dayNumber: p.dayNumber,
    phase: p.phase,
    topicEn: p.topicEn,
    topicVi: p.topicVi,
    morningStatus: p.morningStatus as "pending" | "done" | "lite",
    afternoonStatus: p.afternoonStatus as "pending" | "done" | "lite",
    eveningStatus: p.eveningStatus as "pending" | "done" | "lite",
    liteMode: Boolean(p.liteMode),
    minutesSpent: p.minutesSpent,
    bonusDrills: p.bonusDrills,
    completedAt: p.completedAt,
  });

  const mapSub = (s: (typeof pendingSubRows)[number]) => {
    const ex = exerciseMap.get(s.exerciseId);
    return {
      id: s.id,
      examId: s.examId,
      exerciseId: s.exerciseId,
      exerciseTitle: ex?.title ?? s.exerciseId,
      exerciseSkill: ex?.skill,
      dayNumber: s.dayNumber,
      slot: s.slot,
      status: s.status,
      userAnswer: safeJsonParse(s.userAnswerJson, {}),
      audioUrl: s.audioUrl,
      scoreVstep: s.scoreVstep,
      cefrLevel: s.cefrLevel,
      grading: safeJsonParse(s.gradingJson, null),
      durationSec: s.durationSec,
      createdAt: s.createdAt,
      gradedAt: s.gradedAt,
    };
  };

  const activeExamFull =
    examTracksSummary.find((t) => t.id === activeExam.id) ?? activeExam;

  return c.json({
    activeExam: activeExamFull,
    examTracks: examTracksSummary,
    globalTotalMinutes,
    totalReviewCards,
    profile: {
      id: profileRow.id,
      activeExamId: activeExam.id,
      examTargetDate: activeExam.examTargetDate,
      examCenter: activeExam.examCenter,
      targetScore: activeExam.targetScore,
      sprintStartDate: activeExam.sprintStartDate,
      currentDay: activeExam.currentDay,
      totalDays: activeExam.totalDays,
      diagnosticDone: activeExam.diagnosticDone,
      estListening: activeExam.estListening,
      estReading: activeExam.estReading,
      estWriting: activeExam.estWriting,
      estSpeaking: activeExam.estSpeaking,
      estCore: activeExam.estCore,
      dailyFloorMinutes: profileRow.dailyFloorMinutes,
      explainDefaultLang: profileRow.explainDefaultLang as "en" | "vi",
      updatedAt: activeExam.updatedAt,
    },
    todayPlan: mapPlan(todayPlanRow),
    allPlans: allPlanRows.map(mapPlan),
    todayExercises: todayExRows.map((e) => ({
      id: e.id,
      examId: e.examId,
      dayNumber: e.dayNumber,
      slot: e.slot,
      skill: e.skill,
      part: e.part,
      level: e.level,
      accent: e.accent,
      title: e.title,
      summaryVi: e.summaryVi,
      estimatedMinutes: e.estimatedMinutes,
      content: safeJsonParse(e.contentJson, {}),
      audioUrl: e.audioUrl,
      source: e.source,
      createdAt: e.createdAt,
    })),
    pendingSubmissions: pendingSubRows.map(mapSub),
    recentGraded: gradedSubRows.map(mapSub),
    dueReviewCount,
    streakDays,
    activeDaysCount,
    overdriveDays,
    totalMinutes,
    topGrammarWeaknesses,
    grammarErrorTotals: { unresolved: unresolvedErrorTotal, resolved: resolvedErrorTotal },
    contentStock,
    contextualReview,
    calendarToday: todayStr,
    coachNotes: noteRows,
  });
});

const dailyPatchSchema = z.object({
  examId: z.string().optional(),
  morningStatus: z.enum(["pending", "done", "lite"]).optional(),
  afternoonStatus: z.enum(["pending", "done", "lite"]).optional(),
  eveningStatus: z.enum(["pending", "done", "lite"]).optional(),
  liteMode: z.boolean().optional(),
  addMinutes: z.number().int().min(1).max(180).optional(),
  addBonusDrill: z.boolean().optional(),
});

router.patch("/daily/:day", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const day = Number(c.req.param("day"));
  const body = await c.req.json();
  const parsed = dailyPatchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu không hợp lệ", issues: parsed.error.issues }, 400);
  }

  const { track } = await getActiveExamTrack(parsed.data.examId);
  if (!Number.isInteger(day) || day < 1 || day > track.totalDays) {
    return c.json({ error: `Ngày không hợp lệ (1–${track.totalDays})` }, 400);
  }

  const existing = await col.examDailyPlans.findOne({ examId: track.id, dayNumber: day });
  if (!existing) {
    return c.json({ error: "Không tìm thấy kế hoạch ngày" }, 404);
  }

  const data = parsed.data;
  const nextMorning = data.morningStatus ?? existing.morningStatus;
  const nextAfternoon = data.afternoonStatus ?? existing.afternoonStatus;
  const nextEvening = data.eveningStatus ?? existing.eveningStatus;
  const nextMinutes = existing.minutesSpent + (data.addMinutes ?? 0);
  const nextBonus = existing.bonusDrills + (data.addBonusDrill ? 1 : 0);

  const allDone =
    nextMorning !== "pending" && nextAfternoon !== "pending" && nextEvening !== "pending";

  await col.examDailyPlans.updateOne(
    { id: existing.id },
    {
      $set: {
        morningStatus: nextMorning,
        afternoonStatus: nextAfternoon,
        eveningStatus: nextEvening,
        liteMode: data.liteMode !== undefined ? (data.liteMode ? 1 : 0) : existing.liteMode,
        minutesSpent: nextMinutes,
        bonusDrills: nextBonus,
        completedAt: allDone ? existing.completedAt ?? new Date().toISOString() : null,
      },
    }
  );

  return c.json({
    ok: true,
    examId: track.id,
    dayNumber: day,
    minutesSpent: nextMinutes,
    bonusDrills: nextBonus,
  });
});

const profilePatchSchema = z.object({
  currentDay: z.number().int().min(1).max(365).optional(),
  examTargetDate: z.string().min(8).optional(),
  explainDefaultLang: z.enum(["en", "vi"]).optional(),
  dailyFloorMinutes: z.number().int().min(15).max(300).optional(),
  today: z.string().optional(),
});

router.patch("/profile", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu không hợp lệ" }, 400);
  }

  const now = new Date().toISOString();
  const { track } = await getActiveExamTrack();

  if (parsed.data.explainDefaultLang || parsed.data.dailyFloorMinutes !== undefined) {
    await col.learnerProfile.updateOne(
      { id: 1 },
      {
        $set: {
          ...(parsed.data.explainDefaultLang
            ? { explainDefaultLang: parsed.data.explainDefaultLang }
            : {}),
          ...(parsed.data.dailyFloorMinutes !== undefined
            ? { dailyFloorMinutes: parsed.data.dailyFloorMinutes }
            : {}),
          updatedAt: now,
        },
      }
    );
  }

  if (parsed.data.currentDay !== undefined || parsed.data.examTargetDate !== undefined) {
    const safeDay =
      parsed.data.currentDay !== undefined
        ? Math.min(track.totalDays, Math.max(1, parsed.data.currentDay))
        : track.currentDay;

    await col.examTracks.updateOne(
      { id: track.id },
      {
        $set: {
          currentDay: safeDay,
          ...(parsed.data.currentDay !== undefined
            ? { daySyncedOn: resolveTodayStr(parsed.data.today) }
            : {}),
          ...(parsed.data.examTargetDate ? { examTargetDate: parsed.data.examTargetDate } : {}),
          updatedAt: now,
        },
      }
    );
  }

  return c.json({ ok: true });
});

export default router;
