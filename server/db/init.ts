import { libsqlClient } from "./client";

let initialized = false;

async function ensureColumn(table: string, column: string, definitionSql: string) {
  const info = await libsqlClient.execute(`PRAGMA table_info(${table})`);
  const hasCol = info.rows.some((r) => String(r.name) === column);
  if (!hasCol) {
    await libsqlClient.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definitionSql}`);
  }
}

export async function ensureDbSchema() {
  if (initialized) return;

  const statements = [
    `CREATE TABLE IF NOT EXISTS learner_profile (
      id INTEGER PRIMARY KEY,
      active_exam_id TEXT NOT NULL DEFAULT 'aptis',
      exam_target_date TEXT NOT NULL DEFAULT '2027-06-15',
      exam_center TEXT NOT NULL DEFAULT 'Đại học Văn Lang (VLU)',
      target_score REAL NOT NULL DEFAULT 6.0,
      sprint_start_date TEXT NOT NULL,
      current_day INTEGER NOT NULL DEFAULT 1,
      diagnostic_done INTEGER NOT NULL DEFAULT 0,
      est_listening REAL NOT NULL DEFAULT 3.0,
      est_reading REAL NOT NULL DEFAULT 3.5,
      est_writing REAL NOT NULL DEFAULT 3.0,
      est_speaking REAL NOT NULL DEFAULT 2.5,
      daily_floor_minutes INTEGER NOT NULL DEFAULT 40,
      explain_default_lang TEXT NOT NULL DEFAULT 'en',
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS exam_tracks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      exam_family TEXT NOT NULL DEFAULT 'custom',
      status TEXT NOT NULL DEFAULT 'ready',
      target_label TEXT NOT NULL,
      target_score REAL NOT NULL,
      scale_max REAL NOT NULL DEFAULT 10.0,
      score_unit TEXT NOT NULL DEFAULT '/10',
      sprint_start_date TEXT NOT NULL,
      exam_target_date TEXT NOT NULL,
      exam_center TEXT NOT NULL,
      total_days INTEGER NOT NULL DEFAULT 90,
      current_day INTEGER NOT NULL DEFAULT 1,
      diagnostic_done INTEGER NOT NULL DEFAULT 0,
      est_listening REAL NOT NULL DEFAULT 0,
      est_reading REAL NOT NULL DEFAULT 0,
      est_writing REAL NOT NULL DEFAULT 0,
      est_speaking REAL NOT NULL DEFAULT 0,
      est_core REAL NOT NULL DEFAULT 0,
      strategy_tip_vi TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS exam_daily_plans (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      day_number INTEGER NOT NULL,
      phase INTEGER NOT NULL,
      topic_en TEXT NOT NULL,
      topic_vi TEXT NOT NULL,
      morning_status TEXT NOT NULL DEFAULT 'pending',
      afternoon_status TEXT NOT NULL DEFAULT 'pending',
      evening_status TEXT NOT NULL DEFAULT 'pending',
      lite_mode INTEGER NOT NULL DEFAULT 0,
      minutes_spent INTEGER NOT NULL DEFAULT 0,
      bonus_drills INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_exam_daily_plans_exam ON exam_daily_plans(exam_id, day_number)`,
    `CREATE TABLE IF NOT EXISTS daily_plans (
      day_number INTEGER PRIMARY KEY,
      phase INTEGER NOT NULL,
      topic_en TEXT NOT NULL,
      topic_vi TEXT NOT NULL,
      morning_status TEXT NOT NULL DEFAULT 'pending',
      afternoon_status TEXT NOT NULL DEFAULT 'pending',
      evening_status TEXT NOT NULL DEFAULT 'pending',
      lite_mode INTEGER NOT NULL DEFAULT 0,
      minutes_spent INTEGER NOT NULL DEFAULT 0,
      bonus_drills INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS exercises (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL DEFAULT 'vstep',
      day_number INTEGER,
      slot TEXT NOT NULL,
      skill TEXT NOT NULL,
      part TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'B1',
      accent TEXT,
      title TEXT NOT NULL,
      summary_vi TEXT NOT NULL,
      estimated_minutes INTEGER NOT NULL DEFAULT 10,
      content_json TEXT NOT NULL,
      audio_url TEXT,
      source TEXT NOT NULL DEFAULT 'seed',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL DEFAULT 'vstep',
      exercise_id TEXT NOT NULL,
      day_number INTEGER,
      slot TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'pending_grading',
      user_answer_json TEXT NOT NULL,
      audio_url TEXT,
      score_vstep REAL,
      cefr_level TEXT,
      grading_json TEXT,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      graded_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS grammar_error_logs (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      submission_id TEXT,
      wrong_sentence TEXT NOT NULL,
      fixed_sentence TEXT NOT NULL,
      note_en TEXT NOT NULL,
      note_vi TEXT NOT NULL,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS review_items (
      id TEXT PRIMARY KEY,
      item_type TEXT NOT NULL,
      skill TEXT NOT NULL,
      grammar_code TEXT,
      front_json TEXT NOT NULL,
      back_json TEXT NOT NULL,
      fsrs_state_json TEXT NOT NULL,
      next_review_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS coach_notes (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL DEFAULT 'vstep',
      exercise_id TEXT,
      submission_id TEXT,
      title_vi TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      summary_vi TEXT NOT NULL,
      detail_en TEXT NOT NULL,
      detail_vi TEXT NOT NULL,
      badge TEXT NOT NULL DEFAULT 'Antigravity',
      created_at TEXT NOT NULL
    )`,
  ];

  for (const sql of statements) {
    await libsqlClient.execute(sql);
  }

  // Nâng cấp không mất dữ liệu cho database cũ đã tồn tại
  const existedTracksRes = await libsqlClient.execute("SELECT count(*) as c FROM exam_tracks");
  const hadExamTracksBefore = Number(existedTracksRes.rows[0]?.c ?? 0) > 0;

  await ensureColumn("learner_profile", "active_exam_id", "TEXT NOT NULL DEFAULT 'aptis'");
  await ensureColumn("exercises", "exam_id", "TEXT NOT NULL DEFAULT 'vstep'");
  await ensureColumn("submissions", "exam_id", "TEXT NOT NULL DEFAULT 'vstep'");
  await ensureColumn("submissions", "cefr_level", "TEXT");
  await ensureColumn("coach_notes", "exam_id", "TEXT NOT NULL DEFAULT 'vstep'");
  await ensureColumn("exam_tracks", "day_synced_on", "TEXT");

  // Nhãn mục tiêu cũ "CEFR B2 (≥ 34/50)" chỉ là ngưỡng của Listening → đổi sang nhãn đủ 4 kỹ năng
  await libsqlClient.execute(
    `UPDATE exam_tracks SET target_label = 'CEFR B2 tổng (L≥34 · R≥38 · W≥40 · S≥41)'
     WHERE id = 'aptis' AND target_label = 'CEFR B2 (≥ 34/50)'`
  );

  // Nếu vừa nâng cấp từ bản VSTEP đơn lẻ lên Multi-Exam lần đầu, kích hoạt Aptis ESOL B2 làm kỳ thi chính
  if (!hadExamTracksBefore) {
    await libsqlClient.execute("UPDATE learner_profile SET active_exam_id = 'aptis' WHERE id = 1");
  }

  // Chuyển toàn bộ 90 ngày VSTEP cũ (nếu có) từ daily_plans sang exam_daily_plans
  await libsqlClient.execute(`
    INSERT OR IGNORE INTO exam_daily_plans (
      id, exam_id, day_number, phase, topic_en, topic_vi,
      morning_status, afternoon_status, evening_status,
      lite_mode, minutes_spent, bonus_drills, completed_at
    )
    SELECT
      'vstep:' || day_number, 'vstep', day_number, phase, topic_en, topic_vi,
      morning_status, afternoon_status, evening_status,
      lite_mode, minutes_spent, bonus_drills, completed_at
    FROM daily_plans
  `);

  initialized = true;
}
