import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const learnerProfile = sqliteTable("learner_profile", {
  id: integer("id").primaryKey(),
  activeExamId: text("active_exam_id").notNull().default("aptis"),
  examTargetDate: text("exam_target_date").notNull().default("2027-06-15"),
  examCenter: text("exam_center").notNull().default("Đại học Văn Lang (VLU)"),
  targetScore: real("target_score").notNull().default(6.0),
  sprintStartDate: text("sprint_start_date").notNull(),
  currentDay: integer("current_day").notNull().default(1),
  diagnosticDone: integer("diagnostic_done").notNull().default(0),
  estListening: real("est_listening").notNull().default(3.0),
  estReading: real("est_reading").notNull().default(3.5),
  estWriting: real("est_writing").notNull().default(3.0),
  estSpeaking: real("est_speaking").notNull().default(2.5),
  dailyFloorMinutes: integer("daily_floor_minutes").notNull().default(40),
  explainDefaultLang: text("explain_default_lang").notNull().default("en"),
  updatedAt: text("updated_at").notNull(),
});

export const examTracks = sqliteTable("exam_tracks", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  subtitle: text("subtitle").notNull(),
  examFamily: text("exam_family").notNull().default("custom"),
  status: text("status").notNull().default("ready"),
  targetLabel: text("target_label").notNull(),
  targetScore: real("target_score").notNull(),
  scaleMax: real("scale_max").notNull().default(10.0),
  scoreUnit: text("score_unit").notNull().default("/10"),
  sprintStartDate: text("sprint_start_date").notNull(),
  examTargetDate: text("exam_target_date").notNull(),
  examCenter: text("exam_center").notNull(),
  totalDays: integer("total_days").notNull().default(90),
  currentDay: integer("current_day").notNull().default(1),
  diagnosticDone: integer("diagnostic_done").notNull().default(0),
  estListening: real("est_listening").notNull().default(0),
  estReading: real("est_reading").notNull().default(0),
  estWriting: real("est_writing").notNull().default(0),
  estSpeaking: real("est_speaking").notNull().default(0),
  estCore: real("est_core").notNull().default(0),
  strategyTipVi: text("strategy_tip_vi").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(1),
  // Ngày lịch (YYYY-MM-DD) gần nhất đã tự đồng bộ currentDay theo lịch học.
  // Chuyển ngày bằng tay (‹ ›) chỉ giữ tới hết ngày đó; sang ngày mới sẽ tự đồng bộ lại.
  daySyncedOn: text("day_synced_on"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const examDailyPlans = sqliteTable("exam_daily_plans", {
  id: text("id").primaryKey(),
  examId: text("exam_id").notNull(),
  dayNumber: integer("day_number").notNull(),
  phase: integer("phase").notNull(),
  topicEn: text("topic_en").notNull(),
  topicVi: text("topic_vi").notNull(),
  morningStatus: text("morning_status").notNull().default("pending"),
  afternoonStatus: text("afternoon_status").notNull().default("pending"),
  eveningStatus: text("evening_status").notNull().default("pending"),
  liteMode: integer("lite_mode").notNull().default(0),
  minutesSpent: integer("minutes_spent").notNull().default(0),
  bonusDrills: integer("bonus_drills").notNull().default(0),
  completedAt: text("completed_at"),
});

// Giữ bảng daily_plans cũ để tương thích ngược & migrate tự động sang exam_daily_plans
export const dailyPlans = sqliteTable("daily_plans", {
  dayNumber: integer("day_number").primaryKey(),
  phase: integer("phase").notNull(),
  topicEn: text("topic_en").notNull(),
  topicVi: text("topic_vi").notNull(),
  morningStatus: text("morning_status").notNull().default("pending"),
  afternoonStatus: text("afternoon_status").notNull().default("pending"),
  eveningStatus: text("evening_status").notNull().default("pending"),
  liteMode: integer("lite_mode").notNull().default(0),
  minutesSpent: integer("minutes_spent").notNull().default(0),
  bonusDrills: integer("bonus_drills").notNull().default(0),
  completedAt: text("completed_at"),
});

export const exercises = sqliteTable("exercises", {
  id: text("id").primaryKey(),
  examId: text("exam_id").notNull().default("vstep"),
  dayNumber: integer("day_number"),
  slot: text("slot").notNull(),
  skill: text("skill").notNull(),
  part: text("part").notNull(),
  level: text("level").notNull().default("B1"),
  accent: text("accent"),
  title: text("title").notNull(),
  summaryVi: text("summary_vi").notNull(),
  estimatedMinutes: integer("estimated_minutes").notNull().default(10),
  contentJson: text("content_json").notNull(),
  audioUrl: text("audio_url"),
  source: text("source").notNull().default("seed"),
  createdAt: text("created_at").notNull(),
});

export const submissions = sqliteTable("submissions", {
  id: text("id").primaryKey(),
  examId: text("exam_id").notNull().default("vstep"),
  exerciseId: text("exercise_id").notNull(),
  dayNumber: integer("day_number"),
  slot: text("slot").notNull().default("free"),
  status: text("status").notNull().default("pending_grading"),
  userAnswerJson: text("user_answer_json").notNull(),
  audioUrl: text("audio_url"),
  scoreVstep: real("score_vstep"),
  cefrLevel: text("cefr_level"),
  gradingJson: text("grading_json"),
  durationSec: integer("duration_sec").notNull().default(0),
  createdAt: text("created_at").notNull(),
  gradedAt: text("graded_at"),
});

export const grammarErrorLogs = sqliteTable("grammar_error_logs", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  submissionId: text("submission_id"),
  wrongSentence: text("wrong_sentence").notNull(),
  fixedSentence: text("fixed_sentence").notNull(),
  noteEn: text("note_en").notNull(),
  noteVi: text("note_vi").notNull(),
  resolved: integer("resolved").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const reviewItems = sqliteTable("review_items", {
  id: text("id").primaryKey(),
  itemType: text("item_type").notNull(),
  skill: text("skill").notNull(),
  grammarCode: text("grammar_code"),
  frontJson: text("front_json").notNull(),
  backJson: text("back_json").notNull(),
  fsrsStateJson: text("fsrs_state_json").notNull(),
  nextReviewAt: text("next_review_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const coachNotes = sqliteTable("coach_notes", {
  id: text("id").primaryKey(),
  examId: text("exam_id").notNull().default("vstep"),
  exerciseId: text("exercise_id"),
  submissionId: text("submission_id"),
  titleVi: text("title_vi").notNull(),
  summaryEn: text("summary_en").notNull(),
  summaryVi: text("summary_vi").notNull(),
  detailEn: text("detail_en").notNull(),
  detailVi: text("detail_vi").notNull(),
  badge: text("badge").notNull().default("Antigravity"),
  createdAt: text("created_at").notNull(),
});
