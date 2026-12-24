import type { GrammarCode } from "../types/vstep";

export interface GrammarTopicExample {
  wrong?: string;
  right: string;
  noteVi: string;
}

export interface GrammarTopicDoc {
  id: string;
  code: GrammarCode;
  titleVi: string;
  shortBadgeVi: string;
  formula: string;
  signals: string[];
  summaryVi: string;
  examples: GrammarTopicExample[];
  examTrapVi: string;
}

export interface GrammarCategoryDoc {
  code: GrammarCode;
  nameVi: string;
  taglineVi: string;
  examFrequencyVi: string;
  quickRuleVi: string;
  topics: GrammarTopicDoc[];
}

export const GRAMMAR_DOCS: GrammarCategoryDoc[] = [
  {
    code: "G01",
    nameVi: "Hệ thống Thì động từ & Trợ động từ",
    taglineVi: "Nền tảng chiếm 25–30% số câu Core Grammar và quyết định điểm ngữ pháp Writing/Speaking.",
    examFrequencyVi: "Rất cao · Luôn có 5–7 câu trong đề Core + kiểm tra xuyên suốt Writing & Speaking",
    quickRuleVi:
      "Tìm mốc thời gian trước khi nhìn đáp án: Mốc đã đóng (yesterday/ago/in 2020) → V2; Kéo dài tới nay (since/for/so far/yet) → have/has V3; Xảy ra trước một mốc quá khứ khác (by the time/before + V2) → had V3.",
    topics: [
      {
        id: "G01-present-perfect",
        code: "G01",
        titleVi: "Hiện tại hoàn thành & HTHT Tiếp diễn (since / for / yet / recently)",
        shortBadgeVi: "Thì Hiện tại hoàn thành",
        formula: "S + have/has + V3/ed   |   S + have/has + been + V-ing",
        signals: [
          "since + mốc quá khứ (since 2021, since last autumn, since I moved here)",
          "for + khoảng thời gian (for nearly four years, for ages)",
          "already, just, yet (cuối câu phủ định/nghi vấn), so far, recently, lately",
          "How long have you...?",
        ],
        summaryVi:
          "Dùng cho hành động/trạng thái bắt đầu trong quá khứ nhưng VẪN CÒN kéo dài tới hiện tại, hoặc vừa xảy ra để lại kết quả ở hiện tại. Khi muốn nhấn mạnh tính liên tục suốt một khoảng thời gian (work, wait, live, study), ưu tiên dùng have/has been + V-ing.",
        examples: [
          {
            wrong: "I am a member of this cycling club since last autumn.",
            right: "I have been a member of this cycling club since last autumn.",
            noteVi: "Có 'since + mốc thời gian' tuyệt đối không dùng Hiện tại đơn (am/work).",
          },
          {
            right: "How long have you worked here? — I have been working here for four years.",
            noteVi: "Câu hỏi 'How long' đi với 'for + khoảng thời gian' luôn chia nhóm Hoàn thành.",
          },
        ],
        examTrapVi:
          "Bẫy hay gặp nhất: mệnh đề sau 'since' chia Quá khứ đơn (since I joined), nhưng mệnh đề chính PHẢI chia Hiện tại hoàn thành (I have made many friends).",
      },
      {
        id: "G01-past-vs-pp",
        code: "G01",
        titleVi: "Quá khứ đơn vs Quá khứ tiếp diễn (Hành động đang diễn ra thì hành động khác xen vào)",
        shortBadgeVi: "Quá khứ đơn & Tiếp diễn",
        formula: "Quá khứ đơn: S + V2/ed   |   Xen ngang: While/When S + was/were + V-ing, S + V2/ed",
        signals: [
          "yesterday, last week/month/year, two days ago, in 2019",
          "when / while (1 việc đang diễn ra nền, 1 việc ngắn cắt ngang)",
          "at 8 p.m. last night (giờ cụ thể trong quá khứ → was/were V-ing)",
        ],
        summaryVi:
          "Khi thời gian đã kết thúc hoàn toàn trong quá khứ (last month, yesterday, two years ago), bắt buộc dùng Quá khứ đơn (V2/ed). Nếu có 2 hành động: hành động dài làm nền chia was/were + V-ing, hành động ngắn cắt ngang chia V2/ed.",
        examples: [
          {
            wrong: "Last month, the club has increased the membership fee.",
            right: "Last month, the club increased the membership fee.",
            noteVi: "'Last month' là mốc đã khép lại → không được dùng 'has increased'.",
          },
          {
            right: "While I was walking through the market, I bumped into an old colleague.",
            noteVi: "Đang đi bộ (was walking - nền dài) thì tình cờ gặp (bumped - xen ngang).",
          },
        ],
        examTrapVi:
          "Đừng nhầm 'for 3 years' ở quá khứ đã chấm dứt (He lived in Leeds for 3 years before moving to York → V2) với việc vẫn đang sống ở đó (has lived).",
      },
      {
        id: "G01-past-perfect",
        code: "G01",
        titleVi: "Quá khứ hoàn thành (By the time / Before / After — Tiền quá khứ)",
        shortBadgeVi: "Thì Quá khứ hoàn thành",
        formula: "By the time / Before + S + V2/ed,  S + had + V3/ed",
        signals: [
          "By the time + S + V2/ed (Tính đến lúc ai đó đến/làm gì...)",
          "Before + S + V2/ed, S + had + V3",
          "After + S + had + V3, S + V2/ed",
          "realised / noticed / told me that + S + had + V3 (lùi thì)",
        ],
        summaryVi:
          "Khi có 2 việc cùng xảy ra trong quá khứ, việc nào xảy ra TRƯỚC chia Quá khứ hoàn thành (had + V3/ed), việc xảy ra SAU chia Quá khứ đơn (V2/ed).",
        examples: [
          {
            wrong: "By the time we arrived at the cinema, the film has already started.",
            right: "By the time we arrived at the cinema, the film had already started.",
            noteVi: "Phim chiếu trước lúc chúng tôi tới (arrived là quá khứ) → phải lùi về had started.",
          },
          {
            right: "I couldn't get into the studio because I had forgotten my confirmation code.",
            noteVi: "Quên mã (had forgotten) xảy ra trước việc không vào được (couldn't).",
          },
        ],
        examTrapVi:
          "Đáp án nhiễu luôn gài 'has + V3' và 'was + V3'. Hễ vế kia là V2/ed (arrived/reached), hãy loại ngay 'has'!",
      },
      {
        id: "G01-modal-perfect",
        code: "G01",
        titleVi: "Động từ khuyết thiếu hoàn thành (should / must / might / can't + have V3)",
        shortBadgeVi: "Modal + have + V3",
        formula: "should(n't) / must / might / could / can't + have + V3/ed",
        signals: [
          "Tiếc nuối/trách nhẹ chuyện đã qua: should have + V3 (lẽ ra nên làm)",
          "Suy đoán chắc chắn ~95% chuyện đã qua: must have + V3 (ắt hẳn đã) / can't have + V3 (không thể nào đã)",
          "Suy đoán có khả năng ~50%: might / may / could have + V3 (có lẽ đã)",
        ],
        summaryVi:
          "Modal thường (should book / must be) nói về hiện tại hoặc tương lai. Khi câu có ngữ cảnh ĐÃ XẢY RA RỒI (chiếc tàu đã chạy mất, hôm qua mất chìa khóa...), bắt buộc dùng Modal + have + V3/ed.",
        examples: [
          {
            wrong: "The train left five minutes ago! We really should book an earlier taxi.",
            right: "The train left five minutes ago! We really should have booked an earlier taxi.",
            noteVi: "Tàu đã rời ga rồi ('left') → tiếc nuối chuyện quá khứ dùng 'should have booked'.",
          },
          {
            right: "She isn't answering her phone—she must have left it in the locker.",
            noteVi: "Suy luận hợp lý về sự việc đã xảy ra: 'ắt hẳn cô ấy đã để quên trong tủ'.",
          },
        ],
        examTrapVi:
          "Tuyệt đối không dùng 'mustn't have V3' để suy đoán phủ định quá khứ — phải dùng 'can't have V3' hoặc 'couldn't have V3'!",
      },
      {
        id: "G01-question-tags",
        code: "G01",
        titleVi: "Câu hỏi đuôi (Question Tags) & Dự định Tương lai (will / be going to / By next...)",
        shortBadgeVi: "Câu hỏi đuôi & Tương lai",
        formula: "Khẳng định (+), trợ động từ phủ định (-)?  |  Phủ định (-), trợ động từ khẳng định (+)?",
        signals: [
          "Dấu phẩy cuối câu + '_______?' (haven't you / did she / aren't I / shall we)",
          "By + mốc tương lai (By next Friday / By 2028) → will have + V3 (Tương lai hoàn thành)",
          "Lịch tàu xe cố định → Hiện tại đơn (departs at 7); Kế hoạch đã định → be going to / V-ing",
        ],
        summaryVi:
          "Câu hỏi đuôi luôn NGƯỢC DẤU và CÙNG TRỢ ĐỘNG TỪ với mệnh đề chính. Lưu ý các trường hợp đặc biệt: 'I am..., aren't I?'; 'Let's..., shall we?'; mệnh đề có 'never / hardly / seldom / rarely' tính là phủ định nên đuôi phải khẳng định!",
        examples: [
          {
            wrong: "You haven't received the new membership card yet, haven't you?",
            right: "You haven't received the new membership card yet, have you?",
            noteVi: "Vế trước phủ định (haven't) → phần đuôi khẳng định cùng trợ động từ (have you).",
          },
          {
            right: "By next June, they will have completed the new sports facility.",
            noteVi: "'By + mốc tương lai' → Tương lai hoàn thành (will have + V3).",
          },
        ],
        examTrapVi:
          "Câu có 'rarely / hardly / nothing' nhìn không có chữ 'not' nhưng mang nghĩa phủ định: 'He rarely attends meetings, does he?' (KHÔNG dùng doesn't he).",
      },
    ],
  },
  {
    code: "G02",
    nameVi: "Hòa hợp Chủ ngữ – Động từ (Subject–Verb Agreement)",
    taglineVi: "Xác định đúng danh từ gốc làm chủ ngữ khi bị ngăn cách bởi cụm giới từ dài.",
    examFrequencyVi: "Cao · Hay ra bẫy The number of, Neither...nor và chủ ngữ V-ing",
    quickRuleVi:
      "Gạch bỏ toàn bộ cụm 'of / with / along with + danh từ phụ' ở giữa để lộ ra Chủ ngữ thật sự. Chủ ngữ số ít / V-ing / bất định (everyone) → Động từ số ít (-s/is/has/was).",
    topics: [
      {
        id: "G02-number-of",
        code: "G02",
        titleVi: "The number of vs A number of & Cụm giới từ chen giữa",
        shortBadgeVi: "The number of / Chủ ngữ thật",
        formula: "The number of + N(số nhiều) + V(SỐ ÍT)   |   A number of + N(số nhiều) + V(SỐ NHIỀU)",
        signals: [
          "The number of... (Con số... → 1 con số → V số ít: has / is / rises)",
          "A number of / A variety of... (= Many... → V số nhiều: have / are)",
          "N1 + of / in / with / as well as / together with + N2 → chia theo N1!",
        ],
        summaryVi:
          "Động từ KHÔNG chia theo danh từ đứng sát nó mà chia theo danh từ trung tâm đứng đầu cụm chủ ngữ. Đặc biệt nhớ cặp đối lập kinh điển: 'The number of' (số ít) vs 'A number of' (số nhiều).",
        examples: [
          {
            wrong: "The number of people working remotely from cafés have risen noticeably.",
            right: "The number of people working remotely from cafés has risen noticeably.",
            noteVi: "Chủ ngữ thật là 'The number' (con số - số ít), không phải 'people' hay 'cafés'.",
          },
          {
            right: "The manager, along with two assistants, is reviewing the rota today.",
            noteVi: "'along with / together with / as well as' không làm đổi số của chủ ngữ đầu ('The manager' → is).",
          },
        ],
        examTrapVi:
          "Đề luôn đặt một danh từ số nhiều ngay sát chỗ trống ('...local cafés _______ risen') để lừa mắt bạn chọn 'have/are'.",
      },
      {
        id: "G02-correlative",
        code: "G02",
        titleVi: "Neither...nor / Either...or & Chủ ngữ V-ing / Đại từ bất định",
        shortBadgeVi: "Neither...nor & V-ing",
        formula: "Neither A nor B / Either A or B + V(chia theo B)   |   V-ing / Everyone + V(SỐ ÍT)",
        signals: [
          "Neither A nor B / Either A or B / Not only A but also B → chia theo B (gần động từ nhất)",
          "V-ing đứng đầu câu làm chủ ngữ (Joining workshops...) → V số ít",
          "Everyone / Everybody / Someone / Nobody / Each of... → V số ít",
        ],
        summaryVi:
          "Với các cặp liên từ tương quan có chữ 'or / nor', động từ chia theo chủ ngữ ĐỨNG GẦN NÓ NHẤT (B). Còn mọi mệnh đề bắt đầu bằng Danh động từ (V-ing) hoặc đại từ bất định (Everyone, Each...) luôn tính là ngôi thứ 3 số ít.",
        examples: [
          {
            wrong: "Neither the coordinator nor the trainers was aware of the change.",
            right: "Neither the coordinator nor the trainers were aware of the change.",
            noteVi: "'the trainers' đứng gần động từ hơn và là số nhiều → dùng 'were'.",
          },
          {
            right: "Exercising outdoors regularly reduces daily stress significantly.",
            noteVi: "Chủ ngữ là việc tập thể dục ('Exercising') → chia số ít 'reduces' (đừng nhìn chữ 'outdoors').",
          },
        ],
        examTrapVi:
          "'Each of the members' có chữ 'members' số nhiều nhưng chủ ngữ là 'Each' → bắt buộc dùng động từ số ít ('Each of the members has a locker').",
      },
    ],
  },
  {
    code: "G03",
    nameVi: "Động từ thường vs To-be (Tránh thừa/thiếu am/is/are)",
    taglineVi: "Lỗi phản xạ dịch từ tiếng Việt ('là / thì / đang') khiến câu mất điểm nặng nhất.",
    examFrequencyVi: "Cao · Rất hay gài trong phương án nhiễu Core & hay mắc khi viết Email",
    quickRuleVi:
      "Trong 1 mệnh đề đơn, KHÔNG BAO GIỜ đặt 'am / is / are / was / were' đứng ngay trước một động từ thường nguyên mẫu (agree, help, depend, happen, cost...).",
    topics: [
      {
        id: "G03-ordinary-verbs",
        code: "G03",
        titleVi: "Phân biệt Động từ thường (agree, help, seem) và Tính từ đi với To-be",
        shortBadgeVi: "Không chèn To-be trước V thường",
        formula: "ĐÚNG: S + V(thường) (I agree / It helps)   |   ĐÚNG: S + be + Adj / V-ing / V3(bị động)",
        signals: [
          "agree / disagree (là ĐỘNG TỪ, không phải tính từ!)",
          "help / cause / make / lack / cost / happen / occur / belong / depend",
          "Phủ định động từ thường phải mượn don't / doesn't / didn't (I don't agree, KHÔNG nói I'm not agree)",
        ],
        summaryVi:
          "'To-be' (am/is/are/was/were) chỉ đứng trước: (1) Danh từ, (2) Tính từ (afraid, aware, responsible, keen), (3) V-ing (tiếp diễn), hoặc (4) V3/ed (bị động). Nếu từ chính là động từ thường ở nghĩa chủ động, hãy bỏ ngay 'to-be' đi!",
        examples: [
          {
            wrong: "I am completely agree with your suggestion.",
            right: "I completely agree with your suggestion.",
            noteVi: "'agree' là động từ thường → đi thẳng với chủ ngữ 'I agree' (phủ định: 'I do not agree').",
          },
          {
            wrong: "Joining weekend workshops is help students build confidence.",
            right: "Joining weekend workshops helps students build confidence.",
            noteVi: "Bỏ 'is' và chia thẳng động từ 'helps' theo chủ ngữ số ít 'Joining...'.",
          },
        ],
        examTrapVi:
          "Đừng nhầm cặp: 'agree' là động từ (I agree), còn 'fond / keen / aware / afraid' là tính từ nên BẮT BUỘC có to-be (I am keen on / I am aware of).",
      },
    ],
  },
  {
    code: "G04",
    nameVi: "Mạo từ (a / an / the / Ø) & Lượng từ (few / little / much / many)",
    taglineVi: "Chìa khóa ăn điểm cả Core Grammar lẫn bài xếp câu Reading Part 2.",
    examFrequencyVi: "Cao · Trực tiếp giải quyết câu lượng từ Core và 100% bài xếp câu Reading Part 2",
    quickRuleVi:
      "Danh từ đếm được số ít bắt buộc có a/an/the/my. Nhắc lần đầu dùng 'a/an', nhắc lại lần 2 dùng 'the / this / that'. Không đếm được đi với 'little / much'; Đếm được số nhiều đi với 'few / many'.",
    topics: [
      {
        id: "G04-articles-chain",
        code: "G04",
        titleVi: "Mạo từ a / an / the / Ø & Quy luật móc xích 'a/an → this/the' trong Đọc hiểu",
        shortBadgeVi: "Mạo từ & Móc xích a → the",
        formula: "Lần đầu: a/an + N(đếm được số ít)  →  Nhắc lại: the / this / that + N  |  Khái niệm chung: Ø + N(số nhiều / KĐĐ)",
        signals: [
          "Nhắc lần đầu chưa xác định → a / an (chọn theo ÂM đầu: an hour, a university)",
          "Đã xác định / duy nhất / so sánh nhất (the best, the first) → the",
          "Nói chung chung (Traffic causes stress / Students need feedback) → KHÔNG dùng 'the'",
        ],
        summaryVi:
          "Ngoài câu trắc nghiệm mạo từ, đây là vũ khí số 1 cho Reading Part 2 (Sắp xếp câu): câu chứa 'a/an + Danh từ' (VD: complete AN equipment booking form) LUÔN đứng trước câu chứa 'this/that/the + Danh từ đó' (In THIS booking form...).",
        examples: [
          {
            wrong: "First, fill in this online form. Then submit an online form to reception.",
            right: "First, complete an online booking form. In this booking form, specify the return date.",
            noteVi: "Quy luật móc xích vàng: 'an online booking form' (giới thiệu mới) → 'In this booking form' (nhắc lại).",
          },
          {
            wrong: "The technology has changed how people communicate at work.",
            right: "Technology has changed how people communicate at work.",
            noteVi: "Danh từ không đếm được nói nghĩa chung toàn cầu ('Technology', 'Education') không có 'the'.",
          },
        ],
        examTrapVi:
          "Chú ý phát âm đầu chứ không nhìn mặt chữ cái: 'an hour / an honest person' (âm câm h), nhưng 'a university / a European trip / a one-day course' (âm /juː/ và /w/).",
      },
      {
        id: "G04-quantifiers",
        code: "G04",
        titleVi: "Danh từ Đếm được vs Không đếm được & Lượng từ (few / a few / little / a little)",
        shortBadgeVi: "Lượng từ few / little / advice",
        formula: "Đếm được số nhiều: many / (a) few / fewer   |   Không đếm được: much / (a) little / less",
        signals: [
          "Danh từ LUÔN KHÔNG ĐẾM ĐƯỢC (cấm thêm -s, cấm a/an): advice, information, equipment, luggage, furniture, traffic, news, progress, research, produce",
          "a few / a little = có một ít (đủ dùng, tích cực)",
          "few / little (không có 'a') = hầu như không có (thiếu, tiêu cực, hay đi với 'very')",
        ],
        summaryVi:
          "Bước 1: kiểm tra danh từ sau chỗ trống đếm được hay không đếm được. Bước 2: xem sắc thái câu tích cực ('vẫn còn vài ghế trống' → a few) hay gần như bằng không ('rất ít xe cộ sáng Chủ Nhật' → very little traffic).",
        examples: [
          {
            wrong: "There is very few traffic on Sunday mornings.",
            right: "There is very little traffic on Sunday mornings.",
            noteVi: "'traffic' không đếm được → loại ngay 'few' và 'many', chọn 'little'.",
          },
          {
            wrong: "The tutor gave me many useful advices and equipments.",
            right: "The tutor gave me a lot of useful advice and equipment.",
            noteVi: "'advice, information, equipment, luggage' không bao giờ có đuôi '-s'!",
          },
        ],
        examTrapVi:
          "Muốn đếm 1 lời khuyên hay 1 món đồ, phải dùng 'a piece of advice / an item of equipment'.",
      },
    ],
  },
  {
    code: "G05",
    nameVi: "Giới từ cố định & Mẫu động từ V-ing / To-V",
    taglineVi: "Chuyên đề nhiều bẫy nhất trong đề Core Grammar và câu chốt Email Writing.",
    examFrequencyVi: "Rất cao · Xuất hiện dày đặc ở cả 25 câu Grammar và bài đọc điền từ",
    quickRuleVi:
      "Sau MỌI giới từ (in, on, at, about, for, of, without, before, after — kể cả giới từ 'to' trong look forward to / be used to) động từ BẮT BUỘC chia V-ing!",
    topics: [
      {
        id: "G05-to-ving",
        code: "G05",
        titleVi: "Bẫy giới từ 'to' + V-ing & Phân biệt used to V vs be/get used to V-ing",
        shortBadgeVi: "look forward to / be used to + V-ing",
        formula: "look forward to / be (get) used to / object to / contribute to + V-ing   (≠ used to + V)",
        signals: [
          "look forward to + V-ing (mong sớm nhận phản hồi — câu kết thư trang trọng!)",
          "be used to / get used to + V-ing (quen với việc gì ở hiện tại/quá khứ)",
          "used to + V nguyên mẫu (đã từng làm gì trong quá khứ, nay hết rồi)",
          "object to + V-ing (phản đối), be committed/dedicated to + V-ing",
        ],
        summaryVi:
          "Hầu hết học viên thấy chữ 'to' là phản xạ chọn V nguyên mẫu. Nhưng trong các cụm trên, 'to' là GIỚI TỪ (có thể đặt danh từ ngay sau nó, VD: look forward to your reply), vì vậy nếu theo sau là động từ thì bắt buộc phải là V-ing!",
        examples: [
          {
            wrong: "I look forward to hear from you regarding the refund.",
            right: "I look forward to hearing from you regarding the refund.",
            noteVi: "Câu chốt điểm của mọi bức Email trang trọng Part 4.2 — luôn là 'hearing'!",
          },
          {
            wrong: "I wasn't used to drive on the left when I moved to the UK.",
            right: "I wasn't used to driving on the left when I moved to the UK.",
            noteVi: "Có 'wasn't / am / get' đứng trước 'used to' → nghĩa là 'quen với' → + V-ing.",
          },
        ],
        examTrapVi:
          "So sánh nhanh: 'I used to drive to work' (trước kia từng lái xe, không có to-be) ≠ 'I am used to driving to work' (tôi đã quen với việc lái xe, có to-be).",
      },
      {
        id: "G05-gerund-vs-inf",
        code: "G05",
        titleVi: "Danh động từ (V-ing) vs Động từ nguyên mẫu (to V / V trần)",
        shortBadgeVi: "Mẫu V + V-ing / to V",
        formula: "mind / enjoy / suggest / avoid + V-ing  |  decide / afford / manage / refuse + to V  |  make / let + O + V",
        signals: [
          "+ V-ing: Would you mind, enjoy, avoid, finish, suggest, consider, postpone, delay, keep, spend time",
          "+ to V: decide, hope, plan, afford, manage, promise, refuse, offer, agree, tend, expect/allow sb to V",
          "+ V nguyên mẫu không 'to': make / let + sb + V; had better + V; would rather + V",
        ],
        summaryVi:
          "Nhóm động từ chỉ sự né tránh, trì hoãn, thưởng thức, đề xuất (avoid, postpone, enjoy, suggest, mind) đi với V-ing. Nhóm hướng tới mục tiêu/quyết định tương lai (decide, plan, hope, manage, afford) đi với to V.",
        examples: [
          {
            wrong: "Would you mind to turn the air conditioner down a bit?",
            right: "Would you mind turning the air conditioner down a bit?",
            noteVi: "'Would you mind + V-ing' là mẫu câu lịch sự số 1 trong Spoken Grammar.",
          },
          {
            wrong: "Our tutor suggested to move the rehearsal to Sunday.",
            right: "Our tutor suggested moving the rehearsal to Sunday.",
            noteVi: "'suggest + V-ing' hoặc 'suggest (that) sb (should) V' — TUYỆT ĐỐI không có 'suggest sb to V'!",
          },
        ],
        examTrapVi:
          "Cẩn thận bị động của 'make': chủ động không có 'to' (made me wait), nhưng bị động PHẢI khôi phục 'to' (I was made TO wait)!",
      },
      {
        id: "G05-fixed-prep",
        code: "G05",
        titleVi: "Giới từ cố định đi kèm Tính từ / Động từ & Thời gian (in / on / at)",
        shortBadgeVi: "Giới từ cố định (Adj/Verb + Prep)",
        formula: "at + giờ/cuối tuần (UK)  |  on + thứ/ngày cụ thể  |  in + tháng/mùa/năm  |  Adj/V + giới từ cố định",
        signals: [
          "responsible FOR, interested IN, keen ON, fond OF, aware OF, capable OF, eligible FOR, entitled TO, dissatisfied WITH",
          "depend / rely / focus / concentrate ON; complain ABOUT; apologise FOR; participate IN; consist OF",
          "on Friday morning (có Thứ cụ thể → luôn dùng ON, dù có chữ morning!)",
        ],
        summaryVi:
          "Không dịch giới từ từng chữ từ tiếng Việt ('phụ thuộc vào' không dùng 'in' mà dùng 'depend ON'; 'chịu trách nhiệm về' dùng 'responsible FOR'). Hãy học nguyên cụm Tính từ/Động từ + Giới từ + V-ing.",
        examples: [
          {
            wrong: "Who is responsible to lock the studio cabinet on Sunday evenings?",
            right: "Who is responsible for locking the studio cabinet on Sunday evenings?",
            noteVi: "Cụm cố định: 'be responsible for + V-ing / N'.",
          },
          {
            wrong: "Several members complained for be charged extra.",
            right: "Several members complained about being charged extra.",
            noteVi: "'complain about + V-ing' (bị động của V-ing là 'being + V3/ed').",
          },
        ],
        examTrapVi:
          "'discuss, attend, enter, reach, approach, contact' KHÔNG có giới từ theo sau (discuss the plan, contact the manager, attend the meeting — cấm thêm about/with/to)!",
      },
    ],
  },
  {
    code: "G06",
    nameVi: "Loại từ (Word Form: Danh – Động – Tính – Trạng)",
    taglineVi: "Nhìn từ đứng ngay trước & sau chỗ trống là chọn đúng đuôi từ trong 5 giây.",
    examFrequencyVi: "Trung bình–Cao · Có mặt trong Core Grammar, Vocab Matching và độ chính xác Writing",
    quickRuleVi:
      "a/an/the/tính từ/sở hữu + DANH TỪ (-tion/-ment/-ness/-ity); to-be/seem/become + TÍNH TỪ (-ful/-ive/-able/-ous); bổ nghĩa cho động từ thường hoặc tính từ khác → TRẠNG TỪ (-ly).",
    topics: [
      {
        id: "G06-word-forms",
        code: "G06",
        titleVi: "Quy tắc vị trí Danh từ – Tính từ – Trạng từ & Tính từ đuôi -ed vs -ing",
        shortBadgeVi: "Vị trí Từ loại & -ed/-ing",
        formula: "Det + (Adv) + (Adj) + NOUN   |   Linking Verb (be/seem/feel) + ADJ   |   Action Verb + ADV (-ly)",
        signals: [
          "Đuôi Danh từ: -tion, -sion, -ment, -ness, -ity, -ance/-ence, -ship (membership)",
          "Đuôi Tính từ: -able/-ible, -ive, -ous, -ful, -less, -al, -ic",
          "Tính từ -ed (cảm xúc con người: disappointed, drained) vs -ing (bản chất sự vật gây ra cảm xúc: disappointing, refreshing)",
        ],
        summaryVi:
          "Nếu câu đã đủ Chủ ngữ + Động từ thường + Tân ngữ rồi mà còn chỗ trống bổ nghĩa cách thức ('giải thích một cách rõ ràng', 'tăng đáng kể') → chắc chắn cần Trạng từ (-ly). Nhưng sau động từ nối (be, seem, look, feel, become, remain, find sth + Adj) phải dùng Tính từ!",
        examples: [
          {
            wrong: "The number of remote workers has risen noticeable since last spring.",
            right: "The number of remote workers has risen noticeably since last spring.",
            noteVi: "Bổ nghĩa cho động từ thường 'has risen' → bắt buộc dùng trạng từ 'noticeably'.",
          },
          {
            wrong: "Working members find the sudden timetable change very inconvenience.",
            right: "Working members find the sudden timetable change very inconvenient.",
            noteVi: "Cấu trúc ăn điểm B2: 'find + something + Tính từ' (thấy việc gì đó bất tiện).",
          },
        ],
        examTrapVi:
          "Một số từ có đuôi '-ly' nhưng là TÍNH TỪ (friendly, lively, costly, solitary, likely) và các trạng từ giữ nguyên không thêm -ly (hard, fast, late — 'hardly' lại mang nghĩa 'hầu như không'!).",
      },
    ],
  },
  {
    code: "G07",
    nameVi: "Liên từ & Từ nối mạch văn (Although / Despite / However / Whereas)",
    taglineVi: "Tránh lỗi ghép đôi kiểu tiếng Việt và làm chủ từ nối ăn điểm Coherence B2.",
    examFrequencyVi: "Rất cao · Xuất hiện ở cả 4 kỹ năng, đặc biệt Listening bẫy đổi ý & Writing/Speaking",
    quickRuleVi:
      "Tiếng Anh chỉ dùng 1 liên từ cho 2 mệnh đề (đã có Although thì bỏ but; đã có Because thì bỏ so). Although/Because + Mệnh đề (S+V), còn Despite/In spite of/Due to + Cụm danh từ/V-ing.",
    topics: [
      {
        id: "G07-contrast-reason",
        code: "G07",
        titleVi: "Although / Even though vs Despite / In spite of & Because vs Due to",
        shortBadgeVi: "Although + S+V vs Despite + N/V-ing",
        formula: "Although / Because + S + V, S + V   |   Despite / In spite of / Due to / Owing to + N / V-ing, S + V",
        signals: [
          "Sau chỗ trống có Chủ ngữ + Động từ chia thì → chọn Although / Even though / Whereas / Because / Since",
          "Sau chỗ trống chỉ là Cụm danh từ (the heavy rain) hoặc V-ing (being tired) → chọn Despite / In spite of / Due to",
          "Mẹo nâng cao: 'Despite the fact that + S + V' (biến giới từ thành nối mệnh đề!)",
        ],
        summaryVi:
          "Hai nhóm này cùng nghĩa ('Mặc dù' / 'Bởi vì') nhưng khác hoàn toàn cấu trúc ngữ pháp theo sau. Tuyệt đối không chèn thêm 'but' sau Although/Despite và không chèn 'so' sau Because!",
        examples: [
          {
            wrong: "Despite the instructor moved too quickly, the printed manual was clear.",
            right: "Although the instructor moved too quickly, the printed manual was clear.",
            noteVi: "Phía sau có đầy đủ 'the instructor (S) + moved (V)' → phải dùng Although (hoặc Despite the fact that).",
          },
          {
            wrong: "In spite of of the rain, we still held the outdoor market.",
            right: "Despite the rain / In spite of the rain, we still held the outdoor market.",
            noteVi: "'Despite' KHÔNG bao giờ có chữ 'of'; còn 'In spite of' luôn gồm đủ 3 từ.",
          },
        ],
        examTrapVi:
          "Đừng để bị lừa bởi mệnh đề quan hệ phụ: 'Despite the high fee [that the club charged], many joined' — phần chính sau chỗ trống vẫn chỉ là cụm danh từ 'the high fee' nên dùng Despite là ĐÚNG!",
      },
      {
        id: "G07-discourse-markers",
        code: "G07",
        titleVi: "Từ nối chuyển ý B2 (However, Nevertheless, Whereas, Otherwise, Therefore)",
        shortBadgeVi: "Từ nối B2 (However / Whereas)",
        formula: "Câu 1. However / Nevertheless / Therefore, Câu 2.   |   Clause A, whereas / while Clause B.",
        signals: [
          "However / Nevertheless (Tuy nhiên — luôn đứng trước dấu phẩy mở đầu câu mới hoặc sau dấu chấm phẩy)",
          "Whereas / While (Ngược lại / Trong khi đó — cực mạnh khi so sánh 2 bức tranh Speaking Part 3)",
          "Otherwise (Nếu không thì...), Alternatives: Alternatively (Hoặc một cách khác là...)",
        ],
        summaryVi:
          "Trong Listening, thông tin đáp án đúng thường nằm NGAY SAU từ chuyển ý ('but / actually / however / instead / nevertheless'). Trong Writing & Speaking, dùng 'whereas' và 'nevertheless' giúp điểm liên kết (Cohesion) vọt lên ngưỡng B2.",
        examples: [
          {
            right: "In Picture A, students interact face-to-face, whereas Picture B depicts solitary online study.",
            noteVi: "Mẫu câu đan chéo đối lập 2 tranh ăn điểm tuyệt đối ở Speaking Part 3.",
          },
          {
            right: "The wheel alignment section was rushed; nevertheless, I recouped the course fee.",
            noteVi: "'Nevertheless' trang trọng hơn 'but', nối 2 câu độc lập kèm dấu phẩy phía sau.",
          },
        ],
        examTrapVi:
          "Không dùng 'However' nối trực tiếp 2 mệnh đề chỉ bằng 1 dấu phẩy như 'but' (Sai: It rained, however we went → Đúng: It rained. However, we went / It rained; however, we went).",
      },
    ],
  },
  {
    code: "G08",
    nameVi: "Mệnh đề quan hệ (who / which / that / whose / where)",
    taglineVi: "Công cụ nhanh nhất biến 2 câu đơn A2 rời rạc thành 1 câu phức chuẩn B2.",
    examFrequencyVi: "Cao · Luôn có 1–2 câu Core Grammar (đặc biệt bẫy dấu phẩy & whose/where)",
    quickRuleVi:
      "Người → who/that; Vật → which/that; Sở hữu (+ Danh từ ngay sau) → whose; Nơi chốn (+ S + V đầy đủ) → where (= in/at which). SAU DẤU PHẨY CẤM DÙNG 'THAT'!",
    topics: [
      {
        id: "G08-relative-clauses",
        code: "G08",
        titleVi: "Đại từ quan hệ (who / which / that / whose / where) & Bẫy dấu phẩy Non-defining",
        shortBadgeVi: "Mệnh đề quan hệ & dấu phẩy",
        formula: "N, which / who ... (CÓ dấu phẩy → CẤM 'that')  |  whose + Noun  |  where + S + V  ≠  which + V",
        signals: [
          "Trước chỗ trống có DẤU PHẨY (,) → loại ngay 'that' đầu tiên!",
          "Sau chỗ trống là một Danh từ không mạo từ (whose camera / whose workshop) → chọn 'whose'",
          "Danh từ chỉ nơi chốn (centre, café, studio): nếu sau chỗ trống là Động từ → chọn 'which/that'; nếu là S + V nói việc diễn ra Ở ĐÓ → chọn 'where'",
        ],
        summaryVi:
          "Ngoài việc giải câu trắc nghiệm, cấu trúc ', which + V(số ít)...' (thay cho cả mệnh đề đứng trước, nghĩa là 'điều mà giúp/khiến...') là tuyệt chiêu nâng cấp mọi câu Writing/Speaking lên mức B2.",
        examples: [
          {
            wrong: "The community centre, that was renovated last spring, now hosts free workshops.",
            right: "The community centre, which was renovated last spring, now hosts free workshops.",
            noteVi: "Mệnh đề quan hệ có dấu phẩy bổ sung thông tin + sau chỗ trống là động từ 'was' → dùng 'which' (cấm 'that' và không dùng 'where'!).",
          },
          {
            right: "A group of us started going for soup after rehearsals, which cured my homesickness.",
            noteVi: "', which cured...' thay cho toàn bộ việc rủ nhau đi ăn súp — câu phức B2 cực kỳ tự nhiên.",
          },
        ],
        examTrapVi:
          "Bẫy kinh điển giữa 'where' và 'which': 'The café WHERE we met yesterday' (chúng tôi gặp nhau Ở quán đó) ≠ 'The café WHICH opened yesterday' (quán làm chủ ngữ của động từ 'opened').",
      },
    ],
  },
  {
    code: "G09",
    nameVi: "Câu điều kiện (If), Giả định (would rather / wish) & Câu bị động",
    taglineVi: "Nhóm cấu trúc bậc B1+ / B2 phân loại thí sinh ở nửa sau đề thi.",
    examFrequencyVi: "Rất cao · Cố định 2–4 câu trong Core Grammar & dùng để đề xuất giải pháp trong Writing",
    quickRuleVi:
      "Nhìn vế còn lại để khớp bậc lùi thì: will + V ↔ If + Hiện tại đơn; would + V ↔ If + Quá khứ đơn (were/V2); would have + V3 ↔ If + had V3. Bị động luôn đủ 2 mảnh: be (chia theo thì) + V3/ed.",
    topics: [
      {
        id: "G09-conditionals",
        code: "G09",
        titleVi: "Câu điều kiện Loại 1, Loại 2, Loại 3 & Unless (= If... not)",
        shortBadgeVi: "Câu điều kiện Loại 1–2–3",
        formula: "L1: If + V(s/es), will + V  |  L2: If + V2/were, would + V  |  L3: If + had V3, would have + V3",
        signals: [
          "Loại 1 (có thật ở hiện tại/tương lai): If / Unless / As long as / Provided that + Hiện tại đơn (KHÔNG có will trong vế If!)",
          "Loại 2 (trái thực tế hiện tại): If I had / If I were you..., S + would/could + V",
          "Loại 3 (trái thực tế quá khứ): If + had + V3/ed, S + would/could + have + V3/ed",
        ],
        summaryVi:
          "Tuyệt đối không đặt 'will / would' vào bên trong mệnh đề 'If'. Khi thấy 'Unless', hãy dịch là 'Trừ khi / Nếu không...' — bản thân 'Unless' đã mang nghĩa phủ định nên động từ ngay sau nó dùng ở dạng khẳng định.",
        examples: [
          {
            wrong: "If I would have more free time this semester, I would join the photography club.",
            right: "If I had more free time this semester, I would join the photography club.",
            noteVi: "Vế chính có 'would join' (Loại 2) → mệnh đề If dùng Quá khứ đơn 'had'.",
          },
          {
            right: "If you had notified us earlier, we could have waived the cancellation fee.",
            noteVi: "Giả định chuyện đã qua trong quá khứ (Loại 3): had notified ↔ could have waived.",
          },
        ],
        examTrapVi:
          "Không chỉ 'If', các mệnh đề thời gian tương lai sau 'when / as soon as / until / once / before' cũng dùng HIỆN TẠI ĐƠN thay cho 'will' (Once your request IS approved, the system will email you).",
      },
      {
        id: "G09-wish-would-rather",
        code: "G09",
        titleVi: "Cấu trúc giả định lùi thì: Would rather sb + V2, Wish & It's high time",
        shortBadgeVi: "Would rather / Wish lùi thì",
        formula: "S1 + would rather + S2 + V2/didn't V (hiện tại/tương lai)  |  S + wish(es) + S + V2 / had V3",
        signals: [
          "I'd rather + V nguyên mẫu (1 chủ ngữ: Tôi thích tự làm hơn — I'd rather walk than drive)",
          "I'd rather + YOU / HE / SHE (2 chủ ngữ khác nhau!) → LÙI VỀ QUÁ KHỨ ĐƠN (V2 / didn't + V)",
          "I wish I had... (ước hiện tại) / I wish I had known... (ước quá khứ) / It's (high) time we left",
        ],
        summaryVi:
          "Đây là câu phân loại B2 rất hay ra trong hội thoại Spoken Grammar: khi bạn muốn NGƯỜI KHÁC làm hoặc đừng làm gì một cách lịch sự ('I'd rather you...'), dù đang nói chuyện ngày mai vẫn phải lùi động từ về Quá khứ đơn ('didn't take', 'stayed')!",
        examples: [
          {
            wrong: "Can I borrow your camera tomorrow? — Actually, I'd rather you don't take it in the rain.",
            right: "Can I borrow your camera tomorrow? — Actually, I'd rather you didn't take it in the rain.",
            noteVi: "Có chủ ngữ thứ hai 'you' sau 'would rather' → lùi về 'didn't take' dù có 'tomorrow'!",
          },
          {
            right: "I wish the library stayed open later on Sunday evenings.",
            noteVi: "Ước trái với hiện tại → động từ sau 'wish' lùi về Quá khứ đơn ('stayed').",
          },
        ],
        examTrapVi:
          "Phân biệt rõ: Không có 'you' → giữ nguyên mẫu ('I'd rather NOT take it'); Có 'you' → lùi thì ('I'd rather you DIDN'T take it').",
      },
      {
        id: "G09-passive",
        code: "G09",
        titleVi: "Câu bị động (Passive Voice: be + V3/ed & Modal Passive)",
        shortBadgeVi: "Câu bị động (be + V3/ed)",
        formula: "S(vật chịu tác động) + be(chia theo thì) + V3/ed   |   Modal + be + V3/ed (should be granted)",
        signals: [
          "Chủ ngữ là sự vật/sự kiện không tự thực hiện hành động (The trip, Paintings, Requests, Members...)",
          "by + tác nhân, hoặc trong văn phong thông báo/quy định trang trọng của CLB",
          "Bị động với Modal: will be hung / should be granted / must be submitted / can be purchased",
        ],
        summaryVi:
          "Kiểm tra xem chủ ngữ TỰ LÀM hay ĐƯỢC/BỊ LÀM. Trong Email trang trọng Part 4.2, dùng bị động với động từ khuyết thiếu ('members should be granted a partial reduction') giúp lời đề nghị khách quan, lịch sự đúng chuẩn B2.",
        examples: [
          {
            wrong: "The Saturday excursion cancelled because of the storm.",
            right: "The Saturday excursion was cancelled because of the storm.",
            noteVi: "Chuyến đi không tự hủy mà 'bị hủy' → phải có đủ 'was + V3/ed'.",
          },
          {
            right: "Members who cannot attend should be granted a partial fee reduction.",
            noteVi: "Mẫu câu đề xuất giải pháp cực chuẩn cho đoạn 3 của Email trang trọng.",
          },
        ],
        examTrapVi:
          "Các nội động từ chỉ sự việc tự diễn ra như 'happen, occur, take place, appear, disappear, rise, arrive' KHÔNG BAO GIỜ chia bị động (Sai: was happened → Đúng: happened)!",
      },
    ],
  },
  {
    code: "G10",
    nameVi: "Cụm từ hay đi cùng nhau (Collocations) & Diễn đạt lại ý B1–B2",
    taglineVi: "Quyết định điểm phần nối từ 25 câu và khả năng nhận diện đáp án Đọc – Nghe.",
    examFrequencyVi: "Rất cao · Trọng tâm của toàn bộ 25 câu Từ vựng và câu hỏi đổi cách diễn đạt Đọc/Nghe",
    quickRuleVi:
      "Học từ theo CỤM hay đi cùng nhau (Động từ + Danh từ, Tính từ + Danh từ) thay vì học từng từ lẻ; luôn nhớ cặp từ cùng nghĩa A2 ↔ B2 (buy = purchase, get back = recoup, drop a fee = waive).",
    topics: [
      {
        id: "G10-verb-collocations",
        code: "G10",
        titleVi: "Các cụm từ hay đi cùng nhau nhất & Cặp từ dễ nhầm (attend vs take part in, make vs do)",
        shortBadgeVi: "Cụm từ đi cùng nhau & Từ dễ nhầm",
        formula: "make + kế hoạch/lựa chọn/nỗ lực/đề xuất   |   do + công việc/khóa học/nghiên cứu   |   Adj + Noun tự nhiên",
        signals: [
          "MAKE: make an announcement, make arrangements, make a suggestion, make an effort, make a complaint",
          "DO: do research, do a course, do somebody a favour, do damage",
          "CLB & Sự kiện: waive a fee/surcharge, reach a compromise, extend a deadline, foster a sense of community, heavy traffic",
        ],
        summaryVi:
          "Trong bài thi Core Grammar & Vocab, 3 phương án thường có nghĩa tiếng Việt gần giống nhau nhưng chỉ 1 từ khớp được với từ đứng ngay sau chỗ trống (ví dụ không có 'in' thì chọn 'attend', có 'in' mới chọn 'take part' / 'participate').",
        examples: [
          {
            wrong: "Please let us know whether you can take part the welcome dinner.",
            right: "Please let us know whether you can attend the welcome dinner.",
            noteVi: "'attend + sự kiện' đi trực tiếp; 'take part' hoặc 'participate' bắt buộc phải có 'in'!",
          },
          {
            wrong: "We hope the committee can drop the £15 extra money.",
            right: "We hope the committee can waive the £15 surcharge.",
            noteVi: "Cụm collocation B2 ăn điểm cao: 'waive a fee / waive a surcharge' (miễn thu khoản phí).",
          },
        ],
        examTrapVi:
          "Phân biệt bộ 3 hay bẫy: 'assist' = giúp đỡ ai; 'attend' = tham dự sự kiện; 'join' = gia nhập trở thành thành viên (join a club).",
      },
      {
        id: "G10-phrasal-paraphrase",
        code: "G10",
        titleVi: "Quy luật Paraphrase (Đổi cách diễn đạt đồng nghĩa) trong Đọc hiểu & Nghe hiểu",
        shortBadgeVi: "Paraphrase Đọc & Nghe",
        formula: "Từ gốc trong bài (Đoạn văn / Audio)  ↔  Cụm đồng nghĩa trong Đáp án đúng",
        signals: [
          "costs extra on top of tuition ↔ unexpected additional cost",
          "recouped the course fee ↔ saved enough money to cover what they spent",
          "employer paid for it ↔ funded by their company | call off ↔ cancel | postpone ↔ put off",
        ],
        summaryVi:
          "Ở mức B1–B2, đáp án đúng trong Reading và Listening HIẾM KHI lặp lại y nguyên chữ trong bài (phương án lặp nguyên chữ thường là bẫy!). Đáp án đúng luôn viết lại ý đó bằng từ đồng nghĩa hoặc cụm động từ tương đương.",
        examples: [
          {
            right: "Bài đọc: 'I've already recouped the course fee'  ⇒  Đáp án: 'saved enough money to cover what they spent'.",
            noteVi: "Hiểu 'recoup' = thu hồi lại khoản đã chi giúp chọn trúng đáp án ngay lập tức.",
          },
          {
            right: "Audio: 'Fair point — digital handouts make much more sense.'  ⇒  Đáp án: 'Both speakers agree on reducing printing'.",
            noteVi: "'Fair point / I couldn't agree more' là dấu hiệu đồng tình trong Listening Part 3.",
          },
        ],
        examTrapVi:
          "Ở Reading Part 4 (Chọn Heading), tiêu đề nào bê nguyên xi 1 cụm danh từ xuất hiện lẻ tẻ ở 1 câu giữa đoạn gần như chắc chắn là BẪY!",
      },
    ],
  },
  {
    code: "G11",
    nameVi: "Giọng văn (Register): Trang trọng vs Thân mật",
    taglineVi: "Tiêu chí chấm điểm riêng biệt quyết định mốc 40+/50 (B2/C) ở Writing Part 4.",
    examFrequencyVi: "Bắt buộc 100% ở mọi đề Writing Part 4 (Email bạn thân 50 từ + Email quản lý 140 từ)",
    quickRuleVi:
      "Email 4.1 (Bạn thân): BẮT BUỘC thân mật (Hi..., viết tắt I'm/don't, từ khẩu ngữ reckon/gutted/catch up). Email 4.2 (Quản lý): CẤM viết tắt, CẤM câu ra lệnh, dùng cấu trúc gián tiếp lịch sự.",
    topics: [
      {
        id: "G11-formal-email",
        code: "G11",
        titleVi: "Bộ cấu trúc Email Trang trọng (Formal · 120–150 từ gửi Quản lý / Ban tổ chức)",
        shortBadgeVi: "Cấu trúc Email Trang trọng",
        formula: "Dear Sir or Madam, → I am writing with regard to... → I would be grateful if you could... → Yours faithfully,",
        signals: [
          "KHÔNG viết tắt: viết rõ 'I am, do not, cannot, would not' (cấm I'm, don't, can't)",
          "Mở bài: 'I am writing on behalf of several members with regard to your recent announcement concerning...'",
          "Đề nghị lịch sự: 'I would be grateful if you could consider + V-ing...' / 'Would it be possible to...?'",
          "Kết thư: 'Dear Sir or Madam,' đi với 'Yours faithfully,'; 'Dear Mr/Ms + Họ,' đi với 'Yours sincerely,'",
        ],
        summaryVi:
          "Giám khảo đặt 2 bức email cạnh nhau để chấm độ tương phản giọng văn. Trong thư gửi quản lý, không bao giờ dùng 'Hi', không dùng dấu chấm than (!), và thay mọi câu yêu cầu trực tiếp ('Please change...') bằng cấu trúc giả định lịch sự.",
        examples: [
          {
            wrong: "Hi Manager, I'm unhappy about the new fee. Please give us our money back!",
            right: "Dear Club Manager, I am writing to express my concern regarding the sudden surcharge. I would be grateful if the committee could grant a partial refund.",
            noteVi: "Chuyển từ phàn nàn cảm tính A2 sang văn phong hành chính lịch sự chuẩn B2.",
          },
        ],
        examTrapVi:
          "Nhớ viết đủ tất cả các ý câu hỏi trong thông báo của CLB — bê nguyên khuôn mẫu mà bỏ sót yêu cầu cụ thể của đề sẽ bị hạ xuống B1!",
      },
      {
        id: "G11-informal-email",
        code: "G11",
        titleVi: "Bộ cấu trúc Email Thân mật (Informal · ~50 từ gửi Bạn cùng CLB)",
        shortBadgeVi: "Cấu trúc Email Thân mật",
        formula: "Hi [Tên], → Have you heard about...? → Honestly, I'm pretty gutted / disappointed... → What do you reckon? → Best,",
        signals: [
          "Dùng viết tắt tự nhiên: I'm, don't, won't, it's, let's",
          "Cụm từ & Phrasal verbs thân mật: Have you heard the news?, gutted, pretty annoying, clash with, call off, What do you reckon?, Let's catch up!",
          "Độ dài vàng: 45–60 từ (3–4 câu ngắn gọn, đúng tâm lý nhắn cho bạn thân)",
        ],
        summaryVi:
          "Nhiều bạn viết Email 4.2 rất tốt nhưng lại viết Email 4.1 cho bạn thân quá cứng nhắc ('Dear Alex, I am writing to inform you...') → mất điểm Register! Hãy viết đúng giọng trò chuyện thân tình với bạn bè.",
        examples: [
          {
            wrong: "Dear Alex, I am writing to ask your opinion regarding the cancellation of the trip. Yours sincerely,",
            right: "Hi Alex, Have you seen the club's email about calling off Saturday's trip? Honestly, I'm gutted! What do you reckon—should we ask for a refund? Let's catch up tonight! Best,",
            noteVi: "Có viết tắt, câu hỏi tương tác trực tiếp và phrasal verb ('calling off', 'catch up').",
          },
        ],
        examTrapVi:
          "Thân mật nhưng vẫn phải đúng ngữ pháp và lịch sự — không dùng từ lóng phản cảm hay viết tắt kiểu chat SMS ('u', 'pls', 'wanna').",
      },
    ],
  },
];

const CATEGORY_MAP = new Map<GrammarCode, GrammarCategoryDoc>(
  GRAMMAR_DOCS.map((c) => [c.code, c])
);

const TOPIC_MAP = new Map<string, GrammarTopicDoc>(
  GRAMMAR_DOCS.flatMap((c) => c.topics).map((t) => [t.id, t])
);

export function getGrammarCategoryDoc(code: GrammarCode): GrammarCategoryDoc {
  return CATEGORY_MAP.get(code) ?? GRAMMAR_DOCS[0];
}

export function getGrammarTopicDoc(topicId: string): GrammarTopicDoc | null {
  return TOPIC_MAP.get(topicId) ?? null;
}

export interface QuestionDocLinkInput {
  code?: GrammarCode | string | null;
  topicId?: string | null;
  prompt?: string;
  options?: string[];
  answer?: string;
  explainEn?: string;
  explainVi?: string;
  skill?: "vocab" | "grammar" | "reading" | "listening" | "writing" | "speaking" | string;
}

export interface ResolvedDocLink {
  code: GrammarCode;
  category: GrammarCategoryDoc;
  topic: GrammarTopicDoc;
}

function isValidGrammarCode(code: string | null | undefined): code is GrammarCode {
  return Boolean(code && CATEGORY_MAP.has(code as GrammarCode));
}

/**
 * Tự động ánh xạ BẤT KỲ câu hỏi nào (dù làm đúng hay làm sai, có hay chưa gắn topicId)
 * tới đúng bài Tài liệu Ngữ pháp / Cấu trúc cụ thể nhất để người học bấm mở đọc lại ngay.
 */
export function resolveQuestionDocLink(input: QuestionDocLinkInput): ResolvedDocLink {
  if (input.topicId) {
    const exact = TOPIC_MAP.get(input.topicId);
    if (exact) {
      return {
        code: exact.code,
        category: getGrammarCategoryDoc(exact.code),
        topic: exact,
      };
    }
  }

  const combined = [
    input.prompt ?? "",
    input.answer ?? "",
    ...(input.options ?? []),
    input.explainEn ?? "",
    input.explainVi ?? "",
  ]
    .join(" ")
    .toLowerCase();

  const pickTopic = (id: string): ResolvedDocLink => {
    const topic = TOPIC_MAP.get(id) ?? GRAMMAR_DOCS[0].topics[0];
    return {
      code: topic.code,
      category: getGrammarCategoryDoc(topic.code),
      topic,
    };
  };

  const explicitCode = isValidGrammarCode(input.code) ? input.code : null;

  // 1. Nếu đã có mã G01..G11, phân nhánh sâu vào đúng chuyên đề con cụ thể của mã đó
  if (explicitCode === "G01") {
    if (
      /should have|must have|might have|could have|can't have|couldn't have|modal\s*\+\s*have|tiếc nuối/.test(
        combined
      )
    ) {
      return pickTopic("G01-modal-perfect");
    }
    if (/question tag|câu hỏi đuôi|,\s*_+\s*\?|will have\s+\w+ed|by next/.test(combined)) {
      return pickTopic("G01-question-tags");
    }
    if (/by the time|past perfect|quá khứ hoàn thành|\bhad\s+(already\s+)?\w+/.test(combined)) {
      return pickTopic("G01-past-perfect");
    }
    if (/since\b|how long have|present perfect|hiện tại hoàn thành|have been \w+ing|yet\b/.test(combined)) {
      return pickTopic("G01-present-perfect");
    }
    return pickTopic("G01-past-vs-pp");
  }

  if (explicitCode === "G02") {
    if (/neither\b|either\b|not only|gerund|danh động từ|everyone|everybody|each of/.test(combined)) {
      return pickTopic("G02-correlative");
    }
    return pickTopic("G02-number-of");
  }

  if (explicitCode === "G03") {
    return pickTopic("G03-ordinary-verbs");
  }

  if (explicitCode === "G04") {
    if (/\bfew\b|\blittle\b|\bmuch\b|\bmany\b|uncountable|không đếm được|countable/.test(combined)) {
      return pickTopic("G04-quantifiers");
    }
    return pickTopic("G04-articles-chain");
  }

  if (explicitCode === "G05") {
    if (/look forward to|used to|object to|accustomed to|dedicated to|committed to/.test(combined)) {
      return pickTopic("G05-to-ving");
    }
    if (/would you mind|\bmind\b|\bsuggest\b|\bavoid\b|\benjoy\b|\bdecide\b|\bafford\b|infinitive/.test(combined)) {
      return pickTopic("G05-gerund-vs-inf");
    }
    return pickTopic("G05-fixed-prep");
  }

  if (explicitCode === "G06") {
    return pickTopic("G06-word-forms");
  }

  if (explicitCode === "G07") {
    if (/however|nevertheless|whereas|otherwise|therefore|meanwhile|in contrast/.test(combined)) {
      return pickTopic("G07-discourse-markers");
    }
    return pickTopic("G07-contrast-reason");
  }

  if (explicitCode === "G08") {
    return pickTopic("G08-relative-clauses");
  }

  if (explicitCode === "G09") {
    if (/would rather|'d rather|\bwish\b|if only|high time/.test(combined)) {
      return pickTopic("G09-wish-would-rather");
    }
    if (/passive|bị động|was\s+\w+ed\s+by|were\s+\w+ed|be granted|be hung/.test(combined)) {
      return pickTopic("G09-passive");
    }
    return pickTopic("G09-conditionals");
  }

  if (explicitCode === "G10") {
    if (/paraphrase|đồng nghĩa|synonym|inText/i.test(combined) || input.skill === "reading" || input.skill === "listening") {
      return pickTopic("G10-phrasal-paraphrase");
    }
    return pickTopic("G10-verb-collocations");
  }

  if (explicitCode === "G11") {
    if (/informal|bạn thân|thân mật|gutted|reckon|catch up/.test(combined)) {
      return pickTopic("G11-informal-email");
    }
    return pickTopic("G11-formal-email");
  }

  // 2. Chưa gắn mã G-code (ví dụ câu hỏi Đọc hiểu, Nghe hiểu, Nối từ, Thẻ ôn tập): tự suy luận điểm cấu trúc
  if (/móc xích|this booking form|xếp câu|ordering|firstSentence/i.test(combined)) {
    return pickTopic("G04-articles-chain");
  }
  if (/look forward to|be used to|get used to/.test(combined)) {
    return pickTopic("G05-to-ving");
  }
  if (/by the time|\bhad already\b/.test(combined)) {
    return pickTopic("G01-past-perfect");
  }
  if (/should have|must have|might have/.test(combined)) {
    return pickTopic("G01-modal-perfect");
  }
  if (/would rather|'d rather|\bwish\b/.test(combined)) {
    return pickTopic("G09-wish-would-rather");
  }
  if (/\bif\s+i\s+(had|were)\b|\bunless\b|conditional|câu điều kiện/.test(combined)) {
    return pickTopic("G09-conditionals");
  }
  if (/although|despite|in spite of/.test(combined)) {
    return pickTopic("G07-contrast-reason");
  }
  if (/however|nevertheless|whereas|đổi ý|fair point/.test(combined)) {
    return pickTopic("G07-discourse-markers");
  }
  if (/dear sir|yours faithfully|with regard to|grateful if/.test(combined)) {
    return pickTopic("G11-formal-email");
  }
  if (input.skill === "reading" || input.skill === "listening") {
    return pickTopic("G10-phrasal-paraphrase");
  }
  if (input.skill === "vocab") {
    return pickTopic("G10-verb-collocations");
  }
  return pickTopic("G01-present-perfect");
}
