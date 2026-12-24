import { useEffect, useState } from "react";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
  subscribeSpeechState,
  type SpeechRuntimeState,
} from "../../lib/audio";
import type { ExamTrack } from "../../types/vstep";
import { BrandLogo } from "../common/BrandLogo";
import {
  IconAfternoon,
  IconAward,
  IconCheck,
  IconClock,
  IconCompass,
  IconCopy,
  IconMoon,
  IconPlay,
  IconStop,
  IconSunrise,
  IconVideo,
  IconVolume,
} from "../common/Icons";
import type { PracticeSkillTab } from "../layout/GuidedSessionBar";
import { AptisPhotoScene } from "../practice/AptisPhotoScene";
import { Badge, Button, SegmentedControl } from "../ui/Primitives";
import { GrammarHandbookSection, type DocTarget } from "./GrammarReferenceDrawer";

interface ExamGuideViewProps {
  activeExam: ExamTrack;
  initialDocTarget?: DocTarget | null;
  onOpenSkill: (skill: PracticeSkillTab) => void;
  onOpenExamRoom: () => void;
  onOpenReview: () => void;
}

type GuideSection = "grammar_docs" | "formats" | "schedule" | "templates";
type ExamPaperFilter = "all" | "core" | "reading" | "listening" | "writing" | "speaking";

interface PaperBlueprint {
  id: Exclude<ExamPaperFilter, "all">;
  orderLabel: string;
  title: string;
  duration: string;
  itemsCount: string;
  b2Cutoff: string;
  practiceTarget: PracticeSkillTab;
  whyImportantVi: string;
  parts: Array<{
    partName: string;
    uiFormatVi: string;
    whatAppearsVi: string;
    howToAceVi: string;
    samplePreview: {
      tag: string;
      lines: string[];
    };
  }>;
}

const APTIS_BLUEPRINTS: PaperBlueprint[] = [
  {
    id: "core",
    orderLabel: "Bài thi 1/5",
    title: "Core Test — Grammar & Vocabulary",
    duration: "25 phút",
    itemsCount: "50 câu (25 Ngữ pháp + 25 Từ vựng)",
    b2Cutoff: "Mục tiêu ≥ 38 / 50",
    practiceTarget: "vocab",
    whyImportantVi:
      "Không cộng vào tổng /200. British Council chỉ xét điểm Core khi một kỹ năng nằm SÁT ngưỡng CEFR — họ không công bố 'sát' là bao nhiêu điểm, nên đừng trông cậy vào nó. Giá trị thật của Core: nền ngữ pháp & từ vựng cho cả 4 kỹ năng.",
    parts: [
      {
        partName: "Part 1 · Grammar (25 câu trắc nghiệm 3 đáp án A / B / C)",
        uiFormatVi: "Bấm chọn 1 trong 3 nút A, B, C cho câu đơn hoặc đoạn hội thoại ngắn 2 người.",
        whatAppearsVi:
          "13–15 câu ngữ pháp cốt lõi (Thì hiện tại hoàn thành since/for, Câu điều kiện loại 1–2–3, Mệnh đề quan hệ, Động từ khuyết thiếu might/must have P2) + 10 câu ngữ cảnh giao tiếp tự nhiên.",
        howToAceVi:
          "Tuyệt đối giữ tốc độ ≤ 25 giây/câu (tối đa 10 phút cho toàn bộ 25 câu Grammar) để dành trọn 15 phút còn lại cho phần Từ vựng khó hơn.",
        samplePreview: {
          tag: "Mô phỏng màn hình Grammar Part 1",
          lines: [
            "A: 'Have you seen the new club schedule?'",
            "B: 'Yes, I _______ a member here since last autumn.'",
            "🔘 A. am    ✅ B. have been    🔘 C. was",
          ],
        },
      },
      {
        partName: "Part 2 · Vocabulary (25 câu · Chia làm 5 Task, mỗi Task nối 5 câu với 10 từ)",
        uiFormatVi: "Mỗi dòng có 1 nút Dropdown xổ xuống gồm 10 từ cho sẵn (dư 5 từ gây nhiễu).",
        whatAppearsVi:
          "4 dạng cố định luôn ra: (1) Nối từ cùng nghĩa (buy = purchase), (2) Nối từ với lời giải thích nghĩa, (3) Điền từ vào câu hoàn chỉnh, (4) Ghép cụm từ hay đi cùng nhau (Collocations: heavy rain, make an effort).",
        howToAceVi:
          "Xác định Từ loại (Động từ / Tính từ / Danh từ) trước rồi nối các cặp biết chắc 100% trước để loại dần phương án nhiễu.",
        samplePreview: {
          tag: "Mô phỏng màn hình Vocab Matching (5 chọn 10)",
          lines: [
            "1. to delay or move to a later date  →  [ postpone ▾ ]",
            "2. to help or support someone        →  [ assist   ▾ ]",
            "Word bank (10 từ): postpone · assist · cancel · Borrow · ...",
          ],
        },
      },
    ],
  },
  {
    id: "reading",
    orderLabel: "Bài thi 2/5",
    title: "Reading Official — Đọc hiểu 4 Phần",
    duration: "35 phút",
    itemsCount: "25 câu chia làm 4 Parts tăng dần độ khó",
    b2Cutoff: "Ngưỡng đạt B2 Hội đồng Anh: ≥ 38 / 50 (B1: 26 · C: 46)",
    practiceTarget: "reading",
    whyImportantVi:
      "Đề Reading rất dễ ăn trọn điểm ở Part 1–2–3 nếu biết quy luật móc xích. Đừng sa lầy dịch từng chữ ở bài đọc dài Part 4!",
    parts: [
      {
        partName: "Part 1 · Điền từ vào bức thư ngắn (5 câu · Mức A2 · Làm trong 3 phút)",
        uiFormatVi: "5 ô Dropdown nằm ngay giữa dòng văn bản của một email đời sống.",
        whatAppearsVi: "Chọn 1 trong 3 từ đơn giản phù hợp ngữ cảnh câu trước/sau.",
        howToAceVi: "Phần khởi động lấy trọn 5/5 điểm, giải quyết gọn trong 2–3 phút đầu.",
        samplePreview: {
          tag: "Giao diện Dropdown giữa dòng Email",
          lines: [
            "Hi Sam, Thanks for your message. Can we [ meet ▾ ] outside the library at 6 p.m.?",
          ],
        },
      },
      {
        partName: "Part 2 · Sắp xếp thứ tự 6 câu thành đoạn mạch lạc (2 bài · Mức B1 · 8 phút)",
        uiFormatVi: "Câu số 1 được cố định sẵn; bạn kéo thả / bấm mũi tên xếp 5 câu bị xáo trộn bên dưới.",
        whatAppearsVi: "1 quy trình hướng dẫn (nộp đơn, đăng ký thẻ CLB) hoặc tiểu sử ngắn của 1 nhân vật.",
        howToAceVi:
          "Săn cặp móc xích: 'a/an + Danh từ' luôn đứng trước 'the/this + Danh từ đó'; tên riêng đứng trước 'he/she/they'; 'First' → 'Once that is done / Next' → 'Finally'.",
        samplePreview: {
          tag: "Quy luật móc xích Part 2",
          lines: [
            "1. [Cố định] Welcome to the City Cycling Club registration portal.",
            "2. First, please fill out AN online application form...",
            "3. In THIS form, remember to enter your emergency contact...",
          ],
        },
      },
      {
        partName: "Part 3 · Ghép quan điểm của 4 người A, B, C, D (7 câu · Mức B1+/B2 · 11 phút)",
        uiFormatVi: "Cột trái hiển thị 4 đoạn ý kiến ngắn của Person A, B, C, D; cột phải là 7 câu hỏi chọn Dropdown.",
        whatAppearsVi: "4 người cùng bàn về 1 chủ đề (VD: làm việc từ xa, du lịch xanh) với thái độ khen/chê khác nhau.",
        howToAceVi:
          "Đọc trọn vẹn đoạn của Person A → quét ngay cả 7 câu hỏi xem câu nào khớp ý A thì chọn luôn → xong mới đọc sang Person B. Không bao giờ bị loạn ý giữa 4 người!",
        samplePreview: {
          tag: "Chiến thuật quét từng người Part 3",
          lines: [
            "Who worries about losing team spirit when working from home? → [ Person B ▾ ]",
            "Who prefers commuting early to avoid traffic?               → [ Person D ▾ ]",
          ],
        },
      },
      {
        partName: "Part 4 · Chọn Tiêu đề (Headings) cho bài đọc dài (7 đoạn · Mức B2/C · 13 phút)",
        uiFormatVi: "Ngay trên đầu mỗi đoạn văn có 1 thanh Dropdown chứa 8 tiêu đề (dư 1–2 tiêu đề bẫy).",
        whatAppearsVi: "Bài báo học thuật/khoa học thường thức dài ~700 từ. Kiểm tra khả năng tóm ý chính toàn đoạn.",
        howToAceVi:
          "Cẩn thận BẪY TỪ LẶP: Tiêu đề nào chứa y hệt 1 cụm từ xuất hiện lẻ tẻ trong đoạn thường là BẪY! Tiêu đề đúng luôn dùng từ đồng nghĩa bao quát câu đầu + câu cuối đoạn.",
        samplePreview: {
          tag: "Giao diện Heading đầu đoạn Part 4",
          lines: [
            "Paragraph 1 Heading: [ An unexpected shift in consumer habits ▾ ]",
            "Over the past decade, researchers assumed shoppers only cared about price. Yet...",
          ],
        },
      },
    ],
  },
  {
    id: "listening",
    orderLabel: "Bài thi 3/5",
    title: "Listening Official — Nghe hiểu (Được nghe 2 lần)",
    duration: "~40 phút",
    itemsCount: "25 câu trắc nghiệm 4 đáp án (4 Parts)",
    b2Cutoff: "Ngưỡng B2 thấp nhất: ≥ 34 / 50 · Ngưỡng C: ≥ 42 / 50!",
    practiceTarget: "listening",
    whyImportantVi:
      "MỎ ĐIỂM LỚN NHẤT CỦA APTIS: Mỗi đoạn băng được nghe 2 LẦN và chỉ cần 34/50 đã đạt B2, 42/50 đạt bậc C! Đề nghe có nhiều giọng, chủ đạo là giọng Anh (UK) — hãy luyện thêm cả giọng Úc (AU) và Mỹ (US).",
    parts: [
      {
        partName: "Part 1 · Nghe bắt thông tin thực tế (tin nhắn thoại, giờ tàu, số điện thoại)",
        uiFormatVi: "Nút Play cho phép phát tối đa 2 lượt + 3–4 đáp án trắc nghiệm.",
        whatAppearsVi: "Hội thoại ngắn đời thường hỏi giờ hẹn, giá vé, địa điểm gặp mặt.",
        howToAceVi:
          "Luôn coi chừng câu đổi ý phút chót: 'We planned to meet at 6:30, BUT due to the rain let's make it 7:15'.",
        samplePreview: {
          tag: "Cấu trúc bẫy đổi ý Part 1",
          lines: [
            "🔊 Lượt 1: Nghe bối cảnh & loại 2 đáp án sai rõ.",
            "🔊 Lượt 2: Chốt thông tin xuất hiện SAU từ 'but / actually / instead'.",
          ],
        },
      },
      {
        partName: "Part 2 & Part 3 · Độc thoại khớp thông tin & Hội thoại Nam – Nữ phân vai quan điểm",
        uiFormatVi: "Ghép người nói hoặc xác định câu phát biểu thuộc về Man, Woman hay Both (Cả hai).",
        whatAppearsVi: "Hai đồng nghiệp/sinh viên thảo luận kế hoạch dự án, khóa học hoặc chuyến đi.",
        howToAceVi:
          "Ở Part 3, nghe kỹ câu phản hồi của người thứ hai: 'Fair point' / 'I couldn't agree more' / 'You're right about that' ⇒ Chọn BOTH!",
        samplePreview: {
          tag: "Nhận diện đáp án BOTH ở Part 3",
          lines: [
            "Woman: 'We ought to cut printing expenses first.'",
            "Man:   'Fair point—digital handouts make much more sense.'  ⇒  Đáp án: BOTH",
          ],
        },
      },
      {
        partName: "Part 4 · 2 Bài độc thoại dài suy luận thái độ & hàm ý (Mức B2/C)",
        uiFormatVi: "1 đoạn băng dài đi kèm 2 câu hỏi suy luận thái độ người nói.",
        whatAppearsVi: "Bài chia sẻ của chuyên gia, nhà văn hoặc nhân viên đánh giá trải nghiệm công việc.",
        howToAceVi: "Lượt 1 tập trung trả lời Câu 1 (nửa đầu băng), lượt 2 tập trung kiểm chứng Câu 2 (nửa cuối băng).",
        samplePreview: {
          tag: "Chiến thuật tách câu ở Part 4",
          lines: [
            "Q1 (Nửa đầu băng): What surprised the speaker most initially?",
            "Q2 (Nửa cuối băng): What advice does she give to newcomers?",
          ],
        },
      },
    ],
  },
  {
    id: "writing",
    orderLabel: "Bài thi 4/5",
    title: "Writing Club — 4 Phần Xuyên Suốt 1 Câu Lạc Bộ",
    duration: "50 phút",
    itemsCount: "4 Parts liên kết trong cùng 1 kịch bản Câu lạc bộ (Photography / Travel / Fitness / Book Club...)",
    b2Cutoff: "Ngưỡng đạt B2 Hội đồng Anh: ≥ 40 / 50 (Part 4 chiếm trọng số B2 lớn nhất!)",
    practiceTarget: "writing",
    whyImportantVi:
      "Đề Writing của Aptis dễ đoán cấu trúc nhất trong mọi chứng chỉ quốc tế vì 100% xoay quanh việc bạn gia nhập 1 CLB và phản hồi 1 thông báo thay đổi của CLB đó!",
    parts: [
      {
        partName: "Part 1 (3p) & Part 2 (7p) · Điền đơn gia nhập CLB",
        uiFormatVi: "5 ô trả lời ngắn (1–5 từ/ô) + 1 ô đoạn văn ngắn (20–30 từ).",
        whatAppearsVi: "Sở thích, nghề nghiệp (P1) và nêu lý do bạn muốn tham gia CLB (P2).",
        howToAceVi: "Làm gọn trong tổng cộng 8–10 phút đầu, viết hoa đầu câu và chấm câu sạch sẽ.",
        samplePreview: {
          tag: "Mẫu Part 2 (25 từ · 3 phút)",
          lines: [
            "Why do you want to join our club? (20–30 words)",
            "→ 'I am eager to join the club to sharpen my photography skills, exchange creative ideas with fellow enthusiasts, and explore scenic spots every weekend.'",
          ],
        },
      },
      {
        partName: "Part 3 (12p) · Trả lời 3 tin nhắn trong Phòng Chat CLB (30–40 từ / câu)",
        uiFormatVi: "3 khung chat trực tuyến của hội viên khác hỏi kinh nghiệm/ý kiến của bạn.",
        whatAppearsVi: "3 câu hỏi giao tiếp bán trang trọng (giọng thân thiện, tự nhiên, lịch sự).",
        howToAceVi: "Mỗi ô viết đúng 2–3 câu gãy gọn (32–38 từ), có từ nối 'Actually,', 'Besides,', 'In my experience,'.",
        samplePreview: {
          tag: "Mẫu 1 ô Chat Part 3 (~35 từ)",
          lines: [
            "Sam: 'Hi! How did you hear about our club?'",
            "→ 'Hi Sam! Actually, a close colleague recommended your club after attending last month's exhibition. Once I browsed your vibrant online gallery, I signed up straight away!'",
          ],
        },
      },
      {
        partName: "Part 4 (28p) · CẶP EMAIL ĐỐI LẬP GIỌNG VĂN (Quyết định điểm B2!)",
        uiFormatVi: "CLB gửi 1 thông báo bất lợi (tăng phí / dời lịch / hủy chuyến). Bạn viết 2 email liên tiếp.",
        whatAppearsVi:
          "4.1 Email cho Bạn thân cùng CLB (~50 từ) + 4.2 Email cho Quản lý/Chủ tịch CLB (120–150 từ).",
        howToAceVi:
          "Phải tạo độ tương phản 180 độ: Email 1 dùng 'Hi..., I'm pretty disappointed, What do you reckon?'; Email 2 dùng 'Dear Sir or Madam, I am writing with regard to..., I would be grateful if you could..., Yours faithfully,'.",
        samplePreview: {
          tag: "Độ tương phản ăn điểm 40+/50 ở Part 4",
          lines: [
            "Email 1 (Bạn thân · 50 từ):  Có viết tắt (I'm, don't) + từ thân mật (gutted, reckon, catch up).",
            "Email 2 (Quản lý · 140 từ): CẤM viết tắt + cấu trúc trang trọng (with regard to / grateful if).",
          ],
        },
      },
    ],
  },
  {
    id: "speaking",
    orderLabel: "Bài thi 5/5",
    title: "Speaking Auto-Beep — Thi Nói Trên Tai Nghe Máy Tính",
    duration: "12 phút",
    itemsCount: "4 Parts · Máy tự đọc đề → Phát tiếng BÍP → Tự thu âm liên hoàn",
    b2Cutoff: "Ngưỡng đạt B2: ≥ 41 / 50 (Dù đạt 38–40 B1+ nhưng Nghe/Đọc/Viết cao vẫn đỗ Overall B2!)",
    practiceTarget: "speaking",
    whyImportantVi:
      "Giọng máy đọc đề 100% là giọng Anh chuẩn (UK) của Hội đồng Anh; bạn đeo tai nghe nói với máy tính cùng nhiều thí sinh trong phòng. Bí quyết vàng là chia giây lấp kín thanh thời gian, không bỏ lặng mic quá 3 giây!",
    parts: [
      {
        partName: "Part 1 · 3 Câu hỏi cá nhân (30 giây / câu · Không có thời gian chuẩn bị)",
        uiFormatVi: "Nghe câu hỏi + Tiếng Bíp → Thanh đếm ngược 30s chạy ngay.",
        whatAppearsVi: "Sở thích, thói quen cuối tuần, nơi sống, thời tiết, gia đình, công việc.",
        howToAceVi: "Áp dụng công thức 3 câu = 30s: Trả lời trực tiếp → Giải thích (Because...) → Ví dụ ngắn (For instance, last Sunday I...).",
        samplePreview: {
          tag: "Nhịp 30 giây Part 1",
          lines: [
            "0–8s:  Trả lời thẳng + Paraphrase đề",
            "8–20s: Lý do (The main reason is that...)",
            "20–30s: Ví dụ thật (For example, whenever I have free time...)",
          ],
        },
      },
      {
        partName: "Part 2 · Tả 1 Bức tranh + 2 Câu mở rộng (45 giây × 3 câu)",
        uiFormatVi: "1 bức ảnh màu hiện trên màn hình cho Câu 1 (45s), sau đó máy tự hỏi tiếp Câu 2 (45s) & Câu 3 (45s).",
        whatAppearsVi: "Ảnh đời sống (quán cà phê, gia đình nấu ăn, chợ, văn phòng, phương tiện giao thông).",
        howToAceVi: "Đi đúng 4 tầng: Tổng quan (8s) → Tiền cảnh + V-ing (15s) → Hậu cảnh (10s) → Phỏng đoán cảm xúc B2 (12s).",
        samplePreview: {
          tag: "4 Tầng tả tranh 45s",
          lines: [
            "This picture shows... → In the foreground, they are V-ing...",
            "→ In the background, there is... → Judging from their expressions, they seem...",
          ],
        },
      },
      {
        partName: "Part 3 · So sánh 2 Bức tranh đối lập + 2 Câu hỏi (45 giây × 3 câu)",
        uiFormatVi: "2 bức ảnh đặt cạnh nhau trên màn hình (Picture A & Picture B).",
        whatAppearsVi: "2 cách học, 2 nơi làm việc, 2 kiểu mua sắm hoặc du lịch trái ngược nhau.",
        howToAceVi: "Tuyệt đối KHÔNG tả lẻ từng bức từ đầu tới cuối! Phải đan chéo bằng 'Both pictures illustrate...', 'While Picture A shows..., Picture B depicts...'.",
        samplePreview: {
          tag: "Đan chéo 2 tranh ăn điểm B2",
          lines: [
            "Both pictures illustrate different ways of learning.",
            "In Picture A, students interact face-to-face, WHEREAS Picture B shows solitary online study.",
          ],
        },
      },
      {
        partName: "Part 4 · Lượt nói dài B2 về trải nghiệm trừu tượng (1 phút nháp + 2 phút nói)",
        uiFormatVi: "3 câu hỏi hiện cùng lúc trên màn hình; có 60 giây ghi nháp trên giấy rồi nói liên tục 120 giây.",
        whatAppearsVi: "Kể về 1 thử thách đã vượt qua / 1 quyết định quan trọng + cảm xúc + bài học rút ra.",
        howToAceVi:
          "Trong 60s nháp: chia giấy làm 3 dòng, mỗi dòng chỉ viết 3 từ khóa tiếng Anh. Lúc nói 120s: chia đều 40 giây cho mỗi câu hỏi, dùng từ chuyển đoạn 'Moving on to how I felt...'.",
        samplePreview: {
          tag: "Phân bổ đồng hồ 120 giây Part 4",
          lines: [
            "0:00–0:40 (Câu 1): To begin with, a memorable challenge I faced was...",
            "0:40–1:20 (Câu 2): Moving on to how I felt at the time, I was initially overwhelmed...",
            "1:20–2:00 (Câu 3): Looking back, this experience taught me that...",
          ],
        },
      },
    ],
  },
];

const QUICK_TEMPLATES = [
  {
    id: "tpl-email-informal",
    badge: "Writing Part 4.1 · Bạn thân (~50 từ)",
    title: "Khung Email Thân mật (Có viết tắt & Phrasal Verbs)",
    text: `Hi Alex,\nHave you heard the news about the club's sudden schedule change? Honestly, I'm pretty disappointed because the new timing clashes with our weekday work! What do you reckon we should do—accept it or ask for a fee refund? Let's catch up tonight!\nBest,\nDuy`,
  },
  {
    id: "tpl-email-formal",
    badge: "Writing Part 4.2 · Quản lý CLB (135 từ)",
    title: "Khung Email Trang trọng (Cấm viết tắt · Ăn điểm 40+/50)",
    text: `Dear Sir or Madam,\n\nI am writing on behalf of several club members with regard to your recent announcement concerning the upcoming schedule and membership fee adjustment.\n\nWhile I fully understand the operational reasons behind this decision, many full-time working members find the sudden change rather inconvenient. Specifically, weekday afternoon sessions prevent regular members from participating actively.\n\nTherefore, I would be grateful if you could consider keeping at least one weekend workshop per month. Alternatively, members who are unable to attend should be granted a partial fee reduction.\n\nI hope you will take these suggestions into consideration, and I look forward to hearing from you soon.\n\nYours faithfully,\nTruong Hoang Duy`,
  },
  {
    id: "tpl-speaking-p2",
    badge: "Speaking Part 2 · Tả 1 Bức tranh (45 giây)",
    title: "Khung 4 Tầng Tả Tranh Không Chết Mic",
    text: `This photograph captures a lively scene of people collaborating in a modern workspace. In the foreground, I can clearly see two young colleagues sitting at a wooden table and pointing at charts on a laptop screen. In the background, natural daylight streams through a large window near indoor plants. Judging from their enthusiastic expressions, they seem deeply focused—perhaps preparing for an important presentation.`,
  },
  {
    id: "tpl-speaking-p3",
    badge: "Speaking Part 3 · So sánh 2 Bức tranh (45 giây)",
    title: "Khung Đan Chéo Đối Lập 2 Tranh Chuẩn B2",
    text: `Both pictures illustrate different environments for studying and acquiring new knowledge. In the first picture, university students are interacting face-to-face in a bright lecture hall, whereas the second picture depicts an individual studying independently online at home with headphones. While classroom learning offers lively discussion, home study provides far greater flexibility. Personally, I prefer a combination of both.`,
  },
];

export function ExamGuideView({
  activeExam,
  initialDocTarget,
  onOpenSkill,
  onOpenExamRoom,
  onOpenReview,
}: ExamGuideViewProps) {
  const [section, setSection] = useState<GuideSection>(
    initialDocTarget ? "grammar_docs" : "formats"
  );
  const [paperFilter, setPaperFilter] = useState<ExamPaperFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speechState, setSpeechState] = useState<SpeechRuntimeState>({
    status: "idle",
    activeText: null,
    accent: null,
  });

  useEffect(() => {
    if (initialDocTarget) setSection("grammar_docs");
  }, [initialDocTarget]);

  useEffect(() => subscribeSpeechState(setSpeechState), []);

  useEffect(() => {
    if (section === "templates") {
      void preloadNeuralSpeech(
        QUICK_TEMPLATES.map((t) => t.text),
        { accent: getSavedAccentMode(), gender: "female" }
      );
    }
  }, [section]);

  const visiblePapers =
    paperFilter === "all"
      ? APTIS_BLUEPRINTS
      : APTIS_BLUEPRINTS.filter((p) => p.id === paperFilter);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="thin-scroll h-full overflow-y-auto px-3.5 pt-4 pb-20 sm:px-6 sm:py-5 md:pb-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* =====================================================================
            HERO BANNER CẨM NANG ĐỀ THI & LỘ TRÌNH HỌC (/huong-dan)
           ===================================================================== */}
        <section className="card-elevated relative overflow-hidden rounded-2xl">
          <div className="grid grid-cols-1 items-center gap-4 p-5 sm:p-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <BrandLogo size="md" showTagline />
                <Badge tone="dark">
                  <IconCompass className="h-3.5 w-3.5" />
                  <span>CẨM NANG THI & PHƯƠNG PHÁP HỌC</span>
                </Badge>
                <Badge tone="accent" className="font-mono-num">
                  /huong-dan
                </Badge>
              </div>

              <h1 className="text-[20px] font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-[24px]">
                Toàn Bộ Dạng Bài Sẽ Ra & Cách Học 120 Phút/Ngày Đạt {activeExam.targetLabel}
              </h1>

              <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                Nắm rõ 100% giao diện câu hỏi của Hội đồng Anh trước khi bước vào phòng máy, kết hợp học đa giác quan qua <strong>Hình ảnh điểm chạm B2 + Video mô phỏng + Lộ trình Sáng 35p · Chiều 45p · Tối 40p</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={<IconVideo />}
                  onClick={() => onOpenSkill("video")}
                >
                  Mở Phòng học Video & Tranh B2
                </Button>
                <Button
                  variant="soft"
                  size="md"
                  leftIcon={<IconAward />}
                  onClick={onOpenExamRoom}
                >
                  Vào Phòng thi thử 5 kỹ năng
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <img
                src="/images/aptis/study-hero.svg"
                alt="Study Roadmap Banner"
                className="h-44 w-full rounded-xl border border-[var(--border-hairline)] object-cover shadow-sm sm:h-48"
              />
            </div>
          </div>

          {/* Thanh chuyển 4 chuyên mục chính của trang /huong-dan */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-5 py-3">
            <SegmentedControl
              value={section}
              onChange={setSection}
              items={[
                { id: "grammar_docs", label: "📚 Tài liệu Ngữ pháp & Cấu trúc" },
                { id: "formats", label: "📋 Các dạng bài sẽ ra (5 Bài thi)" },
                { id: "schedule", label: "⏰ Nhịp học Luyện đề & Ôn bài" },
                { id: "templates", label: "⚡ Khung mẫu & Tranh B2 tương tác" },
              ]}
            />
          </div>
        </section>

        {/* =====================================================================
            MỤC 0: KHO TÀI LIỆU NGỮ PHÁP & CẤU TRÚC BIÊN SOẠN SẴN (G01–G11)
           ===================================================================== */}
        {section === "grammar_docs" && (
          <GrammarHandbookSection
            initialTarget={initialDocTarget}
            onPracticeGrammar={() => onOpenSkill("grammar")}
          />
        )}

        {/* =====================================================================
            MỤC 1: CHI TIẾT TẤT CẢ CÁC DẠNG BÀI SẼ RA TRONG PHÒNG THI
           ===================================================================== */}
        {section === "formats" && (
          <div className="space-y-4">
            {/* Bảng tóm tắt ngưỡng điểm chiến thuật */}
            <div className="card-elevated rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--ink-primary)]">
                    Bản đồ ngưỡng điểm B2 Hội đồng Anh (Hiểu luật để phân bổ sức thông minh)
                  </h2>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Mỗi kỹ năng chấm trên thang 0–50, nhưng ngưỡng đạt B2 khác nhau rõ rệt:
                  </p>
                </div>

                <SegmentedControl
                  size="sm"
                  value={paperFilter}
                  onChange={setPaperFilter}
                  items={[
                    { id: "all", label: "Tất cả (5)" },
                    { id: "core", label: "Core" },
                    { id: "reading", label: "Reading" },
                    { id: "listening", label: "Listening" },
                    { id: "writing", label: "Writing" },
                    { id: "speaking", label: "Speaking" },
                  ]}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  { name: "Core (25p)", cut: "Mục tiêu ≥ 38/50", note: "Chỉ xét khi kỹ năng sát ngưỡng" },
                  { name: "Listening (2 lượt)", cut: "B2 ≥ 34 · C ≥ 42", note: "Mỏ điểm dễ nhất!" },
                  { name: "Reading (35p)", cut: "B2 ≥ 38/50", note: "Ăn chắc P1–P2–P3" },
                  { name: "Writing (50p)", cut: "B2 ≥ 40/50", note: "1 kịch bản CLB cố định" },
                  { name: "Speaking (12p)", cut: "B2 ≥ 41/50", note: "Lấp kín đồng hồ thu âm" },
                ].map((it) => (
                  <div
                    key={it.name}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-2.5"
                  >
                    <div className="text-[11.5px] font-bold text-[var(--ink-secondary)]">
                      {it.name}
                    </div>
                    <div className="font-mono-num mt-0.5 text-[13px] font-extrabold text-[var(--accent)]">
                      {it.cut}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[var(--ink-muted)]">{it.note}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Danh sách chi tiết từng bài thi & từng Part */}
            {visiblePapers.map((paper) => (
              <section key={paper.id} className="card-elevated overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-5 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="dark">{paper.orderLabel}</Badge>
                      <Badge tone="neutral">
                        <IconClock className="h-3 w-3" />
                        <span>{paper.duration}</span>
                      </Badge>
                      <Badge tone="accent">{paper.b2Cutoff}</Badge>
                    </div>
                    <h2 className="mt-1.5 text-[17px] font-bold text-[var(--ink-primary)]">
                      {paper.title}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                      {paper.itemsCount}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<IconPlay />}
                      onClick={() => onOpenSkill(paper.practiceTarget)}
                    >
                      Luyện dạng này
                    </Button>
                    <Button variant="secondary" size="sm" onClick={onOpenExamRoom}>
                      Thi thử
                    </Button>
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-4 rounded-xl border border-amber-500/30 bg-[var(--gold-soft)]/60 px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--ink-primary)]">
                    ★ <strong>Vai trò chiến thuật:</strong> {paper.whyImportantVi}
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {paper.parts.map((pt) => (
                      <div
                        key={pt.partName}
                        className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                      >
                        <div className="space-y-2">
                          <h3 className="text-[14px] font-bold text-[var(--ink-primary)]">
                            {pt.partName}
                          </h3>
                          <div className="text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                            <p>
                              <strong className="text-[var(--ink-primary)]">
                                🖥 Giao diện máy thi:
                              </strong>{" "}
                              {pt.uiFormatVi}
                            </p>
                            <p className="mt-1">
                              <strong className="text-[var(--ink-primary)]">
                                📌 Nội dung sẽ ra:
                              </strong>{" "}
                              {pt.whatAppearsVi}
                            </p>
                            <p className="mt-1 text-[var(--success)]">
                              <strong>⚡ Cách giải ăn điểm:</strong> {pt.howToAceVi}
                            </p>
                          </div>
                        </div>

                        {/* Hộp mô phỏng giao diện thu nhỏ */}
                        <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                          <div className="text-[10px] font-bold tracking-wider text-[var(--accent)] uppercase">
                            {pt.samplePreview.tag}
                          </div>
                          <div className="font-mono-num mt-1 space-y-0.5 text-[11.5px] text-[var(--ink-primary)]">
                            {pt.samplePreview.lines.map((line) => (
                              <div key={line} className="truncate">
                                {line}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}

        {/* =====================================================================
            MỤC 2: PHƯƠNG PHÁP HỌC CHUYÊN SÂU 120 PHÚT/NGÀY (SÁNG · CHIỀU · TỐI)
           ===================================================================== */}
        {section === "schedule" && (
          <div className="space-y-4">
            <div className="card-elevated rounded-2xl p-5">
              <h2 className="text-[17px] font-bold text-[var(--ink-primary)]">
                Lộ trình Nâng Cấp 120 Phút/Ngày — Chia 3 Nhịp Sinh Học Sáng · Chiều · Tối
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                Khi nâng tổng quỹ thời gian lên <strong>2 tiếng/ngày</strong>, tuyệt đối không dồn học 1 mạch 120 phút buổi tối (não sẽ bão hòa sau phút 45). Chia thành <strong>Sáng 35p · Chiều 45p · Tối 40p</strong> giúp bạn có 3 đỉnh tập trung độc lập mỗi ngày:
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
                <div className="rounded-2xl border border-amber-500/30 bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center gap-2 text-[var(--gold)]">
                    <IconSunrise />
                    <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                      Buổi Sáng · 35 phút
                    </span>
                  </div>
                  <div className="mt-1 text-[11.5px] font-semibold text-[var(--gold)]">
                    06:30 – 08:30 · Trí nhớ nạp mới cực đại
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                    <li>
                      • <strong>10p đầu:</strong> Xem 1 bài trong <em>Phòng học Video B2</em> để nạp cụm từ qua hình ảnh & giọng UK.
                    </li>
                    <li>
                      • <strong>25p sau (Ngày Lẻ):</strong> Giải 2 Task <em>Vocab Matching 5-10</em> + 15 câu <em>Core Grammar A/B/C</em>.
                    </li>
                    <li>
                      • <strong>25p sau (Ngày Chẵn):</strong> Giải 2 băng <em>Listening khóa 2 lượt</em> + Chép từ khóa <em>Keyword Cloze</em>.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-indigo-500/30 bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center gap-2 text-[var(--accent)]">
                    <IconAfternoon />
                    <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                      Buổi Chiều · 45 phút
                    </span>
                  </div>
                  <div className="mt-1 text-[11.5px] font-semibold text-[var(--accent)]">
                    13:00 – 17:30 · Tư duy phân tích văn bản sâu
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                    <li>
                      • <strong>Ngày Lẻ (Đọc sâu 45p):</strong> Làm trọn bộ <em>Reading Part 2, Part 3 & Part 4</em> + Bôi đen lưu 5 cụm học thuật vào kho FSRS + Đọc lại lần 2 ẩn từ.
                    </li>
                    <li>
                      • <strong>Ngày Chẵn (Viết CLB 45p):</strong> Viết trọn vẹn 1 đề <em>Writing Club 4 Parts</em> (Part 1 → Part 4 cặp Email 50w + 140w) gửi Antigravity chấm chi tiết.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-violet-500/30 bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
                    <IconMoon />
                    <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                      Buổi Tối · 40 phút
                    </span>
                  </div>
                  <div className="mt-1 text-[11.5px] font-semibold text-violet-600 dark:text-violet-400">
                    20:00 – 22:30 · Mở mic phản xạ & Khóa trí nhớ ngủ
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                    <li>
                      • <strong>10p đầu:</strong> Chạm các điểm nóng trên <em>Tranh B2</em> để đọc to cụm tả tiền cảnh/hậu cảnh.
                    </li>
                    <li>
                      • <strong>18p giữa:</strong> Thu âm <em>Speaking 45s / 120s</em> + Nhại <em>Shadowing 0.85x → 1.0x</em>.
                    </li>
                    <li>
                      • <strong>12p cuối trước khi ngủ:</strong> Quét sạch <strong>100% thẻ FSRS đến hạn về 0</strong>.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-3.5 text-[12.5px]">
                <span>
                  💡 <strong>Linh hoạt 3 cấp độ ngay trên trang Hôm nay:</strong> Bạn có thể gạt nút chọn <strong>Tăng tốc (120p)</strong> · <strong>Chuẩn (90p)</strong> · hoặc <strong>Giữ lửa ngày bận (45p)</strong> tùy lịch làm việc từng ngày!
                </span>
                <Button variant="primary" size="sm" onClick={onOpenReview}>
                  Kiểm tra Kho thẻ FSRS →
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            MỤC 3: KHUNG MẪU B2 COPY / NGHE 1 CHẠM & TRANH MẪU TƯƠNG TÁC
           ===================================================================== */}
        {section === "templates" && (
          <div className="space-y-4">
            <div className="card-elevated rounded-2xl p-5">
              <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
                Thực hành trực tiếp: Chạm vào số 1–4 trên bức ảnh thật để xem & nghe câu mẫu B2
              </h2>
              <p className="mb-3 text-[12.5px] text-[var(--ink-muted)]">
                Đây chính là cách bạn nhìn một bức ảnh bất kỳ trong phòng thi Speaking Part 2 & Part 3:
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <AptisPhotoScene
                  scene={{
                    id: "cafe-teamwork",
                    label: "Speaking Part 2 · Tả 1 Bức tranh (45s)",
                    captionVi: "Chạm các nút số trên ảnh để nghe 4 tầng mô tả chuẩn UK.",
                  }}
                />
                <AptisPhotoScene
                  scene={{
                    id: "lecture-hall",
                    label: "Speaking Part 3 · So sánh Tranh A vs Tranh B",
                    captionVi: "Chạm nút số để lấy cụm từ nối đối lập 'whereas / in contrast'.",
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {QUICK_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="card-elevated flex flex-col justify-between rounded-2xl p-4"
                >
                  <div>
                    <Badge tone="accent">{tpl.badge}</Badge>
                    <h3 className="mt-2 text-[14.5px] font-bold text-[var(--ink-primary)]">
                      {tpl.title}
                    </h3>
                    <pre className="mt-2.5 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-sans text-[12.5px] leading-relaxed whitespace-pre-wrap text-[var(--ink-primary)]">
                      {tpl.text}
                    </pre>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                    {(() => {
                      const isThisPlaying =
                        speechState.status === "playing" &&
                        speechState.activeText === tpl.text.trim();
                      const isThisLoading =
                        speechState.status === "loading" &&
                        speechState.activeText === tpl.text.trim();
                      return (
                        <Button
                          variant={isThisPlaying ? "dark" : "secondary"}
                          size="xs"
                          leftIcon={isThisPlaying ? <IconStop /> : <IconVolume />}
                          onClick={() =>
                            void playNeuralSpeech(tpl.text, {
                              accent: getSavedAccentMode(),
                              gender: "female",
                              toggleIfSame: true,
                            })
                          }
                        >
                          {isThisLoading
                            ? "Đang nạp âm..."
                            : isThisPlaying
                              ? "Đang đọc · Dừng"
                              : "Nghe đọc mẫu"}
                        </Button>
                      );
                    })()}
                    <Button
                      variant={copiedId === tpl.id ? "success" : "soft"}
                      size="xs"
                      leftIcon={copiedId === tpl.id ? <IconCheck /> : <IconCopy />}
                      onClick={() => void handleCopy(tpl.id, tpl.text)}
                    >
                      {copiedId === tpl.id ? "Đã copy!" : "Copy khung này"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
