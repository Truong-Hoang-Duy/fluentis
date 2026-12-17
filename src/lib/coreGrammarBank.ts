import type { GrammarCode } from "../types/vstep";

/**
 * Câu trắc nghiệm Core Grammar kiểu Aptis (3 phương án A/B/C).
 * File dữ liệu thuần — dùng chung cho giao diện và cho server (nạp thành bài trong DB).
 * Bộ mới do Antigravity tạo được đẩy lên DB với `skill: "grammar"` + `content.mcqItems`.
 */
export interface CoreGrammarMcqItem {
  id: string;
  code: GrammarCode;
  isDialogue?: boolean;
  prompt: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explainEn: string;
  explainVi: string;
}

export const APTIS_CORE_GRAMMAR_SET1: CoreGrammarMcqItem[] = [
  {
    id: "cg1",
    code: "G05",
    isDialogue: true,
    prompt: "Man: Would you mind _______ the air conditioner down a bit?\nWoman: Not at all, I'll do it right now.",
    options: ["turn", "turning", "to turn"],
    correctIndex: 1,
    explainEn: "Spoken English pattern: 'Would you mind + V-ing' is used for polite requests.",
    explainVi: "Ngữ pháp hội thoại cực hay ra ở Aptis Core: 'Would you mind + V-ing' (Phiền bạn làm gì...).",
  },
  {
    id: "cg2",
    code: "G01",
    prompt: "By the time we arrived at the cinema, the film _______ already started.",
    options: ["has", "was", "had"],
    correctIndex: 2,
    explainEn: "'By the time + Past Simple' requires Past Perfect ('had + V3/ed') for the earlier action.",
    explainVi: "Hành động xảy ra trước một mốc quá khứ ('By the time we arrived') bắt buộc chia Quá khứ hoàn thành ('had started').",
  },
  {
    id: "cg3",
    code: "G09",
    prompt: "If I _______ more free time this semester, I would join the university photography club.",
    options: ["have", "had", "would have"],
    correctIndex: 1,
    explainEn: "Second Conditional (unreal present): 'If + Past Simple (had), S + would + V'.",
    explainVi: "Câu điều kiện loại 2 (vế sau có 'would join'): mệnh đề If lùi về Quá khứ đơn ('had').",
  },
  {
    id: "cg4",
    code: "G03",
    prompt: "Regular group activities _______ young people build confidence and communication skills.",
    options: ["is help", "help", "helps"],
    correctIndex: 1,
    explainEn: "Plural subject 'activities' takes base verb 'help' directly—never put 'is' before an action verb.",
    explainVi: "Chủ ngữ số nhiều 'activities' đi trực tiếp với động từ 'help' — tuyệt đối không chèn 'is' trước động từ thường.",
  },
  {
    id: "cg5",
    code: "G01",
    isDialogue: true,
    prompt: "Sarah: How long have you worked at this branch?\nDavid: I _______ here for nearly four years.",
    options: ["work", "worked", "have been working"],
    correctIndex: 2,
    explainEn: "Answering 'How long have you...' with 'for + duration' uses Present Perfect (Continuous).",
    explainVi: "Trả lời câu hỏi 'How long' đi kèm 'for nearly four years' dùng Hiện tại hoàn thành (tiếp diễn).",
  },
  {
    id: "cg6",
    code: "G05",
    prompt: "I wasn't used to _______ on the left when I first moved to London.",
    options: ["drive", "driving", "drove"],
    correctIndex: 1,
    explainEn: "'Be/get used to + V-ing' means being accustomed to something (unlike 'used to + V' for past habits).",
    explainVi: "Bẫy kinh điển của Aptis Core: 'be used to + V-ing' (quen với việc gì), khác với 'used to + V nguyên mẫu' (đã từng).",
  },
  {
    id: "cg7",
    code: "G08",
    prompt: "The community centre, _______ was renovated last spring, now hosts free English workshops.",
    options: ["that", "which", "where"],
    correctIndex: 1,
    explainEn: "After a comma (non-defining relative clause) acting as subject of 'was renovated', use 'which' (never 'that').",
    explainVi: "Sau dấu phẩy không được dùng 'that'; ở đây cần chủ ngữ cho động từ 'was renovated' nên chọn 'which'.",
  },
  {
    id: "cg8",
    code: "G09",
    isDialogue: true,
    prompt: "Alex: Can I borrow your camera for tomorrow's hike?\nMinh: Actually, I'd rather you _______ take it in the rain.",
    options: ["don't", "didn't", "won't"],
    correctIndex: 1,
    explainEn: "Spoken grammar: 'I'd rather + someone + Past Simple (didn't)' expresses a polite present/future preference.",
    explainVi: "Cấu trúc giả định giao tiếp B2: 'I'd rather + Chủ ngữ 2 + V2/didn't' (Tôi mong bạn đừng làm việc đó).",
  },
  {
    id: "cg9",
    code: "G04",
    prompt: "There is very _______ traffic on Sunday mornings, so cycling into town is pleasant.",
    options: ["few", "little", "many"],
    correctIndex: 1,
    explainEn: "'Traffic' is an uncountable noun, so it pairs with 'little' (not 'few' or 'many').",
    explainVi: "'Traffic' là danh từ KHÔNG đếm được nên đi với 'little' (còn 'few/many' đi với danh từ đếm được số nhiều).",
  },
  {
    id: "cg10",
    code: "G10",
    prompt: "Please let us know in advance whether you are able to _______ the welcome dinner.",
    options: ["attend", "assist", "take part"],
    correctIndex: 0,
    explainEn: "'Attend an event/dinner' takes no preposition ('take part' would need 'in'; 'assist' means help).",
    explainVi: "'Attend + sự kiện' không cần giới từ ('take part' bị thiếu chữ 'in', còn 'assist' nghĩa là hỗ trợ).",
  },
];

export const APTIS_CORE_GRAMMAR_SET2: CoreGrammarMcqItem[] = [
  {
    id: "cg2-01",
    code: "G01",
    prompt: "She _______ at this company since 2019, so she knows everyone in the office.",
    options: ["works", "has worked", "is working"],
    correctIndex: 1,
    explainEn: "'Since + a point in time' describes a situation that started in the past and continues now → Present Perfect.",
    explainVi: "'Since + mốc thời gian' (since 2019) diễn tả việc bắt đầu trong quá khứ và kéo dài tới nay → Hiện tại hoàn thành 'has worked'.",
  },
  {
    id: "cg2-02",
    code: "G09",
    prompt: "The new sports centre _______ by the mayor next Saturday.",
    options: ["will open", "will be opened", "opens"],
    correctIndex: 1,
    explainEn: "The centre receives the action and the doer follows 'by' → future passive 'will be + V3'.",
    explainVi: "Trung tâm là đối tượng chịu tác động, người làm đứng sau 'by' → bị động tương lai 'will be opened'.",
  },
  {
    id: "cg2-03",
    code: "G08",
    prompt: "That's the man _______ car was stolen outside the gym last week.",
    options: ["who", "whose", "which"],
    correctIndex: 1,
    explainEn: "'Whose + noun' shows possession (the man's car).",
    explainVi: "'Whose + danh từ' chỉ sở hữu (chiếc xe CỦA người đàn ông) — không dùng 'who' hay 'which' ở đây.",
  },
  {
    id: "cg2-04",
    code: "G05",
    prompt: "During the interview, she avoided _______ the question about her last salary.",
    options: ["to answer", "answering", "answer"],
    correctIndex: 1,
    explainEn: "'Avoid' is always followed by V-ing (avoid doing something).",
    explainVi: "Sau 'avoid' luôn dùng V-ing (avoid doing sth) — tương tự enjoy, finish, mind, suggest.",
  },
  {
    id: "cg2-05",
    code: "G09",
    prompt: "If we _______ earlier, we wouldn't have missed the last train home.",
    options: ["left", "had left", "would leave"],
    correctIndex: 1,
    explainEn: "Third Conditional (past regret): 'If + had + V3, would have + V3'.",
    explainVi: "Câu điều kiện loại 3 (tiếc nuối quá khứ): 'If + had + V3, ... would have + V3' → 'had left'.",
  },
  {
    id: "cg2-06",
    code: "G04",
    prompt: "Could you give me _______ advice about choosing a laptop for university?",
    options: ["an", "some", "many"],
    correctIndex: 1,
    explainEn: "'Advice' is uncountable: no 'an', no plural, so use 'some' (or 'a piece of').",
    explainVi: "'Advice' là danh từ KHÔNG đếm được → không dùng 'an' hay 'many'; dùng 'some advice' / 'a piece of advice'.",
  },
  {
    id: "cg2-07",
    code: "G07",
    prompt: "_______ the heavy rain, the outdoor concert went ahead as planned.",
    options: ["Although", "Despite", "However"],
    correctIndex: 1,
    explainEn: "'Despite' is followed by a noun phrase; 'Although' needs a full clause (Although it rained heavily...).",
    explainVi: "'Despite + danh từ/cụm danh từ' (Despite the heavy rain); 'Although' phải đi với cả mệnh đề (Although it rained...).",
  },
  {
    id: "cg2-08",
    code: "G01",
    isDialogue: true,
    prompt: "Anna: You've been to Da Nang before, _______?\nTom: Yes, twice actually. I loved the beaches.",
    options: ["haven't you", "didn't you", "weren't you"],
    correctIndex: 0,
    explainEn: "A question tag repeats the auxiliary of the main clause: 'You have been...' → 'haven't you?'.",
    explainVi: "Câu hỏi đuôi lặp lại trợ động từ của vế chính: 'You've (= have) been' → 'haven't you?'.",
  },
  {
    id: "cg2-09",
    code: "G01",
    prompt: "My manager told me that she _______ the report the following day.",
    options: ["will finish", "would finish", "finishes"],
    correctIndex: 1,
    explainEn: "Reported speech after a past reporting verb backshifts 'will' to 'would' ('the following day' confirms it).",
    explainVi: "Câu tường thuật sau động từ quá khứ (told) lùi thì: 'will' → 'would' (dấu hiệu 'the following day').",
  },
  {
    id: "cg2-10",
    code: "G01",
    isDialogue: true,
    prompt: "Leo: I failed the driving test again.\nMia: You _______ more. You only practised twice!",
    options: ["should practise", "should have practised", "must practise"],
    correctIndex: 1,
    explainEn: "Criticising a past action uses 'should have + V3' (it was a good idea, but you didn't do it).",
    explainVi: "Trách/tiếc một việc ĐÃ không làm trong quá khứ dùng 'should have + V3' → 'should have practised'.",
  },
];

/** Dự phòng khi kỳ thi chưa có bộ trắc nghiệm nào trong DB. */
export const APTIS_CORE_GRAMMAR_BANK: CoreGrammarMcqItem[] = APTIS_CORE_GRAMMAR_SET1;
export const BUILTIN_CORE_MCQ_EXERCISE_ID = "builtin-core-mcq";
