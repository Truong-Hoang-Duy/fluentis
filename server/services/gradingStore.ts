import crypto from "node:crypto";
import { createEmptyCard } from "ts-fsrs";
import { getCollections } from "../db/client";
import { getActiveExamTrack } from "../db/examHelpers";
import { formatExamScoreFull, getExamCefrBadge } from "../../src/lib/examUtils";
import type { GrammarCode } from "../../src/types/vstep";

export interface GradeGrammarErrorInput {
  code: GrammarCode;
  wrong: string;
  right: string;
  noteEn: string;
  noteVi: string;
}

export interface GradeUpgradeInput {
  a2: string;
  b2: string;
  noteEn: string;
  noteVi: string;
}

export interface ApplyGradingInput {
  submissionId: string;
  score: number;
  cefrLevel?: string;
  summaryEn: string;
  summaryVi: string;
  detailEn?: string;
  detailVi?: string;
  criteria?: Record<string, number>;
  grammarErrors?: GradeGrammarErrorInput[];
  upgrades?: GradeUpgradeInput[];
  modelAnswerB2?: string;
  updateSkillEstimates?: {
    estListening?: number;
    estReading?: number;
    estWriting?: number;
    estSpeaking?: number;
    estCore?: number;
  };
  graderLabel?: string;
  transcriptOverride?: string;
}

export async function applyGradingResult(data: ApplyGradingInput) {
  const col = await getCollections();
  const sub = await col.submissions.findOne({ id: data.submissionId });

  if (!sub) {
    throw new Error("Không tìm thấy bài nộp cần chấm");
  }

  const { track } = await getActiveExamTrack(sub.examId);
  const clampedScore = Math.max(0, Math.min(track.scaleMax, Math.round(data.score * 10) / 10));
  const computedCefr =
    data.cefrLevel ?? getExamCefrBadge(clampedScore, track.examFamily) ?? undefined;

  const now = new Date().toISOString();
  const gradingPayload = {
    summaryEn: data.summaryEn,
    summaryVi: data.summaryVi,
    detailEn: data.detailEn ?? data.summaryEn,
    detailVi: data.detailVi ?? data.summaryVi,
    cefrLevel: computedCefr,
    criteria: data.criteria,
    grammarCodes: data.grammarErrors?.map((g) => g.code) ?? [],
    inlineDiffs: data.grammarErrors ?? [],
    upgrades: data.upgrades ?? [],
    modelAnswerB2: data.modelAnswerB2,
  };

  let nextUserAnswerJson = sub.userAnswerJson;
  if (data.transcriptOverride) {
    try {
      const parsed = JSON.parse(sub.userAnswerJson) as Record<string, unknown>;
      parsed.transcript = data.transcriptOverride;
      parsed.transcriptSource = "graded-transcript";
      nextUserAnswerJson = JSON.stringify(parsed);
    } catch {
      /* giữ nguyên */
    }
  }

  await col.submissions.updateOne(
    { id: data.submissionId },
    {
      $set: {
        status: "graded",
        userAnswerJson: nextUserAnswerJson,
        scoreVstep: clampedScore,
        cefrLevel: computedCefr ?? null,
        gradingJson: JSON.stringify(gradingPayload),
        gradedAt: now,
      },
    }
  );

  const emptyCard = createEmptyCard(new Date());

  if (data.grammarErrors && data.grammarErrors.length > 0) {
    for (const err of data.grammarErrors) {
      await col.grammarErrorLogs.insertOne({
        id: `err-${crypto.randomBytes(4).toString("hex")}`,
        code: err.code,
        submissionId: data.submissionId,
        wrongSentence: err.wrong,
        fixedSentence: err.right,
        noteEn: err.noteEn,
        noteVi: err.noteVi,
        resolved: 0,
        createdAt: now,
      });

      await col.reviewItems.insertOne({
        id: `rev-${crypto.randomBytes(4).toString("hex")}`,
        itemType: "grammar",
        skill: "grammar",
        grammarCode: err.code,
        frontJson: JSON.stringify({ label: `Sửa lỗi ${err.code}`, prompt: err.wrong }),
        backJson: JSON.stringify({ answer: err.right, en: err.noteEn, vi: err.noteVi }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      });
    }
  }

  if (data.upgrades && data.upgrades.length > 0) {
    for (const up of data.upgrades) {
      await col.reviewItems.insertOne({
        id: `rev-${crypto.randomBytes(4).toString("hex")}`,
        itemType: "upgrade",
        skill: "writing",
        grammarCode: null,
        frontJson: JSON.stringify({ label: "Nâng cấp A2 → B2", prompt: up.a2 }),
        backJson: JSON.stringify({ answer: up.b2, en: up.noteEn, vi: up.noteVi }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      });
    }
  }

  if (data.updateSkillEstimates && Object.keys(data.updateSkillEstimates).length > 0) {
    await col.examTracks.updateOne(
      { id: track.id },
      {
        $set: {
          ...data.updateSkillEstimates,
          updatedAt: now,
        },
      }
    );
  }

  const formattedScore = formatExamScoreFull(clampedScore, track);
  const grader = data.graderLabel || "Trợ lý chấm bài";

  await col.coachNotes.insertOne({
    id: `note-${crypto.randomBytes(4).toString("hex")}`,
    examId: track.id,
    exerciseId: sub.exerciseId,
    submissionId: data.submissionId,
    titleVi: `${grader} đã chấm (${track.name}) · ${formattedScore}`,
    summaryEn: data.summaryEn,
    summaryVi: data.summaryVi,
    detailEn: data.detailEn ?? data.summaryEn,
    detailVi: data.detailVi ?? data.summaryVi,
    badge: formattedScore,
    createdAt: now,
  });

  return {
    ok: true,
    examId: track.id,
    submissionId: data.submissionId,
    score: clampedScore,
    cefrLevel: computedCefr ?? null,
    scoreFormatted: formattedScore,
    grading: gradingPayload,
    addedReviewCount: (data.grammarErrors?.length ?? 0) + (data.upgrades?.length ?? 0),
  };
}
