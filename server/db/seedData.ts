import { createEmptyCard } from "ts-fsrs";
import fs from "node:fs";
import path from "node:path";
import { getCollections } from "./client";
import { ensureDbSchema } from "./init";
import type { ExerciseDoc } from "./schema";
import { buildMultiExamStarterExercises } from "./aptisSeedData";
import { buildAptisContentPacks } from "./aptisContentPacks";
import { ensureDailyPlansForTrack } from "./examHelpers";

let seededInProcess = false;
let seedInFlight: Promise<{ seeded: boolean }> | null = null;

export function seedDatabaseIfEmpty(force = false): Promise<{ seeded: boolean }> {
  if (seededInProcess && !force) {
    return Promise.resolve({ seeded: false });
  }
  if (!force && seedInFlight) {
    return seedInFlight;
  }
  const run = runSeedDatabase(force).finally(() => {
    if (seedInFlight === run) seedInFlight = null;
  });
  if (!force) seedInFlight = run;
  return run;
}

async function runSeedDatabase(force = false) {

  await ensureDbSchema();
  const col = await getCollections();

  const existingCount = await col.learnerProfile.countDocuments();
  const alreadyHasProfile = existingCount > 0;

  const now = new Date().toISOString();
  const todayStr = now.slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);
  const targetMayYear =
    tomorrow.getMonth() >= 4 ? tomorrow.getFullYear() + 1 : tomorrow.getFullYear();
  const aptisTargetMayStr = `${targetMayYear}-05-15`;
  const aptisTotalDays = Math.max(
    60,
    Math.min(
      180,
      Math.round(
        (new Date(`${aptisTargetMayStr}T00:00:00`).getTime() -
          new Date(`${tomorrowStr}T00:00:00`).getTime()) /
          86400000
      )
    )
  );

  if (!alreadyHasProfile) {
    await col.learnerProfile.updateOne(
      { id: 1 },
      {
        $setOnInsert: {
          id: 1,
          activeExamId: "aptis",
          examTargetDate: aptisTargetMayStr,
          examCenter: "Hội đồng Anh (British Council)",
          targetScore: 38.0,
          sprintStartDate: todayStr,
          currentDay: 1,
          diagnosticDone: 1,
          estListening: 22.0,
          estReading: 24.0,
          estWriting: 20.0,
          estSpeaking: 18.0,
          dailyFloorMinutes: 30,
          explainDefaultLang: "vi",
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }

  const profRow = await col.learnerProfile.findOne({ id: 1 });
  const currentActiveId = profRow?.activeExamId || "aptis";

  const defaultExamTracks = [
    {
      id: "aptis",
      name: "Aptis ESOL",
      subtitle: "British Council · General (A1–C)",
      examFamily: "aptis",
      status: currentActiveId === "aptis" ? "active" : "paused",
      targetLabel: "CEFR B2 tổng (L≥34 · R≥38 · W≥40 · S≥41)",
      targetScore: 38.0,
      scaleMax: 50.0,
      scoreUnit: "/50",
      sprintStartDate: todayStr,
      examTargetDate: aptisTargetMayStr,
      examCenter: "Hội đồng Anh (British Council)",
      totalDays: aptisTotalDays,
      currentDay: 1,
      diagnosticDone: 1,
      estListening: 22.0,
      estReading: 24.0,
      estWriting: 20.0,
      estSpeaking: 18.0,
      estCore: 22.0,
      strategyTipVi:
        "Chiến thuật Aptis B2: Ăn chắc Core Grammar/Vocab + Writing Part 4 (cặp Email 50 từ & 120–150 từ) + Speaking Part 2–3 (khung tả & so sánh tranh 45s).",
      sortOrder: 1,
      daySyncedOn: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "vstep",
      name: "VSTEP B2",
      subtitle: "Đại học Văn Lang (VLU)",
      examFamily: "vstep",
      status: currentActiveId === "vstep" ? "active" : "paused",
      targetLabel: "B2 (6.0 / 10)",
      targetScore: profRow?.targetScore ?? 6.0,
      scaleMax: 10.0,
      scoreUnit: "/10",
      sprintStartDate: profRow?.sprintStartDate ?? todayStr,
      examTargetDate: profRow?.examTargetDate ?? "2027-06-15",
      examCenter: profRow?.examCenter ?? "Đại học Văn Lang (VLU)",
      totalDays: 90,
      currentDay: profRow?.currentDay ?? 1,
      diagnosticDone: profRow?.diagnosticDone ?? 0,
      estListening: profRow?.estListening ?? 3.0,
      estReading: profRow?.estReading ?? 3.5,
      estWriting: profRow?.estWriting ?? 3.0,
      estSpeaking: profRow?.estSpeaking ?? 2.5,
      estCore: 0,
      strategyTipVi:
        "Chiến thuật VLU: Kéo Viết + Nói ≥ 6.5 (nhờ khung B2 cố định) để gánh Nghe/Đọc.",
      sortOrder: 2,
      daySyncedOn: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "ielts",
      name: "IELTS Academic",
      subtitle: "IDP / British Council",
      examFamily: "ielts",
      status: currentActiveId === "ielts" ? "active" : "ready",
      targetLabel: "Band 6.5",
      targetScore: 6.5,
      scaleMax: 9.0,
      scoreUnit: "Band",
      sprintStartDate: "2027-07-01",
      examTargetDate: "2027-10-01",
      examCenter: "IDP / British Council",
      totalDays: 90,
      currentDay: 1,
      diagnosticDone: 0,
      estListening: 4.5,
      estReading: 5.0,
      estWriting: 4.5,
      estSpeaking: 4.5,
      estCore: 0,
      strategyTipVi:
        "Chiến thuật IELTS 6.5: Nâng Reading + Listening ≥ 7.0 từ kho FSRS chung, giữ Writing Task 2 & Speaking không dưới 6.0.",
      sortOrder: 3,
      daySyncedOn: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const track of defaultExamTracks) {
    await col.examTracks.updateOne(
      { id: track.id },
      { $setOnInsert: track },
      { upsert: true }
    );
    await ensureDailyPlansForTrack(track.id, track.totalDays, track.examFamily);
  }

  // Luôn đảm bảo các đề mẫu chuẩn Phase 1 & Phase 2 được cập nhật đầy đủ cấu trúc mới
  const starterExercises = [
    {
      id: "diag-day0-vlu",
      dayNumber: 0,
      slot: "diagnostic",
      skill: "reading",
      part: "Chẩn đoán 4 bước",
      level: "A2",
      accent: null,
      title: "Kiểm tra đầu vào VLU (15 phút)",
      summaryVi: "Đo điểm nền A2 và phát hiện Top 3 lỗi ngữ pháp cần vá trước",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        steps: [
          {
            key: "reading",
            titleVi: "Bước 1 · Đọc hiểu ngắn (2 câu)",
            passage:
              "Many university students in Ho Chi Minh City now take evening online courses while working part-time. Although remote study saves commuting time and lowers travel costs, learners still need strong self-discipline to stay focused without a teacher in the room.",
            questions: [
              {
                id: "dr1",
                prompt: "What is one main advantage of online courses mentioned in the passage?",
                options: [
                  "Students receive free textbooks from teachers.",
                  "It helps learners save travel time and costs.",
                  "Part-time jobs are easier to find online.",
                  "Teachers check attendance every evening.",
                ],
                correctIndex: 1,
                evidence: "remote study saves commuting time and lowers travel costs",
                explainEn: "The passage paraphrases 'travel time' as 'commuting time' and notes lower travel costs.",
                explainVi: "Đoạn văn dùng cụm 'saves commuting time and lowers travel costs' (tiết kiệm thời gian và chi phí đi lại).",
              },
              {
                id: "dr2",
                prompt: "What challenge do online learners still face?",
                options: [
                  "Finding a quiet classroom on campus.",
                  "Paying higher tuition fees than traditional classes.",
                  "Keeping focused on their own without in-person supervision.",
                  "Working full-time during final exams.",
                ],
                correctIndex: 2,
                evidence: "learners still need strong self-discipline to stay focused without a teacher in the room",
                explainEn: "'Strong self-discipline to stay focused' matches keeping focused on their own.",
                explainVi: "Cụm 'need strong self-discipline to stay focused without a teacher' tương ứng với việc tự giữ tập trung.",
              },
            ],
          },
          {
            key: "grammar",
            titleVi: "Bước 2 · Chẩn đoán ngữ pháp (3 câu hay sai ở A2)",
            items: [
              {
                id: "dg1",
                code: "G03",
                prompt: "Chọn câu viết đúng ngữ pháp:",
                options: [
                  "I am agree that online learning is useful.",
                  "I strongly agree that online learning is useful.",
                  "I agreeing that online learning useful.",
                ],
                correctIndex: 1,
                explainEn: "'Agree' is an action verb; never put 'am/is/are' directly before it.",
                explainVi: "'Agree' là động từ thường nên không đi kèm 'am' phía trước (lỗi G03).",
              },
              {
                id: "dg2",
                code: "G07",
                prompt: "Chọn câu nối mệnh đề đúng chuẩn tiếng Anh:",
                options: [
                  "Although traffic jams are tiring, but people still buy motorbikes.",
                  "Because traffic jams are tiring, so I leave home early.",
                  "Although traffic jams are tiring, many people still prefer private motorbikes.",
                ],
                correctIndex: 2,
                explainEn: "Use only ONE connector ('Although' OR 'but'), never both in one sentence.",
                explainVi: "Chỉ dùng 1 từ nối 'Although' hoặc 'but', không ghép cả hai (lỗi G07).",
              },
              {
                id: "dg3",
                code: "G02",
                prompt: "Điền động từ đúng vào câu: 'Regular exercise ___ reduce daily stress.'",
                options: ["help", "helps", "helping"],
                correctIndex: 1,
                explainEn: "'Regular exercise' is a singular uncountable subject, so add -s ('helps').",
                explainVi: "'Regular exercise' là chủ ngữ số ít nên động từ hiện tại đơn phải thêm -s (lỗi G02).",
              },
            ],
          },
          {
            key: "writing",
            titleVi: "Bước 3 · Viết ngắn (60–90 từ · gửi Antigravity chấm)",
            promptEn:
              "Your friend Alex asks how you usually spend your weekends and whether you want to change your routine. Write a short reply (60–90 words).",
            promptVi:
              "Người bạn tên Alex hỏi bạn thường làm gì vào cuối tuần và có muốn thay đổi thói quen đó không. Viết 1 đoạn trả lời ngắn (60–90 từ) — viết tự nhiên đúng sức hiện tại để Antigravity chẩn đoán chính xác.",
            minWords: 50,
          },
          {
            key: "speaking",
            titleVi: "Bước 4 · Trả lời nhanh Speaking (ghi chú ý hoặc ghi âm)",
            promptEn: "Part 1: What do you usually do to relax after a busy day at work or school? Why?",
            promptVi:
              "Bạn có thể ghi âm 30–45 giây (nếu đang ở nhà buổi tối) HOẶC gõ nhanh câu bạn định nói để Antigravity chấm sơ bộ cách diễn đạt.",
          },
        ],
      }),
    },
    {
      id: "day1-morning-vocab",
      dayNumber: 1,
      slot: "morning",
      skill: "vocab",
      part: "Từ & Cụm B1–B2",
      level: "B1",
      accent: "US",
      title: "Từ & Cụm từ tủ: Thói quen & Công việc",
      summaryVi: "6 từ đơn & cụm từ (collocations) giúp nâng câu A2 lên chuẩn B2 VLU",
      estimatedMinutes: 6,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        cards: [
          {
            id: "v-commute",
            kind: "word",
            term: "commute",
            pos: "v / n",
            phonetic: "/kəˈmjuːt/",
            a2Equivalent: "go to work every day",
            meaningVi: "đi lại hằng ngày giữa nhà và nơi làm việc / trường học",
            exampleEn: "It takes me thirty minutes to commute to my office every morning.",
            exampleVi: "Tôi mất 30 phút để đi làm hằng ngày tới văn phòng mỗi sáng.",
            tipEn: "Often paired with 'daily commute' or 'commuting time' in VSTEP Reading & Writing.",
            tipVi: "Rất hay xuất hiện ở dạng cụm 'daily commute' hoặc 'commuting time' trong đề VLU.",
          },
          {
            id: "v-stick-routine",
            kind: "phrase",
            term: "stick to a routine",
            pos: "cụm động từ B2",
            phonetic: "/stɪk tuː ə ruːˈtiːn/",
            a2Equivalent: "do the same plan every day",
            meaningVi: "duy trì đều đặn một lịch trình / thói quen",
            exampleEn: "Sticking to a short study routine helps learners avoid burnout.",
            exampleVi: "Duy trì một thói quen học ngắn đều đặn giúp người học tránh bị nản.",
            tipEn: "Strong natural phrase for Speaking Part 1 (Daily Routine) and Writing Task 2.",
            tipVi: "Cụm cực tự nhiên để ăn điểm Vocabulary cho Speaking Part 1 và Writing Task 2.",
          },
          {
            id: "v-unwind",
            kind: "word",
            term: "unwind",
            pos: "v",
            phonetic: "/ʌnˈwaɪnd/",
            a2Equivalent: "relax after work",
            meaningVi: "thư giãn, thả lỏng tinh thần sau giờ làm căng thẳng",
            exampleEn: "Listening to light music helps me unwind after a demanding day.",
            exampleVi: "Nghe nhạc nhẹ giúp tôi thư giãn sau một ngày làm việc căng thẳng.",
            tipEn: "Replaces the overused A2 word 'relax' naturally.",
            tipVi: "Thay thế trực tiếp cho từ 'relax' bị lặp quá nhiều ở trình độ A2.",
          },
          {
            id: "v-work-life",
            kind: "phrase",
            term: "maintain a work-life balance",
            pos: "collocation B2",
            phonetic: "/meɪnˈteɪn ə ˌwɜːrk laɪf ˈbæləns/",
            a2Equivalent: "have time for job and family",
            meaningVi: "duy trì sự cân bằng giữa công việc và cuộc sống",
            exampleEn: "Flexible hours allow employees to maintain a healthy work-life balance.",
            exampleVi: "Giờ làm linh hoạt giúp nhân viên duy trì sự cân bằng công việc và cuộc sống.",
            tipEn: "Verb 'maintain' or 'strike' pairs naturally with 'a work-life balance'.",
            tipVi: "Động từ đi chuẩn với 'work-life balance' là 'maintain' hoặc 'strike' (đừng dùng 'do').",
          },
          {
            id: "v-crucial-role",
            kind: "phrase",
            term: "play a crucial role in",
            pos: "mẫu câu B2",
            phonetic: "/pleɪ ə ˈkruːʃl roʊl ɪn/",
            a2Equivalent: "be very important for",
            meaningVi: "đóng vai trò then chốt / cực kỳ quan trọng trong việc gì",
            exampleEn: "Self-discipline plays a crucial role in passing the VSTEP B2 exam.",
            exampleVi: "Tính tự giác đóng vai trò then chốt trong việc đậu kỳ thi VSTEP B2.",
            tipEn: "Follow 'in' with a noun or V-ing (e.g., 'in improving focus').",
            tipVi: "Sau giới từ 'in' luôn dùng Danh từ hoặc V-ing (ví dụ: in reducing stress).",
          },
          {
            id: "v-manageable",
            kind: "word",
            term: "manageable",
            pos: "adj",
            phonetic: "/ˈmænɪdʒəbl/",
            a2Equivalent: "easy enough to handle",
            meaningVi: "vừa sức, có thể kiểm soát và hoàn thành được",
            exampleEn: "Breaking big tasks into manageable steps keeps motivation high.",
            exampleVi: "Chia việc lớn thành các bước vừa sức giúp giữ động lực cao.",
            tipEn: "Great adjective for essays about study habits, workload, or urban problems.",
            tipVi: "Tính từ rất đắt giá khi viết về thói quen học tập hoặc khối lượng công việc.",
          },
        ],
      }),
    },
    {
      id: "day1-morning-grammar",
      dayNumber: 1,
      slot: "morning",
      skill: "grammar",
      part: "Vá lỗi G02 · G03 · G05 · G07",
      level: "A2",
      accent: null,
      title: "Vá nhanh 4 lỗi ngữ pháp A2 kinh điển",
      summaryVi: "Trộn ngẫu nhiên: bấm bắt lỗi sai trong câu & tự gõ lại câu chuẩn B2",
      estimatedMinutes: 4,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        drills: [
          {
            id: "gr-1",
            code: "G03",
            wrong: "I am really enjoy studying English in the morning.",
            fixed: "I really enjoy studying English in the morning.",
            bugToken: "am",
            fixOptions: [
              "Bỏ từ 'am'",
              "Đổi 'am' thành 'is'",
              "Đổi 'enjoy' thành 'enjoying'",
            ],
            correctOptionIndex: 0,
            explainEn: "Never put 'am/is/are' before a base action verb like 'enjoy' or 'agree'.",
            explainVi: "Bỏ 'am' vì 'enjoy' đã là động từ thường chính trong câu (lỗi G03).",
          },
          {
            id: "gr-2",
            code: "G07",
            wrong: "Because my job is busy, so I study for forty minutes a day.",
            fixed: "Because my job is busy, I study for forty minutes a day.",
            bugToken: "so",
            fixOptions: [
              "Bỏ từ 'so'",
              "Đổi 'so' thành 'but'",
              "Thêm 'and' trước 'so'",
            ],
            correctOptionIndex: 0,
            explainEn: "Use only ONE conjunction ('Because' OR 'so') to connect two clauses.",
            explainVi: "Tiếng Anh chỉ dùng 1 từ nối: đã có 'Because' ở đầu câu thì phải bỏ 'so' (lỗi G07).",
          },
          {
            id: "gr-3",
            code: "G02",
            wrong: "Learning five new phrases every morning help me write better.",
            fixed: "Learning five new phrases every morning helps me write better.",
            bugToken: "help",
            fixOptions: [
              "Đổi 'help' thành 'helps'",
              "Đổi 'help' thành 'helping'",
              "Đổi 'Learning' thành 'Learn'",
            ],
            correctOptionIndex: 0,
            explainEn: "A V-ing subject ('Learning five new phrases...') is singular, so the verb takes -s ('helps').",
            explainVi: "Cụm V-ing làm chủ ngữ luôn là số ít nên động từ hiện tại đơn phải chia 'helps' (lỗi G02).",
          },
          {
            id: "gr-4",
            code: "G05",
            wrong: "Students should focus in their daily habits rather than cramming.",
            fixed: "Students should focus on their daily habits rather than cramming.",
            bugToken: "in",
            fixOptions: [
              "Đổi 'in' thành 'on'",
              "Đổi 'in' thành 'at'",
              "Bỏ giới từ 'in'",
            ],
            correctOptionIndex: 0,
            explainEn: "The verb 'focus' always pairs with the preposition 'on' (focus on something).",
            explainVi: "Động từ 'focus' luôn đi với giới từ cố định 'on' (tập trung vào việc gì — lỗi G05).",
          },
        ],
      }),
    },
    {
      id: "day1-afternoon-reading",
      dayNumber: 1,
      slot: "afternoon",
      skill: "reading",
      part: "Đoạn ngắn B1 · Chủ đề học tập",
      level: "B1",
      accent: null,
      title: "Why Short Study Sessions Work Better",
      summaryVi: "2 đoạn ngắn (~155 từ) + 3 câu hỏi kiểu VSTEP (bắt bẫy Paraphrase)",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        paragraphs: [
          {
            id: "p1",
            label: "Đoạn 1",
            textEn:
              "Many adult learners believe they must study English for three hours straight to make progress. However, cognitive research shows that short, consistent sessions of 10 to 15 minutes often produce stronger memory retention. When a daily goal feels manageable, the brain experiences less resistance and builds a lasting habit more easily.",
            textVi:
              "Nhiều người học trưởng thành tin rằng họ phải học tiếng Anh liên tục 3 tiếng mới tiến bộ được. Tuy nhiên, nghiên cứu nhận thức cho thấy các phiên học ngắn, đều đặn từ 10 đến 15 phút thường tạo ra khả năng ghi nhớ bền vững hơn. Khi mục tiêu hằng ngày vừa sức, não ít phản kháng hơn và hình thành thói quen lâu dài dễ dàng hơn.",
          },
          {
            id: "p2",
            label: "Đoạn 2",
            textEn:
              "Another key factor is active recall—testing yourself on past mistakes and revisiting old texts rather than rereading notes passively. Reviewing a tricky phrase in its original context one day, three days, and seven days later signals the brain to transfer that knowledge into long-term memory.",
            textVi:
              "Một yếu tố then chốt khác là gợi nhớ chủ động — tự kiểm tra lại các lỗi từng sai và đọc lại các bài cũ thay vì chỉ đọc lướt ghi chú một cách thụ động. Ôn lại một cụm từ khó ngay trong ngữ cảnh gốc sau 1 ngày, 3 ngày và 7 ngày sẽ phát tín hiệu để não chuyển kiến thức đó vào trí nhớ dài hạn.",
          },
        ],
        keyPhrases: [
          {
            phrase: "make progress",
            meaningVi: "tiến bộ",
            noteEn: "Fixed collocation: always use 'make progress', never 'do progress'.",
            noteVi: "Cụm cố định: luôn dùng 'make progress' (không dùng 'do progress').",
          },
          {
            phrase: "memory retention",
            meaningVi: "khả năng lưu giữ trí nhớ",
            noteEn: "Academic B2 noun phrase meaning how well you keep information in mind.",
            noteVi: "Cụm danh từ học thuật mức B2 chỉ khả năng nhớ lâu thông tin.",
          },
          {
            phrase: "manageable",
            meaningVi: "vừa sức, dễ kiểm soát",
            noteEn: "Something easy enough to complete without feeling overwhelmed.",
            noteVi: "Nhiệm vụ vừa tầm để làm hết mà không bị ngợp hay nản.",
          },
          {
            phrase: "active recall",
            meaningVi: "gợi nhớ chủ động",
            noteEn: "Pulling answers from memory instead of just reading passively.",
            noteVi: "Tự ép não nhớ lại đáp án thay vì chỉ nhìn đọc thụ động.",
          },
          {
            phrase: "long-term memory",
            meaningVi: "trí nhớ dài hạn",
            noteEn: "Permanent storage in the brain after repeated spaced review.",
            noteVi: "Vùng lưu trữ lâu dài của não sau các chu kỳ ôn ngắt quãng.",
          },
        ],
        questions: [
          {
            id: "r1-q1",
            paragraphId: "p1",
            prompt: "According to Paragraph 1, why do 10-to-15-minute sessions help learners build a habit?",
            options: [
              "They allow learners to memorize entire textbooks in one night.",
              "A manageable goal causes less mental resistance.",
              "Teachers require shorter classes for adult students.",
              "Adults cannot concentrate for more than five minutes.",
            ],
            correctIndex: 1,
            evidence: "When a daily goal feels manageable, the brain experiences less resistance and builds a lasting habit more easily.",
            paraphrase: {
              inText: "the brain experiences less resistance",
              inAnswer: "causes less mental resistance",
            },
            explainEn: "Paragraph 1 links a 'manageable' daily goal directly to 'less resistance' in the brain.",
            explainVi: "Đoạn 1 nêu rõ khi mục tiêu 'manageable' (vừa sức), não ít phản kháng hơn ('less resistance') nên dễ tạo thói quen.",
          },
          {
            id: "r1-q2",
            paragraphId: "p2",
            prompt: "What does the author mean by 'active recall' in Paragraph 2?",
            options: [
              "Copying vocabulary lists silently every weekend.",
              "Watching English movies without subtitles.",
              "Testing yourself on earlier mistakes and revisiting old passages.",
              "Reading grammar rules once before an exam.",
            ],
            correctIndex: 2,
            evidence: "Another key factor is active recall—testing yourself on past mistakes and revisiting old texts rather than rereading notes passively.",
            paraphrase: {
              inText: "revisiting old texts",
              inAnswer: "revisiting old passages",
            },
            explainEn: "The sentence defines 'active recall' right after the dash: testing yourself on past mistakes and revisiting old texts.",
            explainVi: "Ngay sau dấu gạch ngang, bài đọc định nghĩa trực tiếp 'active recall' là tự kiểm tra lỗi cũ và đọc lại bài cũ.",
          },
          {
            id: "r1-q3",
            paragraphId: "p2",
            prompt: "What is the main benefit of reviewing a phrase after 1, 3, and 7 days?",
            options: [
              "It helps move the phrase into long-term memory.",
              "It replaces the need to practice speaking.",
              "It guarantees a perfect score on the first try.",
              "It shortens the length of reading passages.",
            ],
            correctIndex: 0,
            evidence: "signals the brain to transfer that knowledge into long-term memory.",
            paraphrase: {
              inText: "transfer that knowledge into long-term memory",
              inAnswer: "move the phrase into long-term memory",
            },
            explainEn: "'Transfer' is paraphrased as 'move' in Option A.",
            explainVi: "Động từ 'transfer' trong bài được paraphrase thành 'move' ở đáp án A.",
          },
        ],
      }),
    },
    {
      id: "day2-afternoon-reading-vlu",
      dayNumber: 2,
      slot: "afternoon",
      skill: "reading",
      part: "Đoạn ngắn B1–B2 · Chủ đề tủ VLU",
      level: "B2",
      accent: null,
      title: "Urban Green Spaces & City Stress",
      summaryVi: "Đề tủ VLU về không gian xanh đô thị (~165 từ + 3 câu hỏi suy luận & từ vựng)",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        paragraphs: [
          {
            id: "p1",
            label: "Đoạn 1",
            textEn:
              "Rapid urban growth has replaced many quiet neighborhoods with high-rise apartments and crowded roads. Consequently, city residents often suffer from constant noise and rising summer temperatures. To address this challenge, municipal planners are expanding neighborhood parks and tree-lined walkways, which helps cool busy streets and filter air pollution.",
            textVi:
              "Quá trình đô thị hóa nhanh chóng đã thay thế nhiều khu dân cư yên tĩnh bằng các tòa chung cư cao tầng và đường sá đông đúc. Hậu quả là cư dân thành phố thường xuyên chịu đựng tiếng ồn liên tục và nhiệt độ mùa hè tăng cao. Để giải quyết thách thức này, các nhà quy hoạch đô thị đang mở rộng công viên khu phố và lối đi rợp bóng cây, điều này giúp làm mát đường phố và lọc ô nhiễm không khí.",
          },
          {
            id: "p2",
            label: "Đoạn 2",
            textEn:
              "Beyond environmental benefits, regular contact with greenery plays a vital role in mental well-being. A twenty-minute evening walk in a local park can lower stress hormones and enhance sleep quality. For office workers who spend hours in front of screens, accessible green zones offer a simple, cost-free way to unwind.",
            textVi:
              "Ngoài lợi ích môi trường, việc tiếp xúc thường xuyên với cây xanh đóng vai trò thiết yếu đối với sức khỏe tinh thần. Một buổi đi bộ 20 phút buổi tối trong công viên địa phương có thể làm giảm hormone căng thẳng và cải thiện chất lượng giấc ngủ. Với nhân viên văn phòng ngồi nhiều giờ trước màn hình, không gian xanh dễ tiếp cận mang lại cách thư giãn đơn giản và miễn phí.",
          },
        ],
        keyPhrases: [
          {
            phrase: "suffer from",
            meaningVi: "chịu đựng (vấn đề, bệnh, tiếng ồn)",
            noteEn: "High-frequency VSTEP verb + preposition (G05): suffer FROM noise / stress.",
            noteVi: "Cụm động từ + giới từ rất hay thi VSTEP: luôn dùng suffer FROM.",
          },
          {
            phrase: "address this challenge",
            meaningVi: "giải quyết thách thức này",
            noteEn: "B2 upgrade for 'solve this problem' in Writing Task 2 essays.",
            noteVi: "Cách diễn đạt B2 thay cho cụm 'solve this problem' quen thuộc ở A2.",
          },
          {
            phrase: "mental well-being",
            meaningVi: "sức khỏe tinh thần",
            noteEn: "Natural B2 alternative to 'mental health'.",
            noteVi: "Cụm từ B2 rất đẹp để thay thế/đa dạng hóa cho 'mental health'.",
          },
          {
            phrase: "enhance sleep quality",
            meaningVi: "nâng cao chất lượng giấc ngủ",
            noteEn: "'Enhance' upgrades A2 'make better' or 'improve'.",
            noteVi: "Động từ 'enhance' là từ nâng cấp B2 rất đắt giá cho 'make better'.",
          },
          {
            phrase: "cost-free way to unwind",
            meaningVi: "cách thư giãn không tốn chi phí",
            noteEn: "Combines compound adjective 'cost-free' with B2 verb 'unwind'.",
            noteVi: "Kết hợp tính từ ghép 'cost-free' với động từ B2 'unwind' (thư giãn).",
          },
        ],
        questions: [
          {
            id: "r2-q1",
            paragraphId: "p1",
            prompt: "What environmental benefits of neighborhood parks are mentioned in Paragraph 1?",
            options: [
              "Reducing commercial rent and electricity bills.",
              "Lowering street heat and cleaning polluted air.",
              "Replacing public buses with cycling lanes.",
              "Increasing the number of high-rise offices.",
            ],
            correctIndex: 1,
            evidence: "which helps cool busy streets and filter air pollution.",
            paraphrase: {
              inText: "cool busy streets and filter air pollution",
              inAnswer: "Lowering street heat and cleaning polluted air",
            },
            explainEn: "'Cool busy streets' = lowering street heat, and 'filter air pollution' = cleaning polluted air.",
            explainVi: "Bài dùng 'cool busy streets' (làm mát đường) và 'filter air pollution' (lọc ô nhiễm không khí).",
          },
          {
            id: "r2-q2",
            paragraphId: "p2",
            prompt: "The word 'enhance' in Paragraph 2 is closest in meaning to:",
            options: ["ignore", "improve", "delay", "measure"],
            correctIndex: 1,
            evidence: "lower stress hormones and enhance sleep quality.",
            paraphrase: {
              inText: "enhance sleep quality",
              inAnswer: "improve sleep quality",
            },
            explainEn: "In context, lowering stress goes together with improving ('enhancing') sleep quality.",
            explainVi: "Trong ngữ cảnh đi cùng 'giảm hormone căng thẳng', 'enhance' mang nghĩa nâng cao/cải thiện (= improve).",
          },
          {
            id: "r2-q3",
            paragraphId: "p2",
            prompt: "Who especially benefits from accessible parks according to Paragraph 2?",
            options: [
              "Construction planners working on highways.",
              "Tourists booking luxury hotels.",
              "Office workers who look at screens for long hours.",
              "Athletes training for national marathons.",
            ],
            correctIndex: 2,
            evidence: "For office workers who spend hours in front of screens, accessible green zones offer a simple, cost-free way to unwind.",
            paraphrase: {
              inText: "spend hours in front of screens",
              inAnswer: "look at screens for long hours",
            },
            explainEn: "Paragraph 2 explicitly highlights office workers spending hours in front of screens.",
            explainVi: "Đoạn 2 chỉ đích danh đối tượng là nhân viên văn phòng ngồi nhiều giờ trước màn hình.",
          },
        ],
      }),
    },
    {
      id: "day1-morning-listen-p1-au",
      dayNumber: 1,
      slot: "morning",
      skill: "listening",
      part: "Part 1 · Thông báo ngắn",
      level: "B1",
      accent: "AU",
      title: "Library Schedule Update (Giọng Anh-Úc)",
      summaryVi: "Thông báo thay đổi giờ thư viện (AU) · 2 câu trắc nghiệm + 2 câu Nghe chép ngắn",
      estimatedMinutes: 5,
      source: "seed",
      createdAt: now,
      audioUrl: "/api/tts/exercise/day1-morning-listen-p1-au",
      contentJson: JSON.stringify({
        accentNoteVi:
          "Giọng Anh-Úc (AU): âm /r/ cuối từ nhẹ và nguyên âm 'a/i' nghe hơi bẹt hơn Anh-Mỹ (ví dụ: today, extended).",
        segments: [
          {
            speaker: "Announcer",
            accent: "AU",
            gender: "female",
            textEn:
              "Attention all students. Starting this Monday, the main campus library will extend its evening hours until ten P.M. during the final exam period.",
            textVi:
              "Xin thông báo tới toàn thể sinh viên. Bắt đầu từ thứ Hai tuần này, thư viện chính của trường sẽ kéo dài giờ mở cửa buổi tối tới 10 giờ đêm trong đợt thi cuối kỳ.",
          },
          {
            speaker: "Announcer",
            accent: "AU",
            gender: "female",
            textEn:
              "However, the third-floor quiet study zone is closed for air-conditioning repairs until Wednesday afternoon. Please book group rooms on the second floor instead.",
            textVi:
              "Tuy nhiên, khu tự học yên tĩnh ở tầng 3 tạm đóng để sửa điều hòa đến chiều thứ Tư. Vui lòng đặt phòng học nhóm ở tầng 2 thay thế.",
          },
        ],
        dictationIndices: [0, 1],
        questions: [
          {
            id: "l1-q1",
            segmentIndex: 0,
            prompt: "Why is the main library staying open until 10 P.M.?",
            options: [
              "Because a new coffee shop opened inside.",
              "To support students during final examinations.",
              "Because daytime classes were canceled.",
              "To host a weekend book fair.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "extend its evening hours... during the final exam period",
              inAnswer: "staying open... during final examinations",
            },
            explainEn: "The announcer states the extended evening hours apply during the final exam period.",
            explainVi: "Thông báo nói rõ kéo dài giờ mở cửa buổi tối 'during the final exam period' (trong kỳ thi cuối kỳ).",
          },
          {
            id: "l1-q2",
            segmentIndex: 1,
            prompt: "Where should students go if they want to study before Wednesday afternoon?",
            options: [
              "The third-floor quiet study zone.",
              "The basement computer lab.",
              "Group rooms on the second floor.",
              "The outdoor garden behind the library.",
            ],
            correctIndex: 2,
            paraphrase: {
              inText: "book group rooms on the second floor instead",
              inAnswer: "Group rooms on the second floor",
            },
            explainEn: "The third floor is under air-conditioning repair, so learners are directed to the second floor.",
            explainVi: "Tầng 3 đang sửa điều hòa nên sinh viên được hướng dẫn đặt phòng ở tầng 2 thay thế.",
          },
        ],
      }),
    },
    {
      id: "day1-afternoon-listen-p2-us-uk",
      dayNumber: 1,
      slot: "afternoon",
      skill: "listening",
      part: "Part 2 · Hội thoại 2 nhân vật",
      level: "B1",
      accent: "US",
      title: "Hybrid Work & Commuting (Hội thoại US + UK)",
      summaryVi: "Hội thoại 2 giọng thật Anh-Mỹ & Anh-Anh về làm việc từ xa và kẹt xe · 3 câu hỏi + Dictation",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: "/api/tts/exercise/day1-afternoon-listen-p2-us-uk",
      contentJson: JSON.stringify({
        accentNoteVi:
          "Hội thoại trộn 2 giọng: Nam Anh-Mỹ (US - Andrew) & Nữ Anh-Anh (UK - Sonia), sát cấu trúc Listening Part 2 VLU.",
        segments: [
          {
            speaker: "David (US)",
            accent: "US",
            gender: "male",
            textEn:
              "Hi Emma, have you heard about the company's new hybrid schedule? Starting next month, we can work from home two days a week.",
            textVi:
              "Chào Emma, cậu nghe tin về lịch làm kết hợp mới của công ty chưa? Từ tháng sau tụi mình được làm ở nhà 2 ngày mỗi tuần đấy.",
          },
          {
            speaker: "Emma (UK)",
            accent: "UK",
            gender: "female",
            textEn:
              "Yes, I read the email this morning! Honestly, I am thrilled because my daily commute takes nearly an hour in heavy traffic.",
            textVi:
              "Ừ, sáng nay mình đọc email rồi! Thật lòng mình mừng lắm vì mỗi ngày đi làm kẹt xe mất gần một tiếng đồng hồ.",
          },
          {
            speaker: "David (US)",
            accent: "US",
            gender: "male",
            textEn:
              "Same here. Saving two hours of commuting means I finally have energy to practice English and cook dinner instead of ordering fast food.",
            textVi:
              "Mình cũng vậy. Tiết kiệm được hai tiếng đi đường nghĩa là cuối cùng mình cũng có sức luyện tiếng Anh và nấu bữa tối thay vì đặt đồ ăn nhanh.",
          },
          {
            speaker: "Emma (UK)",
            accent: "UK",
            gender: "female",
            textEn:
              "The only requirement is that every team must attend the Tuesday planning meeting in person so our projects stay coordinated.",
            textVi:
              "Yêu cầu duy nhất là mọi nhóm đều phải có mặt trực tiếp ở buổi họp kế hoạch thứ Ba để các dự án luôn đồng bộ.",
          },
        ],
        dictationIndices: [1, 2, 3],
        questions: [
          {
            id: "l2-q1",
            segmentIndex: 1,
            prompt: "Why is Emma excited about the new hybrid policy?",
            options: [
              "She will receive a higher monthly salary.",
              "It helps her avoid a long commute in heavy traffic.",
              "Her office is moving closer to her apartment.",
              "She no longer needs to attend any team meetings.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "my daily commute takes nearly an hour in heavy traffic",
              inAnswer: "avoid a long commute in heavy traffic",
            },
            explainEn: "Emma says she is thrilled because her daily commute takes nearly an hour in heavy traffic.",
            explainVi: "Emma nói cô ấy rất vui ('thrilled') vì đường đi làm hằng ngày tốn gần 1 tiếng kẹt xe.",
          },
          {
            id: "l2-q2",
            segmentIndex: 2,
            prompt: "What does David plan to do with the extra time he saves?",
            options: [
              "Take on a second part-time job.",
              "Travel abroad on weekends.",
              "Study English and prepare home-cooked meals.",
              "Join a late-night gym class.",
            ],
            correctIndex: 2,
            paraphrase: {
              inText: "practice English and cook dinner",
              inAnswer: "Study English and prepare home-cooked meals",
            },
            explainEn: "David mentions practicing English and cooking dinner instead of ordering fast food.",
            explainVi: "David nói có thêm sức luyện tiếng Anh ('practice English') và tự nấu bữa tối ('cook dinner').",
          },
          {
            id: "l2-q3",
            segmentIndex: 3,
            prompt: "When must all employees come to the office?",
            options: [
              "Every Monday morning.",
              "For the Tuesday planning meeting.",
              "Only on the last Friday of the month.",
              "Whenever clients visit the building.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "attend the Tuesday planning meeting in person",
              inAnswer: "For the Tuesday planning meeting",
            },
            explainEn: "Emma explains that attending the Tuesday planning meeting in person is the only requirement.",
            explainVi: "Emma chốt yêu cầu duy nhất là tham gia họp kế hoạch thứ Ba trực tiếp ('in person').",
          },
        ],
      }),
    },
    {
      id: "day2-morning-listen-p3-uk-au",
      dayNumber: 2,
      slot: "morning",
      skill: "listening",
      part: "Part 3 · Bài nói ngắn B1–B2",
      level: "B2",
      accent: "UK",
      title: "City Noise & Sleep Quality (Giọng Anh-Anh + Anh-Úc)",
      summaryVi: "Bài nói ngắn về tiếng ồn đô thị (chủ đề tủ VLU) · 3 câu trắc nghiệm + Dictation",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: "/api/tts/exercise/day2-morning-listen-p3-uk-au",
      contentJson: JSON.stringify({
        accentNoteVi:
          "Trộn giọng Anh-Anh (UK - Ryan) và Anh-Úc (AU - William) tốc độ tự nhiên như bài giảng Part 3 VSTEP.",
        segments: [
          {
            speaker: "Speaker (UK)",
            accent: "UK",
            gender: "male",
            textEn:
              "When people discuss urban pollution, they usually think of dirty air rather than constant street noise. Yet health studies confirm that loud traffic late at night quietly harms deep sleep.",
            textVi:
              "Khi bàn về ô nhiễm đô thị, mọi người thường nghĩ tới không khí bẩn hơn là tiếng ồn đường phố liên tục. Tuy vậy các nghiên cứu sức khỏe khẳng định tiếng xe cộ ban đêm âm thầm phá hỏng giấc ngủ sâu.",
          },
          {
            speaker: "Speaker (UK)",
            accent: "UK",
            gender: "male",
            textEn:
              "Even if residents do not fully wake up, sudden motorbike horns trigger stress hormones and leave workers feeling exhausted the next morning.",
            textVi:
              "Ngay cả khi cư dân không tỉnh giấc hẳn, tiếng còi xe máy đột ngột vẫn kích hoạt hormone căng thẳng và khiến người đi làm mệt rã rời vào sáng hôm sau.",
          },
          {
            speaker: "Commentator (AU)",
            accent: "AU",
            gender: "male",
            textEn:
              "Simple upgrades like double-glazed windows, roadside trees, and quieter electric buses can noticeably reduce indoor noise levels within a few years.",
            textVi:
              "Những nâng cấp đơn giản như cửa kính hai lớp, hàng cây ven đường và xe buýt điện êm ái hơn có thể giảm rõ rệt tiếng ồn trong nhà chỉ trong vài năm.",
          },
        ],
        dictationIndices: [0, 2],
        questions: [
          {
            id: "l3-q1",
            segmentIndex: 0,
            prompt: "According to the speaker, what type of pollution do city people often overlook?",
            options: [
              "Plastic waste in public parks.",
              "Ongoing street noise.",
              "Chemical spills in rivers.",
              "Bright neon billboards.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "usually think of dirty air rather than constant street noise",
              inAnswer: "Ongoing street noise",
            },
            explainEn: "'Constant street noise' is paraphrased as 'ongoing street noise'.",
            explainVi: "'Constant street noise' (tiếng ồn liên tục) được paraphrase thành 'ongoing street noise'.",
          },
          {
            id: "l3-q2",
            segmentIndex: 1,
            prompt: "What happens when sudden horns sound during the night?",
            options: [
              "Residents sleep deeper after hearing them.",
              "Stress hormones increase even without waking fully.",
              "People move to the countryside immediately.",
              "Office buildings close earlier.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "trigger stress hormones",
              inAnswer: "Stress hormones increase",
            },
            explainEn: "The talk notes that sudden horns 'trigger stress hormones' even when people do not wake up fully.",
            explainVi: "Bài nói nêu rõ tiếng còi xe kích hoạt hormone căng thẳng ('trigger stress hormones') ngay cả khi không tỉnh hẳn.",
          },
          {
            id: "l3-q3",
            segmentIndex: 2,
            prompt: "Which solution is NOT mentioned by the commentator?",
            options: [
              "Installing double-glazed windows.",
              "Planting trees along roads.",
              "Switching to electric buses.",
              "Banning all night-shift deliveries.",
            ],
            correctIndex: 3,
            paraphrase: {
              inText: "double-glazed windows, roadside trees, and quieter electric buses",
              inAnswer: "Banning all night-shift deliveries (not mentioned)",
            },
            explainEn: "Windows, roadside trees, and electric buses are listed; banning deliveries is never mentioned.",
            explainVi: "Bài nhắc 3 giải pháp là cửa kính 2 lớp, cây ven đường và xe buýt điện — KHÔNG nhắc cấm giao hàng đêm.",
          },
        ],
      }),
    },
    {
      id: "day1-afternoon-writing-task1-vlu",
      dayNumber: 1,
      slot: "afternoon",
      skill: "writing",
      part: "Task 1 · Email thân mật (120+ từ)",
      level: "B1",
      accent: null,
      title: "Email tủ VLU: Đổi công việc mới",
      summaryVi: "Đề thật hay ra tại VLU · Trả lời bạn về lý do đổi việc, công việc mới & đồng nghiệp",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        templateId: "task1-informal",
        minWords: 120,
        safeWords: 135,
        suggestedMinutes: 15,
        minParagraphs: 3,
        promptEn:
          "You recently changed your job. Write an email to your English-speaking friend Sam:\n- Explain why you decided to leave your previous job.\n- Describe what your new job and daily tasks are like.\n- Share how you feel about your new colleagues and work-life balance.",
        promptVi:
          "Bạn vừa chuyển sang công việc mới. Viết email cho người bạn tên Sam: (1) giải thích lý do nghỉ việc cũ, (2) mô tả công việc mới & nhiệm vụ hằng ngày, (3) cảm nhận về đồng nghiệp mới và cân bằng cuộc sống.",
        guidedSections: [
          {
            step: "1. Mở thư",
            hintVi: "Chào hỏi thân mật + nói lý do viết thư (1–2 câu)",
            starterEn: "Dear Sam, How have you been? I am writing to share some exciting news about my new job.",
          },
          {
            step: "2. Lý do đổi việc & Công việc mới",
            hintVi: "Nêu 1 lý do (áp lực / đường xa) + mô tả công việc mới (3–4 câu)",
            starterEn: "First of all, I left my old position because... Now, I work as a... My main responsibilities include...",
          },
          {
            step: "3. Đồng nghiệp & Kết thư",
            hintVi: "Nói về đồng nghiệp thân thiện + work-life balance + hẹn gặp (2–3 câu)",
            starterEn: "What I appreciate most is that my new colleagues... Besides, I can maintain a better work-life balance. Write back soon!",
          },
        ],
        outlineBullets: [
          "Lý do đổi việc cũ (commute too long / limited growth)",
          "Công việc mới & nhiệm vụ hằng ngày",
          "Đồng nghiệp hỗ trợ & cân bằng cuộc sống tốt hơn",
        ],
        targetVocab: [
          "daily commute",
          "career growth",
          "supportive colleagues",
          "work-life balance",
          "challenging but rewarding",
        ],
      }),
    },
    {
      id: "day2-afternoon-writing-task2-vlu",
      dayNumber: 2,
      slot: "afternoon",
      skill: "writing",
      part: "Task 2 · Essay Luận (250+ từ)",
      level: "B2",
      accent: null,
      title: "Essay tủ VLU: Học trực tuyến (Online Learning)",
      summaryVi: "Đề luận rất hay ra tại Văn Lang · Phân tích ưu & nhược điểm của học online",
      estimatedMinutes: 25,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        templateId: "task2-adv-disadv",
        minWords: 250,
        safeWords: 265,
        suggestedMinutes: 30,
        minParagraphs: 4,
        promptEn:
          "More university students and working adults are choosing online courses instead of traditional face-to-face classes. Write an essay to discuss the advantages and disadvantages of online learning and give your own opinion.",
        promptVi:
          "Ngày càng nhiều sinh viên và người đi làm chọn khóa học trực tuyến thay cho lớp truyền thống. Viết bài luận bàn về ưu & nhược điểm của học online và nêu quan điểm cá nhân.",
        guidedSections: [
          {
            step: "1. Mở bài (2–3 câu)",
            hintVi: "Giới thiệu xu hướng học online + nêu câu chủ đề có cả lợi và hại",
            starterEn: "In recent years, online learning has become increasingly popular among students and workers. While it offers clear benefits, it also brings certain drawbacks.",
          },
          {
            step: "2. Thân bài 1 — Ưu điểm (4–5 câu)",
            hintVi: "Ý 1: Linh hoạt thời gian (tiết kiệm đi lại) + Ý 2: Tiết kiệm chi phí",
            starterEn: "On the one hand, studying online brings major advantages. First and foremost, learners can save commuting time, which helps...",
          },
          {
            step: "3. Thân bài 2 — Nhược điểm (4–5 câu)",
            hintVi: "Ý 1: Dễ mất tập trung / cần tự giác + Ý 2: Ít tương tác trực tiếp",
            starterEn: "On the other hand, there are notable disadvantages. The main concern is that students may lose focus without direct supervision.",
          },
          {
            step: "4. Kết bài (2 câu)",
            hintVi: "Tóm tắt + khẳng định lợi nhiều hơn hại nếu tự giác",
            starterEn: "In conclusion, although online courses require strong self-discipline, I believe their benefits outweigh the drawbacks.",
          },
        ],
        outlineBullets: [
          "Mở bài: xu hướng học online + câu luận điểm",
          "Thân bài 1 (Lợi ích): linh hoạt thời gian, giảm chi phí đi lại",
          "Thân bài 2 (Hạn chế): dễ xao nhãng, thiếu tương tác trực tiếp",
          "Kết bài: lợi > hại nếu biết quản lý thời gian",
        ],
        targetVocab: [
          "flexible schedule",
          "save commuting time",
          "self-discipline",
          "face-to-face interaction",
          "outweigh the drawbacks",
        ],
      }),
    },
    {
      id: "day1-evening-speaking",
      dayNumber: 1,
      slot: "evening",
      skill: "speaking",
      part: "Part 1 · Tương tác xã hội",
      level: "A2",
      accent: null,
      title: "Speaking Tối: Daily Routine & Unwinding",
      summaryVi: "3 câu hỏi quen thuộc hay gặp ở VLU Part 1 (15s chuẩn bị · 45s nói)",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "part1",
        prepSeconds: 15,
        speakSeconds: 45,
        topic: "Daily Routine & Relaxation",
        questions: [
          "What part of the day do you feel most productive? Why?",
          "How do you usually unwind after work or study in the evening?",
          "Would you like to change anything about your daily schedule?",
        ],
        ideaHints: [
          "morning person / quiet focus",
          "listen to music / go for a walk",
          "sleep earlier / stick to a routine",
        ],
      }),
    },
    {
      id: "day2-evening-speaking-p2-vlu",
      dayNumber: 2,
      slot: "evening",
      skill: "speaking",
      part: "Part 2 · Thảo luận giải pháp",
      level: "B1",
      accent: null,
      title: "Part 2 VLU: Chọn chỗ ở khi du lịch Đà Nẵng",
      summaryVi: "Đề thật VLU: Chọn 1 trong 3 phương án (Hotel, Homestay, Self-catering house)",
      estimatedMinutes: 10,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "part2",
        prepSeconds: 60,
        speakSeconds: 120,
        topic: "Accommodation Choice",
        situationEn:
          "Your group of friends is planning a four-day trip to Da Nang next month. Three accommodation options are suggested: a hotel, a homestay, or a self-catering house. Which one would you choose and why?",
        situationVi:
          "Nhóm bạn của bạn sắp đi du lịch Đà Nẵng 4 ngày vào tháng tới. Có 3 lựa chọn: Khách sạn (hotel), Homestay, hoặc Nhà tự nấu ăn (self-catering house). Chọn 1 phương án tối ưu nhất và giải thích lý do loại 2 phương án còn lại.",
        options: ["A Hotel", "A Homestay", "A Self-catering House"],
        ideaHints: [
          "Choose: Homestay (affordable + local experience)",
          "Reject Hotel (expensive for students)",
          "Reject Self-catering (waste holiday time cooking)",
        ],
      }),
    },
    {
      id: "day3-evening-speaking-p3-vlu",
      dayNumber: 3,
      slot: "evening",
      skill: "speaking",
      part: "Part 3 · Phát triển chủ đề (Mind-Map)",
      level: "B2",
      accent: null,
      title: "Part 3 VLU: Lợi ích của Học trực tuyến (Online Learning)",
      summaryVi: "Sơ đồ tư duy 3 nhánh + ý riêng + câu hỏi Follow-up chuẩn B2 VLU",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "part3",
        prepSeconds: 60,
        speakSeconds: 180,
        topic: "Benefits of Online Learning",
        mindMapCenter: "Benefits of Online Learning",
        mindMapBranches: [
          "Flexible Schedule",
          "Lower Travel Costs",
          "Self-Paced Study",
        ],
        followUpQuestions: [
          "Do you think online classes will completely replace traditional universities in the future?",
          "What is the biggest challenge for Vietnamese learners when studying online at home?",
        ],
        ideaHints: [
          "save commuting time",
          "replay recorded lessons",
          "need strong self-discipline",
        ],
      }),
    },
  ];

  const allSeedExercisesBase: ExerciseDoc[] = [
    ...starterExercises.map((e) => ({ ...e, examId: "vstep" })),
    ...buildMultiExamStarterExercises(now),
    ...buildAptisContentPacks(now),
  ];

  // Tự động nạp các gói bài JSON có sẵn trong data/packs/* (VD: 26 bài Aptis Tuần 1)
  const diskPackExercises: ExerciseDoc[] = [];
  try {
    const packsRoot = path.resolve(process.cwd(), "data", "packs");
    if (fs.existsSync(packsRoot)) {
      const packDirs = fs
        .readdirSync(packsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(packsRoot, d.name));
      for (const dir of packDirs) {
        const files = fs
          .readdirSync(dir)
          .filter((f) => f.endsWith(".json"))
          .sort();
        for (const file of files) {
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Record<
              string,
              unknown
            >;
            if (typeof raw.id !== "string" || typeof raw.skill !== "string") continue;
            diskPackExercises.push({
              id: raw.id,
              examId: typeof raw.examId === "string" ? raw.examId : "aptis",
              dayNumber: typeof raw.dayNumber === "number" ? raw.dayNumber : null,
              slot: typeof raw.slot === "string" ? raw.slot : "morning",
              skill: raw.skill,
              part: typeof raw.part === "string" ? raw.part : "Aptis Practice",
              level: typeof raw.level === "string" ? raw.level : "B2",
              accent: typeof raw.accent === "string" ? raw.accent : null,
              title: typeof raw.title === "string" ? raw.title : raw.id,
              summaryVi: typeof raw.summaryVi === "string" ? raw.summaryVi : "",
              estimatedMinutes:
                typeof raw.estimatedMinutes === "number" ? raw.estimatedMinutes : 10,
              contentJson: JSON.stringify(raw.content ?? {}),
              audioUrl: typeof raw.audioUrl === "string" ? raw.audioUrl : null,
              source: "pack",
              createdAt: now,
            });
          } catch {
            /* bỏ qua file JSON lỗi lẻ */
          }
        }
      }
    }
  } catch {
    /* không đọc được thư mục packs trên môi trường serverless */
  }

  const allSeedExercises = [...allSeedExercisesBase, ...diskPackExercises];

  for (const ex of allSeedExercises) {
    if (force || ex.source === "seed") {
      await col.exercises.updateOne(
        { id: ex.id },
        {
          $set: {
            examId: ex.examId,
            title: ex.title,
            summaryVi: ex.summaryVi,
            part: ex.part,
            contentJson: ex.contentJson,
            estimatedMinutes: ex.estimatedMinutes,
          },
          $setOnInsert: {
            id: ex.id,
            dayNumber: ex.dayNumber,
            slot: ex.slot,
            skill: ex.skill,
            level: ex.level,
            accent: ex.accent,
            audioUrl: ex.audioUrl,
            source: ex.source,
            createdAt: ex.createdAt,
          },
        },
        { upsert: true }
      );
    } else {
      await col.exercises.updateOne(
        { id: ex.id },
        { $setOnInsert: ex },
        { upsert: true }
      );
    }
  }

  await col.coachNotes.updateOne(
    { id: "note-welcome-aptis" },
    {
      $setOnInsert: {
        id: "note-welcome-aptis",
        examId: "aptis",
        exerciseId: "diag-day0-aptis",
        submissionId: null,
        titleVi: "Lộ trình tự học Aptis ESOL B2 đã sẵn sàng",
        summaryEn:
          "Your Aptis ESOL B2 self-study plan (30+ min/day) is ready. Submit Writing/Speaking on the web, then ask in chat to grade and save.",
        summaryVi:
          "Lộ trình tự học Aptis ESOL B2 (từ 30 phút/ngày) đã sẵn sàng với 43 bài học. Làm xong Viết/Nói bấm 'Chấm bài' rồi quay lại chat nhắn 'Chấm bài vừa nộp'.",
        detailEn: "Start from Step 1 on the Today screen.",
        detailVi: "Vào màn Hôm nay và bấm Bắt đầu học ngay để đi lần lượt 3 bước mỗi ngày.",
        badge: "Aptis B2",
        createdAt: now,
      },
    },
    { upsert: true }
  );

  if (!alreadyHasProfile) {
    const starterErrors = [
      {
        id: "err-seed-g03",
        code: "G03",
        submissionId: null,
        wrongSentence: "I am agree with this idea.",
        fixedSentence: "I agree with this idea.",
        noteEn: "Never place 'am/is/are' before a plain action verb like 'agree' or 'like'.",
        noteVi: "Không đặt 'am/is/are' trực tiếp trước động từ thường như agree, like, think.",
        resolved: 0,
        createdAt: now,
      },
      {
        id: "err-seed-g07",
        code: "G07",
        submissionId: null,
        wrongSentence: "Although it is difficult, but I will try.",
        fixedSentence: "Although it is difficult, I will try.",
        noteEn: "English uses only one conjunction per two clauses.",
        noteVi: "Tiếng Anh chỉ dùng 1 từ nối cho 2 mệnh đề (bỏ 'but' khi đã có 'Although').",
        resolved: 0,
        createdAt: now,
      },
      {
        id: "err-seed-g02",
        code: "G02",
        submissionId: null,
        wrongSentence: "Online learning help students save time.",
        fixedSentence: "Online learning helps students save time.",
        noteEn: "Singular uncountable/gerund subjects take -s in Present Simple.",
        noteVi: "Chủ ngữ số ít hoặc V-ing phải chia động từ thêm -s ở hiện tại đơn.",
        resolved: 0,
        createdAt: now,
      },
    ];

    for (const err of starterErrors) {
      await col.grammarErrorLogs.updateOne(
        { id: err.id },
        { $setOnInsert: err },
        { upsert: true }
      );
    }

    const emptyCard = createEmptyCard(new Date());
    const starterReviews = [
      {
        id: "rev-seed-1",
        itemType: "upgrade",
        skill: "writing",
        grammarCode: "G10",
        frontJson: JSON.stringify({
          label: "Nâng cấp A2 → B2",
          prompt: "relax after work",
        }),
        backJson: JSON.stringify({
          answer: "unwind after a demanding day",
          en: "Use 'unwind' instead of repeating 'relax' in Speaking Part 1 and Writing Task 1.",
          vi: "Dùng 'unwind' thay cho 'relax' lặp đi lặp lại giúp nâng điểm Từ vựng lên B2.",
        }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      },
      {
        id: "rev-seed-2",
        itemType: "grammar",
        skill: "grammar",
        grammarCode: "G07",
        frontJson: JSON.stringify({
          label: "Sửa lỗi G07",
          prompt: "Because traffic is heavy, so I leave early.",
        }),
        backJson: JSON.stringify({
          answer: "Because traffic is heavy, I leave early.",
          en: "Drop 'so' whenever the sentence already starts with 'Because'.",
          vi: "Bỏ 'so' ngay khi câu đã mở đầu bằng 'Because'.",
        }),
        fsrsStateJson: JSON.stringify(emptyCard),
        nextReviewAt: now,
        createdAt: now,
      },
    ];

    for (const rev of starterReviews) {
      await col.reviewItems.updateOne(
        { id: rev.id },
        { $setOnInsert: rev },
        { upsert: true }
      );
    }
  }

  seededInProcess = true;
  return { seeded: !alreadyHasProfile };
}
