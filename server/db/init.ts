import { getCollections } from "./client";

let initialized = false;

export async function ensureDbSchema() {
  if (initialized) return;

  const col = await getCollections();

  await Promise.all([
    col.learnerProfile.createIndex({ id: 1 }, { unique: true }),
    col.examTracks.createIndex({ id: 1 }, { unique: true }),
    col.examTracks.createIndex({ sortOrder: 1 }),
    col.examDailyPlans.createIndex({ id: 1 }, { unique: true }),
    col.examDailyPlans.createIndex({ examId: 1, dayNumber: 1 }, { unique: true }),
    col.exercises.createIndex({ id: 1 }, { unique: true }),
    col.exercises.createIndex({ examId: 1, skill: 1 }),
    col.exercises.createIndex({ examId: 1, dayNumber: 1 }),
    col.submissions.createIndex({ id: 1 }, { unique: true }),
    col.submissions.createIndex({ examId: 1, status: 1, createdAt: -1 }),
    col.submissions.createIndex({ exerciseId: 1, createdAt: -1 }),
    col.grammarErrorLogs.createIndex({ id: 1 }, { unique: true }),
    col.grammarErrorLogs.createIndex({ code: 1, resolved: 1 }),
    col.reviewItems.createIndex({ id: 1 }, { unique: true }),
    col.reviewItems.createIndex({ nextReviewAt: 1 }),
    col.coachNotes.createIndex({ id: 1 }, { unique: true }),
    col.coachNotes.createIndex({ examId: 1, createdAt: -1 }),
    col.appSettings.createIndex({ key: 1 }, { unique: true }),
  ]);

  // Chuẩn hóa nhãn mục tiêu Aptis nếu đang dùng nhãn cũ
  await col.examTracks.updateOne(
    { id: "aptis", targetLabel: "CEFR B2 (≥ 34/50)" },
    { $set: { targetLabel: "CEFR B2 tổng (L≥34 · R≥38 · W≥40 · S≥41)" } }
  );

  initialized = true;
}
