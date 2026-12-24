import { Hono } from "hono";
import crypto from "node:crypto";
import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { z } from "zod";
import { getCollections } from "../db/client";
import { getActiveExamTrack, recordStudyProgress } from "../db/examHelpers";
import { findContextPhrase, lookupCommonEnVi } from "../db/commonEnViDict";
import { lookupIpa } from "../db/ipaDictionary";
import {
  attemptOf,
  fsrsIdForCardKey,
  getAttemptMap,
  getVocabPool,
  matchingSetAttemptKey,
  vocabCardKey,
} from "../db/contentHelpers";
import { seedDatabaseIfEmpty } from "../db/seedData";
import {
  blendEstimate,
  computeQuizScoreForExam,
  formatExamScoreFull,
} from "../../src/lib/examUtils";
import type { SkillType } from "../../src/types/vstep";

const router = new Hono();
const scheduler = fsrs();

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatIntervalVi(nextDate: Date, now: Date): string {
  const diffMin = Math.max(1, Math.round((nextDate.getTime() - now.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút nữa`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ nữa`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} ngày nữa`;
}

router.get("/practice/vocab-grammar", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const [attemptMap, allVocab, allGrammar, savedReviews, vocabPool] = await Promise.all([
    getAttemptMap(),
    col.exercises.find({ skill: "vocab" }).sort({ createdAt: 1, id: 1 }).toArray(),
    col.exercises.find({ skill: "grammar" }).sort({ createdAt: 1, id: 1 }).toArray(),
    col.reviewItems.find({}).sort({ createdAt: -1 }).toArray(),
    getVocabPool(track.id),
  ]);

  const dictMeaningByWord = new Map<string, string>();
  const dictIpaByWord = new Map<string, string>();
  for (const w of [...vocabPool.fresh, ...vocabPool.learned]) {
    const key = w.term.trim().toLowerCase();
    if (key && w.meaningVi && !dictMeaningByWord.has(key)) {
      dictMeaningByWord.set(key, w.meaningVi);
    }
    const ipa = w.phonetic?.trim() || lookupIpa(w.term);
    if (key && ipa && !dictIpaByWord.has(key)) {
      dictIpaByWord.set(key, ipa);
    }
  }

  const trackVocab = allVocab.filter((e) => e.examId === track.id);
  const trackGrammar = allGrammar.filter((e) => e.examId === track.id);

  const vocabExercises = trackVocab.length > 0 ? trackVocab : allVocab;
  const grammarExercises = trackGrammar.length > 0 ? trackGrammar : allGrammar;

  return c.json({
    exam: track,
    currentDay: track.currentDay,
    vocabExercises: vocabExercises.map((e) => {
      const content = safeJson<{
        matchingSets?: Array<{
          taskTitle: string;
          wordBank?: string[];
          wordBankVi?: Record<string, string>;
          pairs?: Array<{ correctWord: string; explainVi?: string }>;
          [k: string]: unknown;
        }>;
        [k: string]: unknown;
      }>(e.contentJson, {});

      const enrichedMatchingSets = content.matchingSets?.map((set) => {
        const mergedVi: Record<string, string> = {};
        const mergedIpa: Record<string, string> = {};
        const explicitIpaMap =
          typeof set.wordBankIpa === "object" && set.wordBankIpa !== null
            ? (set.wordBankIpa as Record<string, string>)
            : {};
        for (const word of set.wordBank ?? []) {
          const low = word.trim().toLowerCase();
          const ipa =
            explicitIpaMap[word] ||
            explicitIpaMap[low] ||
            dictIpaByWord.get(low) ||
            lookupIpa(word);
          if (ipa) mergedIpa[word] = ipa;

          const fromExplicit =
            set.wordBankVi?.[word] ??
            set.wordBankVi?.[low] ??
            Object.entries(set.wordBankVi ?? {}).find(
              ([k]) => k.trim().toLowerCase() === low
            )?.[1];
          if (fromExplicit) {
            mergedVi[word] = fromExplicit;
            continue;
          }
          const fromDict = dictMeaningByWord.get(low);
          if (fromDict) {
            mergedVi[word] = fromDict;
            continue;
          }
          const pairHit = (set.pairs ?? []).find(
            (p) => p.correctWord.trim().toLowerCase() === low && p.explainVi
          );
          if (pairHit?.explainVi) {
            mergedVi[word] = pairHit.explainVi;
          }
        }
        return {
          ...set,
          wordBankVi: mergedVi,
          wordBankIpa: mergedIpa,
        };
      });

      const attempt = attemptOf(attemptMap, e.id);
      return {
        ...e,
        content: enrichedMatchingSets
          ? { ...content, matchingSets: enrichedMatchingSets }
          : content,
        attemptCount: attempt.count,
        lastAttemptAt: attempt.lastAt,
        attemptedSetTitles: (content.matchingSets ?? [])
          .map((s) => s.taskTitle)
          .filter((t) => attemptOf(attemptMap, matchingSetAttemptKey(e.id, t)).count > 0),
      };
    }),
    grammarExercises: grammarExercises.map((e) => {
      const attempt = attemptOf(attemptMap, e.id);
      return {
        ...e,
        content: safeJson(e.contentJson, {}),
        attemptCount: attempt.count,
        lastAttemptAt: attempt.lastAt,
      };
    }),
    savedVocabCount: savedReviews.filter(
      (r) => r.itemType === "vocab" || r.itemType === "upgrade"
    ).length,
  });
});

router.get("/practice/new-words", async (c) => {
  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const limit = Math.max(0, Math.min(40, Number(c.req.query("limit") ?? 8) || 0));

  const pool = await getVocabPool(track.id);
  const weekAgoIso = new Date(Date.now() - 7 * 86400000).toISOString();
  const recent = pool.learned
    .filter((w) => w.learnedAt >= weekAgoIso)
    .sort((a, b) => b.learnedAt.localeCompare(a.learnedAt))
    .slice(0, 80);

  return c.json({
    batch: pool.fresh.slice(0, limit),
    freshTotal: pool.fresh.length,
    learnedTotal: pool.learned.length,
    recent,
  });
});

const fsrsRateSchema = z.object({
  cardKey: z.string().min(1),
  itemType: z.enum(["vocab", "grammar", "upgrade", "mistake"]).default("vocab"),
  skill: z.string().default("vocab"),
  grammarCode: z.string().nullable().optional(),
  frontLabel: z.string().min(1),
  frontPrompt: z.string().min(1),
  backAnswer: z.string().min(1),
  backEn: z.string().min(1),
  backVi: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  addMinutes: z.number().int().min(0).max(30).default(0),
});

router.post("/practice/fsrs-rate", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = fsrsRateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu chấm FSRS không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const id = `fsrs-${crypto.createHash("sha1").update(d.cardKey).digest("hex").slice(0, 12)}`;

  const existing = await col.reviewItems.findOne({ id });
  const baseCard: Card = existing
    ? (() => {
        const raw = safeJson<Record<string, unknown>>(existing.fsrsStateJson, {});
        return {
          ...createEmptyCard(now),
          ...raw,
          due: raw.due ? new Date(String(raw.due)) : now,
          last_review: raw.last_review ? new Date(String(raw.last_review)) : undefined,
        } as Card;
      })()
    : createEmptyCard(now);

  const ratingMap = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  } as const;

  const outcome = scheduler.repeat(baseCard, now)[ratingMap[d.rating]];
  const nextCard = outcome.card;
  const nextReviewIso = nextCard.due.toISOString();

  if (existing) {
    await col.reviewItems.updateOne(
      { id },
      {
        $set: {
          fsrsStateJson: JSON.stringify(nextCard),
          nextReviewAt: nextReviewIso,
        },
      }
    );
  } else {
    await col.reviewItems.insertOne({
      id,
      itemType: d.itemType,
      skill: d.skill,
      grammarCode: d.grammarCode ?? null,
      frontJson: JSON.stringify({ label: d.frontLabel, prompt: d.frontPrompt }),
      backJson: JSON.stringify({ answer: d.backAnswer, en: d.backEn, vi: d.backVi }),
      fsrsStateJson: JSON.stringify(nextCard),
      nextReviewAt: nextReviewIso,
      createdAt: now.toISOString(),
    });
  }

  return c.json({
    ok: true,
    id,
    nextReviewAt: nextReviewIso,
    nextLabelVi: formatIntervalVi(nextCard.due, now),
  });
});

const saveCardSchema = z.object({
  itemType: z.enum(["vocab", "grammar", "upgrade", "mistake"]),
  skill: z.string().default("reading"),
  grammarCode: z.string().nullable().optional(),
  frontLabel: z.string().min(1),
  frontPrompt: z.string().min(1),
  meaningVi: z.string().optional(),
  backAnswer: z.string().min(1),
  backEn: z.string().min(1),
  backVi: z.string().min(1),
  sourceExerciseId: z.string().optional(),
});

router.post("/practice/save-card", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = saveCardSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu thẻ không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const key = `${d.itemType}:${d.frontPrompt.toLowerCase().trim()}`;
  const id = `card-${crypto.createHash("sha1").update(key).digest("hex").slice(0, 12)}`;

  await col.reviewItems.updateOne(
    { id },
    {
      $setOnInsert: {
        id,
        itemType: d.itemType,
        skill: d.skill,
        grammarCode: d.grammarCode ?? null,
        frontJson: JSON.stringify({
          label: d.frontLabel,
          prompt: d.frontPrompt,
          ...(d.meaningVi ? { meaningVi: d.meaningVi } : {}),
          sourceExerciseId: d.sourceExerciseId ?? null,
        }),
        backJson: JSON.stringify({
          answer: d.backAnswer,
          en: d.backEn,
          vi: d.backVi,
        }),
        fsrsStateJson: JSON.stringify(createEmptyCard(now)),
        nextReviewAt: now.toISOString(),
        createdAt: now.toISOString(),
      },
    },
    { upsert: true }
  );

  return c.json({ ok: true, id });
});

const vocabMatchingCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  taskTitle: z.string().default("Aptis Core Vocab Matching"),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  missedPairs: z
    .array(
      z.object({
        prompt: z.string(),
        correctWord: z.string(),
        explainEn: z.string(),
        explainVi: z.string(),
      })
    )
    .default([]),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/vocab-matching-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = vocabMatchingCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu Matching không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const nowIso = now.toISOString();
  const { track } = await getActiveExamTrack();

  const attemptMap = await getAttemptMap();
  const firstAttempt =
    attemptOf(attemptMap, matchingSetAttemptKey(d.exerciseId, d.taskTitle)).count === 0;

  const { score, cefrLevel } = computeQuizScoreForExam(
    d.correctCount,
    d.totalCount,
    track,
    "vocab"
  );
  const subId = `sub-vmatch-${crypto.randomBytes(4).toString("hex")}`;

  await col.submissions.insertOne({
    id: subId,
    examId: track.id,
    exerciseId: d.exerciseId,
    dayNumber: track.currentDay,
    slot: "morning",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "vocab_matching",
      taskTitle: d.taskTitle,
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = firstAttempt && track.examFamily === "aptis";
  if (countedInEstimate) {
    await col.examTracks.updateOne(
      { id: track.id },
      {
        $set: {
          estCore: blendEstimate(track.estCore, score, d.totalCount, track.scaleMax),
          updatedAt: nowIso,
        },
      }
    );
  }

  const emptyCard = createEmptyCard(now);
  for (const miss of d.missedPairs) {
    const revId = `rev-vm-${crypto
      .createHash("sha1")
      .update(`${miss.prompt}:${miss.correctWord}`)
      .digest("hex")
      .slice(0, 10)}`;
    await col.reviewItems.updateOne(
      { id: revId },
      {
        $setOnInsert: {
          id: revId,
          itemType: "vocab",
          skill: "vocab",
          grammarCode: null,
          frontJson: JSON.stringify({
            label: "Aptis Core Vocab Matching",
            prompt: miss.prompt,
            sourceExerciseId: d.exerciseId,
          }),
          backJson: JSON.stringify({
            answer: miss.correctWord,
            en: miss.explainEn,
            vi: miss.explainVi,
          }),
          fsrsStateJson: JSON.stringify(emptyCard),
          nextReviewAt: nowIso,
          createdAt: nowIso,
        },
      },
      { upsert: true }
    );
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "morning",
  });

  return c.json({
    ok: true,
    submissionId: subId,
    score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, "vocab"),
    savedMistakesCount: d.missedPairs.length,
    firstAttempt,
    countedInEstimate,
  });
});

const grammarCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  kind: z.enum(["clinic", "mcq"]).default("clinic"),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  answers: z.record(z.string(), z.number()).optional(),
  missedItems: z
    .array(
      z.object({
        code: z.string(),
        wrong: z.string(),
        fixed: z.string(),
        explainEn: z.string(),
        explainVi: z.string(),
      })
    )
    .default([]),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/grammar-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = grammarCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu ngữ pháp không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const nowIso = now.toISOString();
  const { track } = await getActiveExamTrack();

  const attemptMap = await getAttemptMap();
  const firstAttempt = attemptOf(attemptMap, d.exerciseId).count === 0;

  const { score, cefrLevel } = computeQuizScoreForExam(
    d.correctCount,
    d.totalCount,
    track,
    "grammar"
  );
  const subId = `sub-gram-${crypto.randomBytes(4).toString("hex")}`;

  await col.submissions.insertOne({
    id: subId,
    examId: track.id,
    exerciseId: d.exerciseId,
    dayNumber: track.currentDay,
    slot: "morning",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: d.kind === "mcq" ? "core_mcq" : "grammar_clinic",
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      ...(d.answers ? { answers: d.answers } : {}),
      missedCodes: d.missedItems.map((m) => m.code),
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = d.kind === "mcq" && firstAttempt && track.examFamily === "aptis";
  if (countedInEstimate) {
    await col.examTracks.updateOne(
      { id: track.id },
      {
        $set: {
          estCore: blendEstimate(track.estCore, score, d.totalCount, track.scaleMax),
          updatedAt: nowIso,
        },
      }
    );
  }

  if (d.kind === "clinic") {
    const emptyCard = createEmptyCard(now);
    for (const miss of d.missedItems) {
      await col.grammarErrorLogs.insertOne({
        id: `err-${crypto.randomBytes(4).toString("hex")}`,
        code: miss.code,
        submissionId: subId,
        wrongSentence: miss.wrong,
        fixedSentence: miss.fixed,
        noteEn: miss.explainEn,
        noteVi: miss.explainVi,
        resolved: 0,
        createdAt: nowIso,
      });

      const revId = `rev-gram-${crypto
        .createHash("sha1")
        .update(miss.wrong)
        .digest("hex")
        .slice(0, 10)}`;
      await col.reviewItems.updateOne(
        { id: revId },
        {
          $setOnInsert: {
            id: revId,
            itemType: "grammar",
            skill: "grammar",
            grammarCode: miss.code,
            frontJson: JSON.stringify({ label: `Sửa lỗi ${miss.code}`, prompt: miss.wrong }),
            backJson: JSON.stringify({
              answer: miss.fixed,
              en: miss.explainEn,
              vi: miss.explainVi,
            }),
            fsrsStateJson: JSON.stringify(emptyCard),
            nextReviewAt: nowIso,
            createdAt: nowIso,
          },
        },
        { upsert: true }
      );
    }
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "morning",
  });

  return c.json({
    ok: true,
    submissionId: subId,
    scoreVstep: score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, "grammar"),
    loggedMistakes: d.kind === "clinic" ? d.missedItems.length : 0,
    firstAttempt,
    countedInEstimate,
  });
});

router.get("/practice/reading", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const [attemptMap, readingRows, allSubs, allReviews] = await Promise.all([
    getAttemptMap(),
    col.exercises.find({ skill: "reading" }).sort({ createdAt: -1 }).toArray(),
    col.submissions.find({}).sort({ createdAt: -1 }).toArray(),
    col.reviewItems.find({ skill: "reading" }).toArray(),
  ]);

  const nonDiag = readingRows.filter((r) => r.slot !== "diagnostic");
  const trackPassages = nonDiag.filter((r) => r.examId === track.id);
  const passages = trackPassages.length > 0 ? trackPassages : nonDiag;

  const result = passages.map((ex) => {
    const exSubs = allSubs.filter((s) => s.exerciseId === ex.id);
    const attemptSubs = exSubs.filter(
      (s) =>
        s.slot !== "bonus" ||
        safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode !== "reread"
    );
    const rereadSubs = exSubs.filter(
      (s) => safeJson<Record<string, unknown>>(s.userAnswerJson, {}).mode === "reread"
    );
    const latestAttempt = attemptSubs[0] ?? null;

    const savedWords = allReviews
      .map((r) => ({
        id: r.id,
        front: safeJson<{
          label?: string;
          prompt?: string;
          sourceExerciseId?: string | null;
        }>(r.frontJson, {}),
        back: safeJson<{ answer?: string; en?: string; vi?: string }>(r.backJson, {}),
      }))
      .filter((r) => r.front.sourceExerciseId === ex.id);

    const rawAttemptAns = latestAttempt
      ? safeJson<Record<string, unknown>>(latestAttempt.userAnswerJson, {})
      : null;

    const latestAnswers =
      rawAttemptAns && typeof rawAttemptAns.answers === "object" && rawAttemptAns.answers !== null
        ? (rawAttemptAns.answers as Record<string, number>)
        : (rawAttemptAns as Record<string, number> | null);

    const attempt = attemptOf(attemptMap, ex.id);

    return {
      id: ex.id,
      examId: ex.examId,
      dayNumber: ex.dayNumber,
      slot: ex.slot,
      skill: ex.skill,
      part: ex.part,
      level: ex.level,
      title: ex.title,
      summaryVi: ex.summaryVi,
      estimatedMinutes: ex.estimatedMinutes,
      content: safeJson(ex.contentJson, {}),
      createdAt: ex.createdAt,
      completed: Boolean(latestAttempt),
      latestScore: latestAttempt?.scoreVstep ?? null,
      latestCefr: latestAttempt?.cefrLevel ?? null,
      latestAnswers,
      lastCompletedAt: latestAttempt?.createdAt ?? null,
      rereadCount: rereadSubs.length,
      lastRereadAt: rereadSubs[0]?.createdAt ?? null,
      attemptCount: attempt.count,
      lastAttemptAt: attempt.lastAt,
      savedWords,
    };
  });

  return c.json({ exam: track, passages: result });
});

const readingSubmitSchema = z.object({
  exerciseId: z.string().min(1),
  answers: z.record(z.string(), z.number()),
  orderedIds: z.array(z.string()).optional(),
  durationSec: z.number().int().min(0).default(0),
  autoSaveMistakes: z.boolean().default(true),
  assisted: z.boolean().default(false),
});

router.post("/practice/reading-submit", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = readingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu nộp bài đọc không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const ex = await col.exercises.findOne({ id: d.exerciseId });
  if (!ex) return c.json({ error: "Không tìm thấy bài đọc" }, 404);

  const { track } = await getActiveExamTrack(ex.examId);
  const attemptMap = await getAttemptMap();
  const firstAttempt = attemptOf(attemptMap, ex.id).count === 0;

  const content = safeJson<{
    orderingTask?: {
      correctOrder: string[];
    };
    questions?: Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      evidence: string;
      explainEn: string;
      explainVi: string;
    }>;
  }>(ex.contentJson, {});

  const questions = content.questions ?? [];
  let correctCount = 0;
  let totalCount = questions.length;
  const missedQuestions: typeof questions = [];

  for (const q of questions) {
    if (d.answers[q.id] === q.correctIndex) {
      correctCount += 1;
    } else {
      missedQuestions.push(q);
    }
  }

  let orderingCorrect = 0;
  let orderingTotal = 0;
  if (content.orderingTask && d.orderedIds && d.orderedIds.length > 0) {
    const expected = content.orderingTask.correctOrder;
    orderingTotal = expected.length;
    totalCount += orderingTotal;
    expected.forEach((expectedId, idx) => {
      if (d.orderedIds?.[idx] === expectedId) {
        orderingCorrect += 1;
        correctCount += 1;
      }
    });
  }

  const { score: scoreVstep, cefrLevel } = computeQuizScoreForExam(
    correctCount,
    Math.max(1, totalCount),
    track,
    "reading"
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const subId = `sub-read-${crypto.randomBytes(4).toString("hex")}`;

  await col.submissions.insertOne({
    id: subId,
    examId: track.id,
    exerciseId: ex.id,
    dayNumber: track.currentDay,
    slot: ex.slot === "afternoon" ? "afternoon" : "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "practice",
      answers: d.answers,
      ...(d.orderedIds ? { orderedIds: d.orderedIds } : {}),
      assisted: d.assisted,
      firstAttempt,
    }),
    audioUrl: null,
    scoreVstep,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = firstAttempt && !d.assisted && totalCount > 0;
  if (countedInEstimate) {
    await col.examTracks.updateOne(
      { id: track.id },
      {
        $set: {
          estReading: blendEstimate(track.estReading, scoreVstep, totalCount, track.scaleMax),
          updatedAt: nowIso,
        },
      }
    );
  }

  if (d.autoSaveMistakes && missedQuestions.length > 0) {
    const emptyCard = createEmptyCard(now);
    for (const q of missedQuestions) {
      const revId = `rev-rq-${crypto
        .createHash("sha1")
        .update(`${ex.id}:${q.id}`)
        .digest("hex")
        .slice(0, 10)}`;
      await col.reviewItems.updateOne(
        { id: revId },
        {
          $setOnInsert: {
            id: revId,
            itemType: "mistake",
            skill: "reading",
            grammarCode: null,
            frontJson: JSON.stringify({
              label: `Đọc hiểu (${track.name}) · ${ex.title}`,
              prompt: q.prompt,
              sourceExerciseId: ex.id,
            }),
            backJson: JSON.stringify({
              answer: q.options[q.correctIndex] ?? "",
              en: q.explainEn,
              vi: q.explainVi,
            }),
            fsrsStateJson: JSON.stringify(emptyCard),
            nextReviewAt: nowIso,
            createdAt: nowIso,
          },
        },
        { upsert: true }
      );
    }
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "afternoon",
    forceBonusOnAlreadyDone: true,
  });

  return c.json({
    ok: true,
    submissionId: subId,
    correctCount,
    totalCount,
    orderingCorrect,
    orderingTotal,
    scoreVstep,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(scoreVstep, track, "reading"),
    savedMistakesCount: d.autoSaveMistakes ? missedQuestions.length : 0,
    firstAttempt,
    countedInEstimate,
  });
});

router.post("/practice/reading-reread", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const exerciseId = String(body?.exerciseId || "");
  if (!exerciseId) return c.json({ error: "Thiếu exerciseId" }, 400);

  const nowIso = new Date().toISOString();
  const { track } = await getActiveExamTrack();

  await col.submissions.insertOne({
    id: `sub-reread-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "reread",
      recalledCount: Number(body?.recalledCount ?? 0),
    }),
    audioUrl: null,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec: Math.max(0, Number(body?.durationSec ?? 0) || 0),
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  return c.json({ ok: true });
});

const mockResultSchema = z.object({
  paper: z.enum(["core", "reading", "listening"]),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  sourceExerciseIds: z.array(z.string().min(1)).default([]),
  durationSec: z.number().int().min(0).default(0),
  official: z.boolean().default(false),
  testName: z.string().max(120).optional(),
  detail: z.record(z.string(), z.unknown()).optional(),
});

router.post("/practice/mock-result", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = mockResultSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Dữ liệu kết quả thi thử không hợp lệ", issues: parsed.error.issues },
      400
    );
  }

  const d = parsed.data;
  if (d.correctCount > d.totalCount) {
    return c.json({ error: "Số câu đúng không thể lớn hơn tổng số câu" }, 400);
  }

  const { track } = await getActiveExamTrack();
  const attemptMap = await getAttemptMap();
  const sourceIds = Array.from(new Set(d.sourceExerciseIds));
  const seenBefore = sourceIds.some((id) => attemptOf(attemptMap, id).count > 0);
  const fresh = d.official ? true : sourceIds.length > 0 && !seenBefore;

  const skill = d.paper === "core" ? "grammar" : d.paper;
  const { score, cefrLevel } = computeQuizScoreForExam(d.correctCount, d.totalCount, track, skill);

  const nowIso = new Date().toISOString();
  const subId = `sub-mock-${crypto.randomBytes(4).toString("hex")}`;
  await col.submissions.insertOne({
    id: subId,
    examId: track.id,
    exerciseId: d.official ? `official-${d.paper}` : `mock-${d.paper}`,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "mock",
      paper: d.paper,
      official: d.official,
      testName: d.testName ?? null,
      correctCount: d.correctCount,
      totalCount: d.totalCount,
      fresh,
      sourceExerciseIds: sourceIds,
      detail: d.detail ?? null,
    }),
    audioUrl: null,
    scoreVstep: score,
    cefrLevel,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  const countedInEstimate = fresh && (d.paper !== "core" || track.examFamily === "aptis");
  if (countedInEstimate) {
    const itemsForWeight = d.official ? Math.max(30, d.totalCount) : d.totalCount;
    const blend = (current: number) =>
      blendEstimate(current, score, itemsForWeight, track.scaleMax);
    const patch =
      d.paper === "core"
        ? { estCore: blend(track.estCore) }
        : d.paper === "reading"
          ? { estReading: blend(track.estReading) }
          : { estListening: blend(track.estListening) };
    await col.examTracks.updateOne(
      { id: track.id },
      { $set: { ...patch, updatedAt: nowIso } }
    );
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    addBonus: true,
  });

  return c.json({
    ok: true,
    submissionId: subId,
    score,
    cefrLevel,
    scoreFormatted: formatExamScoreFull(score, track, skill),
    fresh,
    countedInEstimate,
  });
});

router.get("/practice/mock-results", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const rows = await col.submissions
    .find({ examId: track.id, slot: "bonus" })
    .sort({ createdAt: -1 })
    .toArray();

  const results = rows
    .map((r) => ({ row: r, ans: safeJson<Record<string, unknown>>(r.userAnswerJson, {}) }))
    .filter(({ ans }) => ans.mode === "mock")
    .slice(0, 40)
    .map(({ row, ans }) => ({
      id: row.id,
      paper: String(ans.paper ?? ""),
      official: Boolean(ans.official),
      testName: typeof ans.testName === "string" ? ans.testName : null,
      correctCount: Number(ans.correctCount ?? 0),
      totalCount: Number(ans.totalCount ?? 0),
      fresh: Boolean(ans.fresh),
      score: row.scoreVstep,
      cefrLevel: row.cefrLevel,
      durationSec: row.durationSec,
      createdAt: row.createdAt,
    }));

  return c.json({ exam: track, results });
});

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildFlexibleTermRegex(term: string, pos = ""): RegExp {
  const clean = term.trim().toLowerCase();
  const posLow = pos.toLowerCase();
  const isVerb = posLow.includes("verb");
  const isNounOnly = posLow.includes("noun") && !isVerb;
  const isAdjOnly = posLow.includes("adj") && !isVerb && !posLow.includes("noun");

  if (clean.includes(" ")) {
    const parts = clean.split(/\s+/).map((w, idx) => {
      if (idx === 0 && w.length >= 4 && !isAdjOnly) {
        if (w.endsWith("e")) {
          return (
            escapeRegex(w.slice(0, -1)) +
            (isNounOnly ? "(?:e|es)" : "(?:e|es|ed|ing)")
          );
        }
        if (w.endsWith("y")) {
          return (
            escapeRegex(w.slice(0, -1)) +
            (isNounOnly ? "(?:y|ies)" : "(?:y|ies|ied|ying)")
          );
        }
        return escapeRegex(w) + (isNounOnly ? "(?:s|es)?" : "(?:s|es|ed|ing)?");
      }
      return escapeRegex(w);
    });
    return new RegExp(`\\b(${parts.join("\\s+")})\\b`, "i");
  }
  if (clean.length <= 3 || isAdjOnly) {
    return new RegExp(`\\b(${escapeRegex(clean)})\\b`, "i");
  }
  if (isNounOnly) {
    if (clean === "produce") {
      // Tránh nhầm động từ 'produce' (tạo ra) với danh từ 'produce' (nông sản tươi)
      return new RegExp(`\\b(fresh\\s+produce|local\\s+produce|organic\\s+produce)\\b`, "i");
    }
    if (clean.endsWith("y")) {
      return new RegExp(`\\b(${escapeRegex(clean.slice(0, -1))}(?:y|ies))\\b`, "i");
    }
    return new RegExp(`\\b(${escapeRegex(clean)}(?:s|es)?)\\b`, "i");
  }
  if (clean.endsWith("e")) {
    return new RegExp(
      `\\b(${escapeRegex(clean.slice(0, -1))}(?:e|es|ed|ing))\\b`,
      "i"
    );
  }
  if (clean.endsWith("y")) {
    return new RegExp(`\\b(${escapeRegex(clean.slice(0, -1))}(?:y|ies|ied|ying))\\b`, "i");
  }
  return new RegExp(`\\b(${escapeRegex(clean)}(?:s|es|d|ed|ing)?)\\b`, "i");
}

router.get("/practice/contextual-review", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const { track } = await getActiveExamTrack(c.req.query("examId"));

  const [exerciseRows, subRows, reviewRows, vocabPool] = await Promise.all([
    col.exercises
      .find({
        slot: { $ne: "diagnostic" },
        skill: { $in: ["reading", "listening", "grammar", "vocab"] },
      })
      .toArray(),
    col.submissions.find({}).sort({ createdAt: -1 }).toArray(),
    col.reviewItems.find({}).sort({ createdAt: -1 }).toArray(),
    getVocabPool(track.id),
  ]);

  const dictWords = [...vocabPool.fresh, ...vocabPool.learned];
  const dictByTerm = new Map(dictWords.map((w) => [w.term.toLowerCase(), w]));

  const practiceSubsByEx = new Map<string, typeof subRows>();
  const reviewSubsByEx = new Map<string, typeof subRows>();

  for (const s of subRows) {
    if (s.slot === "diagnostic") continue;
    const ans = safeJson<Record<string, unknown>>(s.userAnswerJson, {});
    const mode = String(ans.mode ?? "practice");

    if (mode === "contextual_review" || mode === "reread") {
      const arr = reviewSubsByEx.get(s.exerciseId) ?? [];
      arr.push(s);
      reviewSubsByEx.set(s.exerciseId, arr);
      continue;
    }
    if (mode === "dictation" || mode === "mock") continue;

    const arr = practiceSubsByEx.get(s.exerciseId) ?? [];
    arr.push(s);
    practiceSubsByEx.set(s.exerciseId, arr);
  }

      // Cũng hỗ trợ bộ Core Grammar dự phòng builtin nếu người học làm bộ mặc định
  const builtinStubs =
    practiceSubsByEx.has("builtin-core-grammar-mcq") &&
    !exerciseRows.some((e) => e.id === "builtin-core-grammar-mcq")
      ? [
          {
            id: "builtin-core-grammar-mcq",
            examId: track.id,
            dayNumber: 1,
            slot: "morning",
            skill: "grammar",
            part: "Aptis Core Grammar",
            level: "B2",
            accent: null,
            title: "Bộ câu Core Ngữ pháp trọng tâm (A/B/C)",
            summaryVi: "10 câu ngữ pháp cốt lõi đã làm.",
            estimatedMinutes: 10,
            contentJson: JSON.stringify({ mcqItems: [] }),
            audioUrl: null,
            source: "builtin",
            createdAt: new Date().toISOString(),
          },
        ]
      : [];

  const packs = [...exerciseRows, ...builtinStubs]
    .filter((ex) => (practiceSubsByEx.get(ex.id)?.length ?? 0) > 0)
    .map((ex) => {
      const pSubs = practiceSubsByEx.get(ex.id) ?? [];
      const rSubs = reviewSubsByEx.get(ex.id) ?? [];
      const latestPractice = pSubs[0];
      const latestReview = rSubs[0] ?? null;
      const rawAns = safeJson<Record<string, unknown>>(latestPractice.userAnswerJson, {});
      const userAnswers =
        rawAns && typeof rawAns.answers === "object" && rawAns.answers !== null
          ? (rawAns.answers as Record<string, number>)
          : {};

      const content = safeJson<Record<string, unknown>>(ex.contentJson, {});
      const passages: Array<{ id: string; label: string; textEn: string; textVi: string }> = [];
      const questions: Array<{
        id: string;
        prompt: string;
        options: string[];
        correctIndex: number;
        userAnswerIndex: number | null;
        wasWrong: boolean;
        code?: string | null;
        evidence?: string;
        paraphrase?: { inText: string; inAnswer: string };
        explainEn: string;
        explainVi: string;
      }> = [];

      if (ex.skill === "reading") {
        const ordering = content.orderingTask as
          | {
              title?: string;
              topicVi?: string;
              firstSentenceFixed: string;
              jumbledSentences: Array<{ id: string; textEn: string; textVi: string }>;
              correctOrder: string[];
            }
          | undefined;
        if (ordering && ordering.jumbledSentences?.length) {
          const orderedSents = ordering.correctOrder
            .map((sid) => ordering.jumbledSentences.find((j) => j.id === sid))
            .filter((x): x is { id: string; textEn: string; textVi: string } => Boolean(x));
          passages.push({
            id: "ordering",
            label: `Part 2 · ${ordering.title ?? "Đoạn văn sắp xếp hoàn chỉnh"}`,
            textEn: [ordering.firstSentenceFixed, ...orderedSents.map((s) => s.textEn)].join(" "),
            textVi: [
              ordering.topicVi ? `(${ordering.topicVi})` : "",
              ...orderedSents.map((s) => s.textVi),
            ]
              .filter(Boolean)
              .join(" "),
          });
        }

        const paras = (content.paragraphs ?? []) as Array<{
          id: string;
          label: string;
          textEn: string;
          textVi: string;
        }>;
        for (const p of paras) {
          passages.push(p);
        }

        const qs = (content.questions ?? []) as Array<{
          id: string;
          prompt: string;
          options: string[];
          correctIndex: number;
          evidence?: string;
          paraphrase?: { inText: string; inAnswer: string };
          explainEn: string;
          explainVi: string;
        }>;
        for (const q of qs) {
          const picked =
            typeof userAnswers[q.id] === "number" ? Number(userAnswers[q.id]) : null;
          questions.push({
            id: q.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            userAnswerIndex: picked,
            wasWrong: picked !== null && picked !== q.correctIndex,
            evidence: q.evidence,
            paraphrase: q.paraphrase,
            explainEn: q.explainEn,
            explainVi: q.explainVi,
          });
        }
      } else if (ex.skill === "listening") {
        const segs = (content.segments ?? []) as Array<{
          speaker: string;
          accent?: string;
          textEn: string;
          textVi: string;
        }>;
        segs.forEach((seg, idx) => {
          passages.push({
            id: `seg-${idx}`,
            label: `${seg.speaker}${seg.accent ? ` (${seg.accent})` : ""}`,
            textEn: seg.textEn,
            textVi: seg.textVi,
          });
        });

        const qs = (content.questions ?? []) as Array<{
          id: string;
          prompt: string;
          options: string[];
          correctIndex: number;
          paraphrase?: { inText: string; inAnswer: string };
          explainEn: string;
          explainVi: string;
        }>;
        for (const q of qs) {
          const picked =
            typeof userAnswers[q.id] === "number" ? Number(userAnswers[q.id]) : null;
          questions.push({
            id: q.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            userAnswerIndex: picked,
            wasWrong: picked !== null && picked !== q.correctIndex,
            paraphrase: q.paraphrase,
            explainEn: q.explainEn,
            explainVi: q.explainVi,
          });
        }
      } else if (ex.skill === "grammar") {
        const mcqs = (content.mcqItems ?? []) as Array<{
          id: string;
          code: string;
          prompt: string;
          options: string[];
          correctIndex: number;
          explainEn: string;
          explainVi: string;
        }>;
        if (mcqs.length > 0) {
          const completedLinesEn: string[] = [];
          const completedLinesVi: string[] = [];
          mcqs.forEach((m, idx) => {
            const ansWord = m.options[m.correctIndex] ?? "";
            const filled = m.prompt.replace(/_{3,}/g, ansWord);
            completedLinesEn.push(`${idx + 1}. ${filled.replace(/\n/g, " — ")}`);
            completedLinesVi.push(`${idx + 1}. [${m.code}] ${m.explainVi}`);
            const picked =
              typeof userAnswers[m.id] === "number" ? Number(userAnswers[m.id]) : null;
            questions.push({
              id: m.id,
              prompt: m.prompt,
              options: m.options,
              correctIndex: m.correctIndex,
              userAnswerIndex: picked,
              wasWrong: picked !== null && picked !== m.correctIndex,
              code: m.code,
              explainEn: m.explainEn,
              explainVi: m.explainVi,
            });
          });
          passages.push({
            id: "gram-context",
            label: "Các câu & hội thoại hoàn chỉnh trong bộ đề đã làm",
            textEn: completedLinesEn.join("\n"),
            textVi: completedLinesVi.join("\n"),
          });
        } else {
          const drills = (content.drills ?? []) as Array<{
            id: string;
            code: string;
            wrong: string;
            fixed: string;
            fixOptions: string[];
            correctOptionIndex: number;
            explainEn: string;
            explainVi: string;
          }>;
          if (drills.length > 0) {
            passages.push({
              id: "drill-context",
              label: "Các câu chuẩn B2 sau khi sửa lỗi",
              textEn: drills.map((d, idx) => `${idx + 1}. ${d.fixed}`).join("\n"),
              textVi: drills.map((d, idx) => `${idx + 1}. [${d.code}] ${d.explainVi}`).join("\n"),
            });
            for (const d of drills) {
              questions.push({
                id: d.id,
                prompt: `Sửa câu sai: "${d.wrong}"`,
                options: d.fixOptions,
                correctIndex: d.correctOptionIndex,
                userAnswerIndex: null,
                wasWrong: false,
                code: d.code,
                explainEn: d.explainEn,
                explainVi: d.explainVi,
              });
            }
          }
        }
      }

      const renderCompletedMatchingLine = (prompt: string, word: string) =>
        /_{3,}/.test(prompt)
          ? prompt.replace(/_{3,}/g, word)
          : `${word} — ${prompt}`;

      const renderCompletedMatchingLineVi = (
        pair: {
          prompt: string;
          promptVi?: string;
          completedVi?: string;
          correctWord: string;
          explainVi?: string;
        },
        wordBankVi?: Record<string, string>,
        wordMeaningVi?: string,
        includeWordPrefix = true
      ): string => {
        if (pair.completedVi?.trim()) {
          return pair.completedVi.trim();
        }
        const promptVi = (pair.promptVi ?? "").trim();
        const wordVi = (
          wordMeaningVi ||
          wordBankVi?.[pair.correctWord] ||
          wordBankVi?.[pair.correctWord.toLowerCase()] ||
          ""
        ).trim();

        if (promptVi) {
          if (/_{3,}/.test(promptVi)) {
            let shortFill = wordVi ? wordVi.split(/[;,/]/)[0].trim() : pair.correctWord;
            const beforeBlank = promptVi.split(/_{3,}/)[0].trim().toLowerCase();
            for (const prefix of ["sự ", "mức ", "buổi ", "đơn ", "khoản ", "lời "]) {
              if (
                shortFill.toLowerCase().startsWith(prefix) &&
                (beforeBlank.endsWith(prefix.trim()) ||
                  (prefix === "sự " &&
                    (beforeBlank.endsWith("tình trạng") || beforeBlank.endsWith("một"))))
              ) {
                shortFill = shortFill.slice(prefix.length).trim();
                break;
              }
            }
            return promptVi.replace(/_{3,}/g, shortFill);
          }
          const cleanPromptVi = promptVi
            .replace(/\s*\.\.\.\s*$/, "")
            .replace(/\s+là một$/i, "")
            .trim();
          if (
            includeWordPrefix &&
            wordVi &&
            !cleanPromptVi.toLowerCase().includes(wordVi.toLowerCase())
          ) {
            return `${wordVi} — ${cleanPromptVi}`;
          }
          return cleanPromptVi;
        }

        return (pair.explainVi ?? "").trim();
      };

      let displayedVocabSets: Array<{
        id: string;
        taskTitle: string;
        wordBank: string[];
        wordBankVi?: Record<string, string>;
        pairs: Array<{
          id: string;
          prompt: string;
          promptVi?: string;
          completedVi?: string;
          correctWord: string;
          explainEn: string;
          explainVi: string;
        }>;
      }> = [];

      const allMatchingSets = (content.matchingSets ?? []) as typeof displayedVocabSets;

      if (ex.skill === "vocab") {
        const sets = allMatchingSets;
        const attemptedTaskTitles = new Set<string>();
        for (const sub of pSubs) {
          const ans = safeJson<{ taskTitle?: unknown }>(sub.userAnswerJson, {});
          if (typeof ans.taskTitle === "string") attemptedTaskTitles.add(ans.taskTitle);
        }
        const matchedSets = sets.filter((s) => attemptedTaskTitles.has(s.taskTitle));
        displayedVocabSets = matchedSets.length > 0 ? matchedSets : sets.slice(0, 1);

        for (const pickedSet of displayedVocabSets) {
          passages.push({
            id: pickedSet.id,
            label: pickedSet.taskTitle,
            textEn: pickedSet.pairs
              .map((p, idx) => `${idx + 1}. ${renderCompletedMatchingLine(p.prompt, p.correctWord)}`)
              .join("\n"),
            textVi: pickedSet.pairs
              .map((p, idx) => {
                const dictHit = dictByTerm.get(p.correctWord.toLowerCase());
                const lineVi = renderCompletedMatchingLineVi(
                  p,
                  pickedSet.wordBankVi,
                  dictHit?.meaningVi
                );
                return `${idx + 1}. ${lineVi || p.correctWord}`;
              })
              .join("\n"),
          });
        }
      }

      // Cắt toàn bộ đoạn văn thành các câu đơn để gán ngữ cảnh gốc chính xác cho từng từ
      const sentencePool: Array<{ en: string; vi: string }> = [];
      for (const p of passages) {
        const enLines = p.textEn.split(/\n+/).map((s) => s.trim()).filter(Boolean);
        const viLines = p.textVi.split(/\n+/).map((s) => s.trim()).filter(Boolean);
        if (enLines.length > 1 && enLines.length === viLines.length) {
          enLines.forEach((line, i) => {
            if (line.length >= 10) {
              sentencePool.push({
                en: line.replace(/^\d+\.\s*/, ""),
                vi: viLines[i].replace(/^\d+\.\s*/, ""),
              });
            }
          });
        } else {
          const sents = p.textEn
            .split(/(?<=[.!?])\s+|\n+/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 12);
          for (const s of sents) {
            sentencePool.push({ en: s, vi: p.textVi });
          }
        }
      }

      const vocabItems: Array<{
        id: string;
        term: string;
        matchedSurface: string;
        pos: string;
        phonetic?: string;
        meaningVi: string;
        contextSentenceEn: string;
        contextSentenceVi: string;
        noteEn: string;
        noteVi: string;
        fromUserSelection: boolean;
        fromMistake?: boolean;
      }> = [];
      const seenTerms = new Set<string>();

      const pushVocab = (item: (typeof vocabItems)[number]) => {
        const key = item.term.trim().toLowerCase();
        if (!key || seenTerms.has(key)) return;
        seenTerms.add(key);
        const resolvedIpa =
          item.phonetic?.trim() || dictByTerm.get(key)?.phonetic?.trim() || lookupIpa(item.term);
        vocabItems.push({
          ...item,
          ...(resolvedIpa ? { phonetic: resolvedIpa } : {}),
        });
      };

      // 1. Từ từng làm nhầm (nối từ Matching) hoặc từ do chính người học bôi đen / tự lưu từ bài này
      for (const rev of reviewRows) {
        if (rev.itemType !== "vocab" && rev.itemType !== "upgrade") continue;
        const front = safeJson<{
          label?: string;
          prompt?: string;
          meaningVi?: string;
          sourceExerciseId?: string | null;
        }>(rev.frontJson, {});
        if (front.sourceExerciseId !== ex.id || !front.prompt) continue;
        const back = safeJson<{ answer?: string; en?: string; vi?: string }>(rev.backJson, {});

        const isMatchingMistake =
          rev.id.startsWith("rev-vm-") ||
          front.label === "Aptis Core Vocab Matching";

        if (isMatchingMistake) {
          const answerWord = (back.answer ?? "").trim();
          if (!answerWord) continue;
          const dictHit = dictByTerm.get(answerWord.toLowerCase());
          const matchedPairSet = allMatchingSets.find((s) =>
            (s.pairs ?? []).some(
              (p) =>
                p.correctWord.toLowerCase() === answerWord.toLowerCase() &&
                p.prompt.trim().toLowerCase() === front.prompt!.trim().toLowerCase()
            )
          );
          const matchedPair = matchedPairSet?.pairs.find(
            (p) =>
              p.correctWord.toLowerCase() === answerWord.toLowerCase() &&
              p.prompt.trim().toLowerCase() === front.prompt!.trim().toLowerCase()
          );
          const wordViFromSet =
            matchedPairSet?.wordBankVi?.[answerWord] ??
            matchedPairSet?.wordBankVi?.[answerWord.toLowerCase()];
          const resolvedVi =
            dictHit?.meaningVi || wordViFromSet || back.vi || "Từ từng chọn nhầm trong bài";
          const completedEn = renderCompletedMatchingLine(front.prompt.trim(), answerWord);
          const completedVi = matchedPair
            ? renderCompletedMatchingLineVi(matchedPair, matchedPairSet?.wordBankVi, resolvedVi, false)
            : back.vi || dictHit?.exampleVi || "";
          pushVocab({
            id: dictHit?.id ?? rev.id,
            term: answerWord,
            matchedSurface: answerWord,
            pos: dictHit?.pos ?? (answerWord.includes(" ") ? "phrase" : "word"),
            meaningVi: resolvedVi,
            contextSentenceEn: completedEn,
            contextSentenceVi: completedVi,
            noteEn: back.en || "",
            noteVi: "",
            fromUserSelection: false,
            fromMistake: true,
          });
          continue;
        }

        const rawTerm = front.prompt.trim();
        const dictHit = dictByTerm.get(rawTerm.toLowerCase());
        const foundSent = sentencePool.find((s) =>
          s.en.toLowerCase().includes(rawTerm.toLowerCase())
        );

        const resolvedMeaning =
          front.meaningVi ||
          dictHit?.meaningVi ||
          back.vi ||
          (back.answer && back.answer.toLowerCase() !== rawTerm.toLowerCase()
            ? back.answer
            : "Từ bạn đánh dấu từ đoạn văn");

        pushVocab({
          id: dictHit?.id ?? rev.id,
          term: rawTerm,
          matchedSurface: rawTerm,
          pos: dictHit?.pos ?? (rawTerm.includes(" ") ? "phrase" : "word"),
          meaningVi: resolvedMeaning,
          contextSentenceEn: foundSent?.en ?? dictHit?.exampleEn ?? rawTerm,
          contextSentenceVi: foundSent?.vi ?? dictHit?.exampleVi ?? back.vi ?? "",
          noteEn: dictHit?.tipEn ?? back.en ?? "",
          noteVi: dictHit?.tipVi ?? back.vi ?? "",
          fromUserSelection: true,
        });
      }

      // 2. Các cụm từ B2 trọng tâm được biên soạn sẵn trong bài đọc (keyPhrases)
      const keyPhrases = (content.keyPhrases ?? []) as Array<{
        phrase: string;
        meaningVi: string;
        noteEn: string;
        noteVi: string;
      }>;
      for (const kp of keyPhrases) {
        const foundSent = sentencePool.find((s) =>
          s.en.toLowerCase().includes(kp.phrase.toLowerCase())
        );
        const dictHit = dictByTerm.get(kp.phrase.toLowerCase());
        pushVocab({
          id: dictHit?.id ?? `kp-${ex.id}-${kp.phrase}`,
          term: kp.phrase,
          matchedSurface: kp.phrase,
          pos: dictHit?.pos ?? "phrase",
          meaningVi: kp.meaningVi,
          contextSentenceEn: foundSent?.en ?? passages[0]?.textEn ?? kp.phrase,
          contextSentenceVi: foundSent?.vi ?? kp.noteVi ?? "",
          noteEn: kp.noteEn,
          noteVi: kp.noteVi,
          fromUserSelection: false,
        });
      }

      // 2b. Với bài Vocab Matching: ưu tiên trích trực tiếp các từ đáp án đúng của toàn bộ Task đã làm
      // (đặt trước bước quét từ điển để bản dịch câu luôn khớp chính xác 100% với câu gốc của từng cặp)
      if (ex.skill === "vocab") {
        for (const pickedSet of displayedVocabSets) {
          for (const pair of pickedSet.pairs ?? []) {
            const dictHit = dictByTerm.get(pair.correctWord.toLowerCase());
            const wordViFromSet =
              pickedSet.wordBankVi?.[pair.correctWord] ??
              pickedSet.wordBankVi?.[pair.correctWord.toLowerCase()];
            const resolvedMeaning = dictHit?.meaningVi || wordViFromSet || pair.explainVi;
            const completedEn = renderCompletedMatchingLine(pair.prompt, pair.correctWord);
            const completedVi = renderCompletedMatchingLineVi(
              pair,
              pickedSet.wordBankVi,
              resolvedMeaning,
              false
            );
            pushVocab({
              id: dictHit?.id ?? pair.id,
              term: pair.correctWord,
              matchedSurface: pair.correctWord,
              pos: dictHit?.pos ?? "word",
              meaningVi: resolvedMeaning,
              contextSentenceEn: completedEn,
              contextSentenceVi: completedVi || dictHit?.exampleVi || "",
              noteEn: pair.explainEn,
              noteVi: "",
              fromUserSelection: false,
            });
          }
        }
      }

      // 3. Quét kho 188+ từ B1–B2 xuất hiện thực tế ngay trong câu văn của bài đã học
      for (const dw of dictWords) {
        if (vocabItems.filter((v) => !v.fromUserSelection).length >= 9) break;
        const rx = buildFlexibleTermRegex(dw.term, dw.pos);
        let matchedSent: { en: string; vi: string } | null = null;
        let surface = dw.term;
        for (const s of sentencePool) {
          const m = s.en.match(rx);
          if (m && m[1]) {
            matchedSent = s;
            surface = m[1];
            break;
          }
        }
        if (!matchedSent) continue;

        pushVocab({
          id: dw.id,
          term: dw.term,
          matchedSurface: surface,
          pos: dw.pos,
          meaningVi: dw.meaningVi,
          contextSentenceEn: matchedSent.en,
          contextSentenceVi: matchedSent.vi,
          noteEn: dw.tipEn,
          noteVi: ex.skill === "vocab" ? "" : dw.tipVi,
          fromUserSelection: false,
        });
      }

      // 5. Nếu bài quá ngắn chưa đủ 4 từ, bổ sung 3 từ B1–B2 mới cùng kỳ thi kèm câu ví dụ ngữ cảnh
      if (vocabItems.length < 4) {
        for (const fw of vocabPool.fresh) {
          if (vocabItems.length >= 5) break;
          pushVocab({
            id: fw.id,
            term: fw.term,
            matchedSurface: fw.term,
            pos: fw.pos,
            meaningVi: fw.meaningVi,
            contextSentenceEn: fw.exampleEn,
            contextSentenceVi: fw.exampleVi,
            noteEn: fw.tipEn,
            noteVi: fw.tipVi,
            fromUserSelection: false,
          });
        }
      }

      const needsReview =
        !latestReview || latestPractice.createdAt > latestReview.createdAt;

      const skillPriority =
        ex.skill === "reading" ? 3 : ex.skill === "listening" ? 2 : 1;

      return {
        exerciseId: ex.id,
        skill: ex.skill as "reading" | "listening" | "grammar" | "vocab",
        part: ex.part,
        level: ex.level,
        title: ex.title,
        summaryVi: ex.summaryVi,
        audioUrl:
          ex.skill === "listening"
            ? ex.audioUrl || `/api/tts/exercise/${ex.id}`
            : ex.audioUrl,
        lastAttemptAt: latestPractice.createdAt,
        lastScoreFormatted:
          latestPractice.scoreVstep != null
            ? formatExamScoreFull(latestPractice.scoreVstep, track, ex.skill as SkillType)
            : null,
        reviewedCount: rSubs.length,
        lastReviewedAt: latestReview?.createdAt ?? null,
        needsReview,
        skillPriority,
        passages,
        vocabItems,
        questions,
      };
    })
    .filter((p) => p.passages.length > 0)
    .sort((a, b) => {
      if (a.needsReview !== b.needsReview) return a.needsReview ? -1 : 1;
      if (a.lastAttemptAt.slice(0, 10) === b.lastAttemptAt.slice(0, 10)) {
        if (a.skillPriority !== b.skillPriority) return b.skillPriority - a.skillPriority;
      }
      return b.lastAttemptAt.localeCompare(a.lastAttemptAt);
    })
    .map(({ skillPriority: _sp, ...rest }) => rest);

  return c.json({
    exam: track,
    packs,
    dictionaryHints: dictWords.map((w) => ({
      id: w.id,
      term: w.term,
      pos: w.pos,
      phonetic: w.phonetic || lookupIpa(w.term),
      meaningVi: w.meaningVi,
    })),
  });
});

const contextualCompleteSchema = z.object({
  exerciseId: z.string().min(1),
  practicedTerms: z
    .array(
      z.object({
        id: z.string(),
        term: z.string().min(1),
        meaningVi: z.string().min(1),
        contextSentenceEn: z.string().min(1),
        rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      })
    )
    .default([]),
  quizCorrect: z.number().int().min(0),
  quizTotal: z.number().int().min(0),
  durationSec: z.number().int().min(0).default(0),
});

router.post("/practice/contextual-review-complete", async (c) => {
  await seedDatabaseIfEmpty();
  const col = await getCollections();
  const body = await c.req.json();
  const parsed = contextualCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Dữ liệu hoàn thành ôn bài cũ không hợp lệ" }, 400);
  }

  const d = parsed.data;
  const now = new Date();
  const nowIso = now.toISOString();
  const { track } = await getActiveExamTrack();

  // Ghi nhận đã ôn xong đề này (chuyển needsReview -> false)
  await col.submissions.insertOne({
    id: `sub-ctxrev-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: d.exerciseId,
    dayNumber: track.currentDay,
    slot: "bonus",
    status: "auto_graded",
    userAnswerJson: JSON.stringify({
      mode: "contextual_review",
      wordsPracticed: d.practicedTerms.length,
      quizCorrect: d.quizCorrect,
      quizTotal: d.quizTotal,
    }),
    audioUrl: null,
    scoreVstep: null,
    cefrLevel: null,
    gradingJson: null,
    durationSec: d.durationSec,
    createdAt: nowIso,
    gradedAt: nowIso,
  });

  // Đồng bộ toàn bộ các từ vừa học trong ngữ cảnh vào Kho thẻ FSRS dài hạn
  const ratingMap = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  } as const;

  for (const item of d.practicedTerms) {
    const cardKey = vocabCardKey(item.id, item.term);
    const id = fsrsIdForCardKey(cardKey);
    const existing = await col.reviewItems.findOne({ id });
    const baseCard: Card = existing
      ? (() => {
          const raw = safeJson<Record<string, unknown>>(existing.fsrsStateJson, {});
          return {
            ...createEmptyCard(now),
            ...raw,
            due: raw.due ? new Date(String(raw.due)) : now,
            last_review: raw.last_review ? new Date(String(raw.last_review)) : undefined,
          } as Card;
        })()
      : createEmptyCard(now);

    const outcome = scheduler.repeat(baseCard, now)[ratingMap[item.rating]];
    const nextCard = outcome.card;
    const nextReviewIso = nextCard.due.toISOString();

    if (existing) {
      await col.reviewItems.updateOne(
        { id },
        {
          $set: {
            fsrsStateJson: JSON.stringify(nextCard),
            nextReviewAt: nextReviewIso,
          },
        }
      );
    } else {
      await col.reviewItems.insertOne({
        id,
        itemType: item.term.includes(" ") ? "upgrade" : "vocab",
        skill: "vocab",
        grammarCode: null,
        frontJson: JSON.stringify({
          label: "Từ vựng ngữ cảnh",
          prompt: item.meaningVi,
          sourceExerciseId: d.exerciseId,
        }),
        backJson: JSON.stringify({
          answer: item.term,
          en: `Context: "${item.contextSentenceEn}"`,
          vi: `Ngữ cảnh trong bài đã học: "${item.contextSentenceEn}"`,
        }),
        fsrsStateJson: JSON.stringify(nextCard),
        nextReviewAt: nextReviewIso,
        createdAt: nowIso,
      });
    }
  }

  await recordStudyProgress({
    examId: track.id,
    dayNumber: track.currentDay,
    markSlot: "morning",
    forceBonusOnAlreadyDone: true,
  });

  return c.json({
    ok: true,
    savedFsrsCount: d.practicedTerms.length,
  });
});

interface LookupCacheEntry {
  word: string;
  phonetic: string;
  posVi: string;
  meaningVi: string;
  meaningsByPos: Array<{ posVi: string; terms: string[] }>;
  definitionEn: string;
  exampleEn: string;
  source: "local" | "online" | "hybrid";
  hasMeaningVi: boolean;
}

const lookupCache = new Map<string, LookupCacheEntry>();

function mapPosToVi(pos: string | null | undefined): string {
  const k = (pos ?? "").trim().toLowerCase();
  if (!k) return "";
  if (k === "noun") return "danh từ";
  if (k === "verb") return "động từ";
  if (k === "adjective" || k === "adj") return "tính từ";
  if (k === "adverb" || k === "adv") return "trạng từ";
  if (k === "preposition") return "giới từ";
  if (k === "conjunction") return "liên từ";
  if (k === "pronoun") return "đại từ";
  if (k === "interjection" || k === "exclamation") return "thán từ";
  if (k === "determiner" || k === "article") return "mạo từ / từ hạn định";
  if (k === "abbreviation") return "viết tắt";
  if (k === "auxiliary verb") return "trợ động từ";
  if (k === "phrasal verb" || k === "verb phrase") return "cụm động từ";
  if (k === "noun phrase") return "cụm danh từ";
  if (k === "noun / verb") return "danh từ / động từ";
  if (k === "verb / noun") return "động từ / danh từ";
  if (k === "noun / adjective") return "danh từ / tính từ";
  if (k === "phrase" || k.includes("collocation")) return "cụm từ";
  if (k === "word") return "từ vựng";
  return pos ?? "";
}

router.get("/practice/lookup", async (c) => {
  const raw = (c.req.query("word") ?? "").trim();
  const contextSentence = (c.req.query("context") ?? "").trim().slice(0, 300);
  const cleanWord = raw
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 80);

  if (!cleanWord) {
    return c.json({ error: "Thiếu từ cần tra" }, 400);
  }

  const key = cleanWord.toLowerCase();
  const cached = lookupCache.get(key);
  if (cached) {
    const contextPhrase = findContextPhrase(cleanWord, contextSentence);
    return c.json({
      ...cached,
      ...(contextPhrase ? { contextPhrase } : {}),
    });
  }

  await seedDatabaseIfEmpty();
  const { track } = await getActiveExamTrack(c.req.query("examId"));
  const col = await getCollections();
  const [pool, vocabExs] = await Promise.all([
    getVocabPool(track.id),
    col.exercises.find({ skill: "vocab" }).toArray(),
  ]);

  const allPool = [...pool.fresh, ...pool.learned];
  const localHit =
    allPool.find((w) => w.term.trim().toLowerCase() === key) ??
    (key.endsWith("s") && key.length > 3
      ? allPool.find((w) => w.term.trim().toLowerCase() === key.slice(0, -1))
      : undefined) ??
    (key.endsWith("ed") && key.length > 4
      ? allPool.find(
          (w) =>
            w.term.trim().toLowerCase() === key.slice(0, -2) ||
            w.term.trim().toLowerCase() === key.slice(0, -1)
        )
      : undefined) ??
    (key.endsWith("ing") && key.length > 5
      ? allPool.find(
          (w) =>
            w.term.trim().toLowerCase() === key.slice(0, -3) ||
            w.term.trim().toLowerCase() === `${key.slice(0, -3)}e`
        )
      : undefined);

  let bankMeaningVi = "";
  for (const ex of vocabExs) {
    const content = safeJson<{
      matchingSets?: Array<{ wordBankVi?: Record<string, string> }>;
    }>(ex.contentJson, {});
    for (const s of content.matchingSets ?? []) {
      const hit = Object.entries(s.wordBankVi ?? {}).find(
        ([k]) => k.trim().toLowerCase() === key
      );
      if (hit?.[1]) {
        bankMeaningVi = hit[1];
        break;
      }
    }
    if (bankMeaningVi) break;
  }

  const commonHit = lookupCommonEnVi(cleanWord);
  let phonetic = localHit?.phonetic?.trim() || lookupIpa(cleanWord) || commonHit?.ipa || "";
  let posVi = mapPosToVi(localHit?.pos) || commonHit?.posVi || "";
  let meaningVi = localHit?.meaningVi || bankMeaningVi || commonHit?.meaningVi || "";
  let definitionEn = "";
  const exampleEn = localHit?.exampleEn || "";
  let meaningsByPos: Array<{ posVi: string; terms: string[] }> = [];
  let usedOnline = false;

  const isSingleWord = !cleanWord.includes(" ");
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    Accept: "application/json,text/plain,*/*",
  };

  // Tra song song Google Translate (có fallback clients5 & MyMemory) + Free Dictionary (IPA & định nghĩa ngắn)
  const translatePromise = fetch(
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=${encodeURIComponent(
      cleanWord
    )}`,
    { headers, signal: AbortSignal.timeout(5000) }
  )
    .then(async (r) => {
      if (!r.ok) {
        console.warn(`[lookup] translate.googleapis.com HTTP ${r.status} for "${cleanWord}"`);
        return null;
      }
      return r.json();
    })
    .catch((err) => {
      console.warn(`[lookup] translate.googleapis.com failed for "${cleanWord}":`, err?.message || err);
      return null;
    });

  const dictPromise =
    isSingleWord && (!phonetic || !definitionEn)
      ? fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`,
          { headers, signal: AbortSignal.timeout(5000) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null);

  const [trData, dictData] = await Promise.all([translatePromise, dictPromise]);

  if (Array.isArray(trData)) {
    usedOnline = true;
    const mainParts = Array.isArray(trData[0])
      ? (trData[0] as Array<[string?]>).map((seg) => seg?.[0] ?? "").join("").trim()
      : "";
    if (!meaningVi && mainParts) {
      meaningVi = mainParts;
    }

    if (Array.isArray(trData[1])) {
      meaningsByPos = (trData[1] as Array<[string, string[]]>)
        .map((group) => {
          const pVi = mapPosToVi(group?.[0]);
          const terms = Array.isArray(group?.[1])
            ? group[1].filter((t): t is string => typeof t === "string" && t.trim().length > 0).slice(0, 5)
            : [];
          return { posVi: pVi || "nghĩa khác", terms };
        })
        .filter((g) => g.terms.length > 0)
        .slice(0, 4);

      if (!posVi && meaningsByPos[0]?.posVi) {
        posVi = meaningsByPos[0].posVi;
      }
    }
  }

  // Fallback #1: clients5.google.com nếu translate.googleapis.com chưa trả nghĩa
  if (!meaningVi) {
    try {
      const c5Res = await fetch(
        `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=vi&q=${encodeURIComponent(
          cleanWord
        )}`,
        { headers, signal: AbortSignal.timeout(4500) }
      );
      if (c5Res.ok) {
        const c5Data = (await c5Res.json()) as unknown;
        const first = Array.isArray(c5Data) ? c5Data[0] : null;
        const text = typeof first === "string" ? first : Array.isArray(first) ? String(first[0] ?? "") : "";
        if (text.trim() && text.trim().toLowerCase() !== key) {
          meaningVi = text.trim();
          usedOnline = true;
        }
      }
    } catch {
      /* tiếp tục fallback */
    }
  }

  // Fallback #2: MyMemory Translate (host hoàn toàn khác Google, phòng mạng chặn Google Translate)
  if (!meaningVi) {
    try {
      const mmRes = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=en|vi`,
        { headers, signal: AbortSignal.timeout(5000) }
      );
      if (mmRes.ok) {
        const mmData = (await mmRes.json()) as {
          responseData?: { translatedText?: string };
        };
        const tr = (mmData?.responseData?.translatedText ?? "").trim();
        if (tr && tr.toLowerCase() !== key) {
          meaningVi = tr;
          usedOnline = true;
        }
      }
    } catch {
      /* giữ fallback offline */
    }
  }

  if (Array.isArray(dictData) && dictData[0]) {
    usedOnline = true;
    const entry = dictData[0] as {
      phonetic?: string;
      phonetics?: Array<{ text?: string; audio?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string }>;
      }>;
    };
    if (!phonetic) {
      const ukPhon = entry.phonetics?.find(
        (p) => p.text && p.audio && p.audio.toLowerCase().includes("-uk")
      )?.text;
      const anyPhon = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || "";
      phonetic = (ukPhon || anyPhon).trim();
    }
    if (!posVi && entry.meanings?.[0]?.partOfSpeech) {
      posVi = mapPosToVi(entry.meanings[0].partOfSpeech);
    }
    if (!definitionEn && entry.meanings?.[0]?.definitions?.[0]?.definition) {
      definitionEn = entry.meanings[0].definitions[0].definition.trim();
    }
  }

  const hasLocal = Boolean(localHit || bankMeaningVi || commonHit);
  const hasMeaningVi = Boolean(meaningVi);
  const result: LookupCacheEntry = {
    word: cleanWord,
    phonetic,
    posVi: posVi || (isSingleWord ? "từ vựng" : "cụm từ"),
    meaningVi: meaningVi || "Chưa tra được nghĩa tiếng Việt (kiểm tra kết nối mạng)",
    meaningsByPos,
    definitionEn,
    exampleEn,
    source: hasLocal && usedOnline ? "hybrid" : hasLocal ? "local" : "online",
    hasMeaningVi,
  };

  const extraPoolPhrases = allPool
    .filter((w) => w.term.includes(" ") || w.term.includes("-"))
    .map((w) => ({
      phrase: w.term,
      meaningVi: w.meaningVi,
      ipa: w.phonetic || lookupIpa(w.term) || undefined,
    }));
  const contextPhrase = findContextPhrase(cleanWord, contextSentence, extraPoolPhrases);

  if (hasMeaningVi) {
    if (lookupCache.size >= 1000) {
      const firstKey = lookupCache.keys().next().value;
      if (firstKey) lookupCache.delete(firstKey);
    }
    lookupCache.set(key, result);
  }

  return c.json({
    ...result,
    ...(contextPhrase ? { contextPhrase } : {}),
  });
});

export default router;
