export interface WritingTemplateDef {
  id: string;
  titleVi: string;
  taskLabel: string;
  whenToUseVi: string;
  skeleton: string[];
  b2Phrases: string[];
}

export const WRITING_TEMPLATES: WritingTemplateDef[] = [
  {
    id: "aptis-part4-dual",
    titleVi: "Aptis Part 4 · Cặp Email Thân mật (50 từ) & Trang trọng (120–150 từ)",
    taskLabel: "50 từ + 140 từ · 25–30 phút",
    whenToUseVi:
      "Dùng cho Aptis Writing Part 4 (chiếm điểm phân hóa B2 mạnh nhất): chuyển đổi rõ rệt giữa văn phong bạn bè (Informal) và quản lý CLB (Formal).",
    skeleton: [
      "=== 4.1 EMAIL THÂN MẬT CHO BẠN (~50 từ · Có viết tắt & cảm thán) ===",
      "Hi [Friend's Name],",
      "Have you heard the news about [thông báo của CLB]? Honestly, I'm pretty disappointed because [lý do ngắn]. What do you think we should do? Let's talk tonight!\nBest,\n[Your Name]",
      "=== 4.2 EMAIL TRANG TRỌNG GỬI QUẢN LÝ CLB (120–150 từ · KHÔNG viết tắt) ===",
      "Dear Sir or Madam, (hoặc Dear Club Manager,)",
      "I am writing on behalf of several club members with regard to your recent announcement concerning [thông báo đổi lịch / tăng phí].",
      "While I understand the reasons behind this decision, many working members find the sudden change quite inconvenient. Specifically, [nêu bất cập cụ thể].",
      "Therefore, I would be grateful if you could consider [giải pháp 1, VD: rescheduling / offering a partial discount]. Alternatively, members who cannot attend should be granted a full refund.",
      "I hope you will take these suggestions into consideration. I look forward to hearing from you soon.\nYours faithfully,\n[Your Full Name]",
    ],
    b2Phrases: [
      "on behalf of several club members",
      "with regard to your recent announcement",
      "find this change quite inconvenient",
      "I would be grateful if you could consider",
      "take these suggestions into consideration",
    ],
  },
  {
    id: "task1-informal",
    titleVi: "Task 1 · Thư / Email thân mật (Bạn bè)",
    taskLabel: "≥ 130 từ · 15–20 phút",
    whenToUseVi: "Dùng khi viết cho bạn bè/người thân (hỏi thăm, kể về công việc mới, du lịch, lễ hội).",
    skeleton: [
      "Dear [Name],",
      "How have you been? It was wonderful to hear from you! I am writing to tell you about [chủ đề đề bài].",
      "[Đoạn 1 — Trả lời ý 1 & 2]: First of all, ... Besides, ... (thêm 1 chi tiết cụ thể).",
      "[Đoạn 2 — Trả lời ý 3]: Regarding [ý tiếp theo], ... What I like most is that ...",
      "I hope we can catch up soon. Write back and let me know your thoughts!",
      "Best wishes,\n[Your name]",
    ],
    b2Phrases: [
      "It was great to hear from you",
      "I am writing to share some updates about",
      "What excites me most is that",
      "Feel free to let me know if",
      "Looking forward to catching up soon",
    ],
  },
  {
    id: "task1-formal",
    titleVi: "Task 1 · Email trang trọng (Công ty / Trường học)",
    taskLabel: "≥ 130 từ · 15–20 phút",
    whenToUseVi: "Dùng khi viết cho quản lý, nhà trường, trung tâm (khiếu nại, xin nghỉ, hỏi thông tin khóa học).",
    skeleton: [
      "Dear Sir or Madam, (hoặc Dear Mr./Ms. [Name],)",
      "I am writing to [complain about / inquire about / request information regarding] [chủ đề].",
      "[Đoạn 1 — Mô tả tình huống]: To begin with, ... Specifically, ...",
      "[Đoạn 2 — Yêu cầu / Đề xuất giải pháp]: Therefore, I would be grateful if you could ...",
      "Thank you for your time and assistance. I look forward to your prompt reply.",
      "Yours faithfully, (nếu dùng Sir/Madam) / Yours sincerely, (nếu có tên riêng)",
    ],
    b2Phrases: [
      "I am writing to inquire about",
      "I would appreciate it if you could",
      "To address this inconvenience",
      "Thank you in advance for your assistance",
      "I look forward to hearing from you at your earliest convenience",
    ],
  },
  {
    id: "task2-adv-disadv",
    titleVi: "Task 2 · Essay Ưu & Nhược điểm (Advantages / Disadvantages)",
    taskLabel: "≥ 265 từ · 35–40 phút",
    whenToUseVi: "Chủ đề tủ VLU: Online learning, Làm việc từ xa, Du lịch, Công nghệ...",
    skeleton: [
      "Mở bài: In recent years, [chủ đề] has become increasingly common. While this trend brings several clear benefits, it also presents certain drawbacks that deserve attention.",
      "Thân bài 1 (Ưu điểm): On the one hand, [chủ đề] offers significant advantages. First and foremost, ... For example, ... Furthermore, ..., which helps ...",
      "Thân bài 2 (Nhược điểm): On the other hand, there are notable disadvantages to consider. The primary concern is that ... As a result, ... In addition, ...",
      "Kết bài: In conclusion, although [chủ đề] has some limitations, I believe its benefits outweigh its drawbacks as long as people manage it wisely.",
    ],
    b2Phrases: [
      "has become increasingly prevalent",
      "First and foremost",
      "On the other hand, it is worth noting that",
      "which significantly improves",
      "the benefits outweigh the drawbacks",
    ],
  },
  {
    id: "task2-discuss",
    titleVi: "Task 2 · Essay Thảo luận 2 quan điểm / Giải pháp",
    taskLabel: "≥ 265 từ · 35–40 phút",
    whenToUseVi: "Dùng cho đề 'Discuss both views & give your opinion' hoặc 'Causes & Solutions' (Traffic jams, Stress...).",
    skeleton: [
      "Mở bài: People hold different opinions about [chủ đề]. While some argue that [ý A], others believe that [ý B]. This essay will examine both views before presenting my perspective.",
      "Thân bài 1 (Quan điểm 1 / Nguyên nhân): Supporters of [ý A] emphasize that ... For instance, ... Consequently, ...",
      "Thân bài 2 (Quan điểm 2 / Giải pháp + Quan điểm cá nhân): Conversely, those who favor [ý B] point out that ... If [giải pháp], [kết quả sẽ cải thiện]. From my perspective, ...",
      "Kết bài: In summary, both viewpoints carry valid points; however, a balanced approach combining [A] and [B] appears to be the most effective solution.",
    ],
    b2Phrases: [
      "People hold contrasting views on",
      "Proponents of this view argue that",
      "Conversely, critics point out that",
      "From my perspective",
      "a balanced approach",
    ],
  },
];

export const B2_CONNECTORS = [
  "first of all",
  "first and foremost",
  "moreover",
  "furthermore",
  "in addition",
  "besides",
  "however",
  "on the other hand",
  "on the one hand",
  "consequently",
  "therefore",
  "as a result",
  "for example",
  "for instance",
  "in conclusion",
  "to sum up",
  "overall",
];

export const B2_COMPLEX_MARKERS = [
  "although",
  "even though",
  "while",
  "whereas",
  "because",
  "since",
  "which",
  "who",
  "that",
  "if ",
  "unless",
  "not only",
  "so that",
  "in order to",
];
