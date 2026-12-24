import type { GrammarCode, GrammarRuleDef } from "../types/vstep";

export const GRAMMAR_TAXONOMY: Record<GrammarCode, GrammarRuleDef> = {
  G01: {
    code: "G01",
    nameVi: "Chia thì động từ",
    shortEn: "Match verb tense to the time signal (past, present, or ongoing experience).",
    shortVi: "Chia đúng thì theo mốc thời gian (quá khứ, hiện tại hay kéo dài tới nay).",
    detailEn:
      "In B2 exams (Aptis, VSTEP, IELTS), tense slips quickly pull Grammar below B2. Use Past Simple for finished times (last year, yesterday), Present Simple for habits/facts, Present Perfect for unfinished periods (since 2022, recently), and Past Perfect before another past time (by the time we arrived).",
    detailVi:
      "Sai thì là lỗi kéo tụt điểm Ngữ pháp nhanh nhất. Dùng Quá khứ đơn cho mốc đã chấm dứt (last year, yesterday), Hiện tại hoàn thành cho việc kéo dài đến hiện tại (since, for, recently), và Quá khứ hoàn thành cho việc xảy ra trước một mốc quá khứ khác (by the time + V2, had + V3).",
    wrongExample: "Last month, I change my job to a tech company.",
    rightExample: "Last month, I changed my job to a tech company.",
  },
  G02: {
    code: "G02",
    nameVi: "Hòa hợp Chủ – Vị",
    shortEn: "Singular third-person subjects (he/she/it) require -s/-es in Present Simple.",
    shortVi: "Chủ ngữ số ít (he/she/it/danh từ số ít) phải thêm -s/-es ở hiện tại đơn.",
    detailEn:
      "Always check the true head noun of the subject. Words like 'everyone', 'online learning', or 'the number of students' are singular and take a singular verb.",
    detailVi:
      "Luôn nhìn danh từ chính của chủ ngữ. Các cụm như 'everyone', 'online learning' hay 'the number of students' đều là số ít nên động từ phải chia số ít (is / helps / reduces).",
    wrongExample: "Online learning help students save travel time.",
    rightExample: "Online learning helps students save travel time.",
  },
  G03: {
    code: "G03",
    nameVi: "Thừa hoặc thiếu 'to-be'",
    shortEn: "Do not put 'am/is/are' directly before a base action verb.",
    shortVi: "Không đặt 'am/is/are' trước động từ thường nguyên mẫu (lỗi rất hay gặp ở A2).",
    detailEn:
      "Use 'be' before adjectives (I am tired), nouns (It is a problem), or V-ing/V3. Never combine 'be' with a plain verb like 'agree', 'like', or 'think'.",
    detailVi:
      "Chỉ dùng 'to-be' trước tính từ (I am busy), danh từ (It is an issue), hoặc V-ing / bị động V3. Tuyệt đối không viết 'I am agree' hay 'I am very like'.",
    wrongExample: "I am strongly agree with this opinion.",
    rightExample: "I strongly agree with this opinion.",
  },
  G04: {
    code: "G04",
    nameVi: "Mạo từ (a / an / the)",
    shortEn: "Singular countable nouns need an article; general plural ideas do not use 'the'.",
    shortVi: "Danh từ đếm được số ít bắt buộc có a/an/the; nói chung số nhiều bỏ 'the'.",
    detailEn:
      "Use 'a/an' when mentioning a singular thing for the first time, 'the' when both reader and writer know which specific one, and no article for general plural/uncountable concepts (e.g., Technology changes education).",
    detailVi:
      "Dùng 'a/an' khi nhắc lần đầu 1 vật đếm được, dùng 'the' khi đã xác định rõ cái nào, và không dùng mạo từ khi nói khái niệm chung số nhiều/không đếm được (ví dụ: Traffic jams cause stress).",
    wrongExample: "City needs better public transport system.",
    rightExample: "The city needs a better public transport system.",
  },
  G05: {
    code: "G05",
    nameVi: "Giới từ (in / on / at / for)",
    shortEn: "Learn verbs and time phrases together with their fixed prepositions.",
    shortVi: "Học động từ và cụm thời gian đi kèm giới từ cố định thay vì dịch từng chữ.",
    detailEn:
      "Time rule: 'at' + exact hour (at 7 PM), 'on' + day/date (on Sunday), 'in' + month/year/season (in June 2027). Also remember fixed pairs: spend time ON, focus ON, depend ON, interested IN.",
    detailVi:
      "Quy tắc thời gian: 'at' + giờ, 'on' + thứ/ngày, 'in' + tháng/năm/mùa (in June 2027). Nhớ các cặp cố định hay thi: focus ON, depend ON, responsible FOR, interested IN, look forward TO + V-ing.",
    wrongExample: "Students should focus in their long-term goals.",
    rightExample: "Students should focus on their long-term goals.",
  },
  G06: {
    code: "G06",
    nameVi: "Loại từ (Word Form)",
    shortEn: "Distinguish adjectives (describe nouns) from adverbs (describe verbs) and nouns.",
    shortVi: "Phân biệt rõ Danh từ, Tính từ (bổ nghĩa danh từ) và Trạng từ (bổ nghĩa động từ).",
    detailEn:
      "After linking verbs (be, become, seem) use an adjective. To modify an action verb, use an adverb (-ly). After prepositions or possessives (my/their), use a noun or V-ing.",
    detailVi:
      "Sau to-be/become dùng Tính từ (important, beneficial). Bổ nghĩa cho động từ thường dùng Trạng từ đuôi -ly (effectively, significantly). Sau giới từ dùng Danh từ hoặc V-ing.",
    wrongExample: "This method helps learners study very effective.",
    rightExample: "This method helps learners study very effectively.",
  },
  G07: {
    code: "G07",
    nameVi: "Nối câu sai kiểu tiếng Việt",
    shortEn: "Never pair 'Because... so...' or 'Although... but...' in the same sentence.",
    shortVi: "Tuyệt đối không dùng cặp 'Because... so...' hay 'Although... but...' trong cùng 1 câu.",
    detailEn:
      "In English, ONE conjunction is enough to connect two clauses. Pick either 'Because A, B' or 'A, so B'. Similarly, pick either 'Although A, B' or 'A, but B'.",
    detailVi:
      "Tiếng Việt nói 'Vì... nên...' hay 'Tuy... nhưng...', nhưng tiếng Anh CHỈ ĐƯỢC DÙNG 1 từ nối cho 2 mệnh đề. Chọn 'Because A, B' HOẶC 'A, so B' — không dùng cả hai.",
    wrongExample: "Although online courses are convenient, but they lack interaction.",
    rightExample: "Although online courses are convenient, they lack interaction.",
  },
  G08: {
    code: "G08",
    nameVi: "Mệnh đề quan hệ (ăn điểm B2)",
    shortEn: "Use 'which / who / that' to combine short A2 sentences into B2 complex sentences.",
    shortVi: "Dùng 'which / who / that' để gộp câu đơn A2 thành câu phức chuẩn B2.",
    detailEn:
      "Examiners look for complex sentences to award B2+ in Grammar. Using 'which' after a comma to refer to a whole clause (', which helps...') is one of the easiest B2 upgrades.",
    detailVi:
      "Giám khảo chấm B2 rất chú ý mật độ câu phức. Cấu trúc ', which helps...' (điều mà giúp...) là cách nâng điểm Grammar lên chuẩn B2 nhanh và tự nhiên nhất (nhớ không dùng 'that' sau dấu phẩy!).",
    wrongExample: "Public parks reduce heat. This improves citizens' health.",
    rightExample: "Public parks reduce urban heat, which significantly improves citizens' health.",
  },
  G09: {
    code: "G09",
    nameVi: "Câu bị động & Điều kiện",
    shortEn: "Use Passive Voice (be + V3) and Conditionals (If...) for objective B2 essays.",
    shortVi: "Dùng Bị động (be + V3) và Câu điều kiện (If...) để văn phong Writing khách quan chuẩn B2.",
    detailEn:
      "Passive voice makes Task 2 essays sound academic ('Strict laws should be enforced'). First/Second conditionals help explain solutions ('If governments invest in metro lines, congestion will decline').",
    detailVi:
      "Câu bị động giúp bài luận Task 2 nghe học thuật hơn ('Strict laws should be enforced'). Câu điều kiện giúp phân tích giải pháp rất thuyết phục trong cả Writing Task 2 lẫn Speaking Part 2–3.",
    wrongExample: "Government should build more parks to solve stress.",
    rightExample: "More public parks should be built so that urban stress can be reduced.",
  },
  G10: {
    code: "G10",
    nameVi: "Cụm từ hay đi cùng nhau (tránh dịch từng chữ)",
    shortEn: "Use natural English word combinations instead of word-by-word Vietnamese translation.",
    shortVi: "Dùng cụm từ hay đi cùng nhau theo cách người bản xứ nói, thay vì dịch từng chữ từ tiếng Việt.",
    detailEn:
      "Avoid literal traps like 'make a photo' (take a photo), 'heavy traffic jam' (heavy traffic / severe traffic congestion), or 'knowledge is opened' (broaden one's horizons).",
    detailVi:
      "Tránh dịch từng chữ như 'open knowledge' (→ broaden one's horizons), 'make homework' (→ do homework), 'big traffic jam' (→ severe traffic congestion). Dùng đúng cụm từ đi cặp tự nhiên (collocation) giúp Vocabulary lên B2 rất nhanh.",
    wrongExample: "Traveling helps young people open their knowledge.",
    rightExample: "Traveling helps young people broaden their horizons.",
  },
  G11: {
    code: "G11",
    nameVi: "Giọng văn (Register) trang trọng ↔ thân mật",
    shortEn: "Match the tone to the reader: formal for a manager, informal for a friend.",
    shortVi: "Chọn giọng văn theo người nhận: trang trọng với quản lý, thân mật với bạn bè.",
    detailEn:
      "Aptis Writing Part 4 rewards two clearly different registers. To a manager: 'Dear Sir or Madam', no contractions (I am, do not), polite requests ('I would be grateful if you could...'), 'Yours faithfully'. To a friend: 'Hi Alex,', contractions (I'm, can't), phrasal verbs, a friendly sign-off.",
    detailVi:
      "Aptis Writing Part 4 chấm điểm việc đổi giọng văn rõ rệt giữa 2 email. Gửi quản lý: 'Dear Sir or Madam', KHÔNG viết tắt (I am, do not), đề nghị lịch sự ('I would be grateful if you could...'), kết 'Yours faithfully'. Gửi bạn: 'Hi Alex,', dùng viết tắt (I'm, can't), cụm động từ, kết thân mật. Tránh câu ra lệnh 'You can change...' với quản lý.",
    wrongExample: "Hi, I'm Duy. You can change the meeting day to next week.",
    rightExample:
      "Dear Club Manager, I am writing with regard to the new meeting day. Would it be possible to reschedule it to next week?",
  },
};

export const GRAMMAR_LIST: GrammarRuleDef[] = Object.values(GRAMMAR_TAXONOMY);
