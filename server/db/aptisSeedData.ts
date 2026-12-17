export function buildMultiExamStarterExercises(now: string) {
  return [
    // =========================================================================
    // 1. APTIS ESOL B2 — BÀI KIỂM TRA ĐẦU VÀO (DAY 0)
    // =========================================================================
    {
      id: "diag-day0-aptis",
      examId: "aptis",
      dayNumber: 0,
      slot: "diagnostic",
      skill: "reading",
      part: "Chẩn đoán Aptis 4 bước",
      level: "B1",
      accent: null,
      title: "Kiểm tra đầu vào Aptis ESOL (15 phút · Chuẩn Hội đồng Anh)",
      summaryVi: "Đo điểm nền thang 0–50 (A2/B1/B2) cho Core Grammar-Vocab, Reading, Writing CLB & Speaking",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        steps: [
          {
            key: "reading",
            titleVi: "Bước 1 · Aptis Reading — Thông báo Câu lạc bộ (2 câu)",
            passage:
              "Welcome to the City Photography Club! Starting next month, our Saturday workshops will move from the central library to the Riverside Art Studio due to renovation work. Members who renew their annual pass before Friday will receive a 20% discount on outdoor trip fees.",
            questions: [
              {
                id: "adr1",
                prompt: "Why is the Photography Club changing its workshop location?",
                options: [
                  "The new studio is cheaper to rent on weekends.",
                  "The central library is undergoing renovation.",
                  "More members requested outdoor photography trips.",
                  "The central library closed permanently last month.",
                ],
                correctIndex: 1,
                evidence: "move from the central library to the Riverside Art Studio due to renovation work",
                explainEn: "'Due to renovation work' explains why they are moving out of the central library.",
                explainVi: "Cụm 'due to renovation work' (do sửa chữa nâng cấp) giải thích lý do chuyển địa điểm.",
              },
              {
                id: "adr2",
                prompt: "How can members get a discount on outdoor trip fees?",
                options: [
                  "By inviting a friend to Saturday workshops.",
                  "By volunteering at the Riverside Art Studio.",
                  "By renewing their yearly membership before Friday.",
                  "By bringing their own camera equipment.",
                ],
                correctIndex: 2,
                evidence: "renew their annual pass before Friday will receive a 20% discount",
                explainEn: "'Annual pass' paraphrases 'yearly membership'.",
                explainVi: "Bẫy paraphrase chuẩn Aptis: 'annual pass' = 'yearly membership' (thẻ thành viên hằng năm).",
              },
            ],
          },
          {
            key: "grammar",
            titleVi: "Bước 2 · Aptis Core Test — Grammar & Collocation (4 câu)",
            questions: [
              {
                id: "adg1",
                code: "G01",
                prompt: "I _______ a member of the Fitness Club since I moved to this neighborhood.",
                options: ["am", "was", "have been", "had been"],
                correctIndex: 2,
                explainEn: "Use Present Perfect ('have been') before 'since + Past Simple' for a state continuing to the present.",
                explainVi: "Có mốc 'since + quá khứ đơn' chỉ việc kéo dài tới hiện tại → bắt buộc dùng Hiện tại hoàn thành ('have been').",
              },
              {
                id: "adg2",
                code: "G05",
                prompt: "We would like to apologize _______ the sudden change in the timetable.",
                options: ["about", "for", "with", "to"],
                correctIndex: 1,
                explainEn: "Standard collocation: 'apologize (to someone) FOR something'.",
                explainVi: "Cấu trúc cố định hay gặp trong Email CLB: 'apologize to somebody FOR something' (xin lỗi về việc gì).",
              },
              {
                id: "adg3",
                code: "G09",
                prompt: "If the weather _______ tomorrow, the hiking trip will be postponed until Sunday.",
                options: ["worsens", "will worsen", "worsened", "would worsen"],
                correctIndex: 0,
                explainEn: "First Conditional: 'If + Present Simple (worsens), ... will + V'. Never put 'will' inside the 'if' clause.",
                explainVi: "Câu điều kiện loại 1 (có thật ở tương lai): Mệnh đề 'If' chia Hiện tại đơn ('worsens'), mệnh đề chính dùng 'will'.",
              },
              {
                id: "adg4",
                code: "G10",
                prompt: "All club members are encouraged to _______ part in the annual charity run.",
                options: ["make", "do", "get", "take"],
                correctIndex: 3,
                explainEn: "Fixed collocation: 'take part in' = participate in.",
                explainVi: "Cụm cố định: 'take part in' = 'participate in' (tham gia vào hoạt động/sự kiện CLB).",
              },
            ],
          },
          {
            key: "writing",
            titleVi: "Bước 3 · Aptis Writing — Email CLB (60–90 từ)",
            promptEn:
              "You belong to an English Book Club. The club manager sent an email saying the monthly meeting day will change from Sunday afternoon to Tuesday evening. Write a short formal email (60–90 words) to the manager explaining how you feel about this change and suggesting an alternative.",
            promptVi:
              "Bạn là thành viên CLB Đọc sách. Quản lý báo đổi lịch họp từ chiều Chủ nhật sang tối Thứ Ba. Hãy viết 1 đoạn email trang trọng ngắn (60–90 từ) nêu cảm nhận và đề xuất phương án thay thế.",
            minWords: 45,
          },
          {
            key: "speaking",
            titleVi: "Bước 4 · Aptis Speaking — Phản xạ mô tả & quan điểm (45s)",
            promptEn:
              "Tell me about the last time you attended a group activity or club event, and why group activities are important for young people.",
            promptVi:
              "Kể ngắn gọn lần gần nhất bạn tham gia hoạt động nhóm/CLB, và vì sao hoạt động nhóm quan trọng với người trẻ (gõ 3–4 câu bạn sẽ nói).",
          },
        ],
      }),
    },

    // =========================================================================
    // 2. APTIS CORE TEST — TỪ VỰNG B2 + MATCHING 5-CHỌN-10 ĐẶC TRƯNG APTIS
    // =========================================================================
    {
      id: "aptis-vocab-core1",
      examId: "aptis",
      dayNumber: 1,
      slot: "morning",
      skill: "vocab",
      part: "Aptis Core Vocab · Flashcard & Matching 5-10",
      level: "B2",
      accent: "UK",
      title: "Từ vựng tủ Aptis B2: Câu lạc bộ, Đổi lịch & Email Trang trọng",
      summaryVi: "6 cụm từ ăn điểm Writing Part 4 / Speaking + 3 bài nối từ Matching (5 chọn 10) giống hệt đề máy tính Hội đồng Anh",
      estimatedMinutes: 10,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        cards: [
          {
            id: "av1",
            kind: "phrase",
            term: "on behalf of",
            pos: "phrase",
            phonetic: "/ɒn bɪˈhɑːf ɒv/",
            a2Equivalent: "for other people",
            meaningVi: "thay mặt cho (cụm vàng mở đầu Email Formal Aptis Part 4)",
            exampleEn: "I am writing on behalf of several club members regarding the new schedule.",
            exampleVi: "Tôi viết thư này thay mặt cho một số thành viên CLB liên quan đến lịch trình mới.",
            tipEn: "Use in Aptis Writing Part 4.2 to immediately sound B2 formal.",
            tipVi: "Dùng ngay câu đầu hoặc câu 2 của Email trang trọng (Part 4.2) để bật tông B2.",
          },
          {
            id: "av2",
            kind: "phrase",
            term: "postpone / reschedule",
            pos: "verb",
            phonetic: "/pəʊstˈpəʊn/",
            a2Equivalent: "move to a later time",
            meaningVi: "hoãn lại / dời lịch (từ đồng nghĩa số 1 trong Aptis Vocab & Listening)",
            exampleEn: "Would it be possible to reschedule the workshop to Saturday morning?",
            exampleVi: "Liệu có thể dời lịch buổi workshop sang sáng thứ Bảy được không?",
            tipEn: "Aptis Synonym Task very often pairs 'delay / put off' with 'postpone'.",
            tipVi: "Trong bài nối từ đồng nghĩa Aptis, 'delay / put off' luôn đi cặp với 'postpone'.",
          },
          {
            id: "av3",
            kind: "phrase",
            term: "inconvenient",
            pos: "adjective",
            phonetic: "/ˌɪnkənˈviːniənt/",
            a2Equivalent: "not easy for my time",
            meaningVi: "bất tiện (khi phản hồi thông báo đổi giờ/tăng phí của CLB)",
            exampleEn: "Weekday evenings are quite inconvenient for members who work full-time.",
            exampleVi: "Các buổi tối trong tuần khá bất tiện cho những thành viên đi làm toàn thời gian.",
            tipEn: "Polite B2 complaint word instead of saying 'bad' or 'hard'.",
            tipVi: "Từ phàn nàn lịch sự chuẩn B2 thay vì viết 'bad' hay 'difficult'.",
          },
          {
            id: "av4",
            kind: "phrase",
            term: "full refund",
            pos: "noun phrase",
            phonetic: "/fʊl ˈriːfʌnd/",
            a2Equivalent: "give all money back",
            meaningVi: "hoàn tiền 100%",
            exampleEn: "Members who cannot attend the new date should be offered a full refund.",
            exampleVi: "Thành viên không thể tham dự ngày mới nên được hoàn tiền toàn bộ.",
            tipEn: "Common suggestion in Aptis Club emails when an event is cancelled or repriced.",
            tipVi: "Đề xuất cực hay dùng trong Writing Part 4 khi CLB hủy lịch hoặc tăng phí đột xuất.",
          },
          {
            id: "av5",
            kind: "phrase",
            term: "in the foreground / in the background",
            pos: "phrase",
            phonetic: "/ɪn ðə ˈfɔːɡraʊnd/",
            a2Equivalent: "at the front / at the back of the picture",
            meaningVi: "ở tiền cảnh (phía trước) / ở hậu cảnh (phía sau bức tranh)",
            exampleEn: "In the foreground, two colleagues are discussing a laptop screen, while in the background there is a busy café.",
            exampleVi: "Ở phía trước bức ảnh, hai đồng nghiệp đang thảo luận trước màn hình laptop, trong khi phía sau là quán cà phê đông đúc.",
            tipEn: "Must-have spatial markers for Aptis Speaking Part 2 & Part 3 photo description.",
            tipVi: "Cấu trúc bắt buộc phải có khi tả tranh 45 giây ở Aptis Speaking Part 2 & Part 3.",
          },
          {
            id: "av6",
            kind: "phrase",
            term: "take into consideration",
            pos: "verb phrase",
            phonetic: "/teɪk ˈɪntə kənˌsɪdəˈreɪʃn/",
            a2Equivalent: "think carefully about",
            meaningVi: "cân nhắc / xem xét kỹ lưỡng",
            exampleEn: "I hope you will take my suggestion into consideration before finalizing the plan.",
            exampleVi: "Tôi hy vọng ngài sẽ cân nhắc đề xuất của tôi trước khi chốt kế hoạch.",
            tipEn: "Perfect closing line for every Aptis Formal Email (Part 4.2).",
            tipVi: "Câu kết thư bách phát bách trúng cho mọi đề Email trang trọng Aptis Part 4.2.",
          },
        ],
        matchingSets: [
          {
            id: "mset-synonym",
            taskTitle: "Task 1 · Nối từ đồng nghĩa (Synonym Matching — Chuẩn Aptis Vocab)",
            instructionVi: "Chọn 1 từ trong danh sách 10 từ có nghĩa gần nhất với từ bên trái.",
            wordBank: [
              "postpone",
              "purchase",
              "assist",
              "annual",
              "mandatory",
              "fragile",
              "remote",
              "wealthy",
              "brief",
              "vacant",
            ],
            pairs: [
              {
                id: "ms1",
                prompt: "buy",
                correctWord: "purchase",
                explainEn: "'Purchase' is the B1/B2 formal synonym of 'buy'.",
                explainVi: "'Purchase' = mua (trang trọng hơn 'buy', hay gặp trong email CLB).",
              },
              {
                id: "ms2",
                prompt: "delay",
                correctWord: "postpone",
                explainEn: "'Postpone' means to delay an event to a later date.",
                explainVi: "'Postpone' = trì hoãn / dời lịch sự kiện.",
              },
              {
                id: "ms3",
                prompt: "help",
                correctWord: "assist",
                explainEn: "'Assist' means to help or support someone.",
                explainVi: "'Assist' = hỗ trợ, giúp đỡ.",
              },
              {
                id: "ms4",
                prompt: "yearly",
                correctWord: "annual",
                explainEn: "'Annual' means happening once every year.",
                explainVi: "'Annual' = hằng năm (annual fee = phí thường niên).",
              },
              {
                id: "ms5",
                prompt: "required",
                correctWord: "mandatory",
                explainEn: "'Mandatory' means compulsory or required by rules.",
                explainVi: "'Mandatory' = bắt buộc theo quy định.",
              },
            ],
          },
          {
            id: "mset-definition",
            taskTitle: "Task 2 · Nối định nghĩa (Definition Matching — Chuẩn Aptis Vocab)",
            instructionVi: "Đọc định nghĩa tiếng Anh và chọn đúng từ khớp nghĩa trong 10 phương án.",
            wordBank: [
              "venue",
              "refund",
              "agenda",
              "deadline",
              "colleague",
              "receipt",
              "luggage",
              "forecast",
              "hobby",
              "audience",
            ],
            pairs: [
              {
                id: "md1",
                prompt: "The place where a public event, concert, or meeting happens is a...",
                correctWord: "venue",
                explainEn: "A 'venue' is the exact building or location of an event.",
                explainVi: "'Venue' = địa điểm tổ chức sự kiện/buổi họp CLB.",
              },
              {
                id: "md2",
                prompt: "Money given back to you when you return a product or cancel a trip is a...",
                correctWord: "refund",
                explainEn: "A 'refund' is money paid back to a customer.",
                explainVi: "'Refund' = khoản tiền hoàn lại.",
              },
              {
                id: "md3",
                prompt: "A list of topics to be discussed at an official meeting is an...",
                correctWord: "agenda",
                explainEn: "An 'agenda' lists the items for discussion in a meeting.",
                explainVi: "'Agenda' = chương trình nghị sự / danh sách nội dung cuộc họp.",
              },
              {
                id: "md4",
                prompt: "The latest time or date by which something must be completed is a...",
                correctWord: "deadline",
                explainEn: "A 'deadline' is the final due date.",
                explainVi: "'Deadline' = hạn chót.",
              },
              {
                id: "md5",
                prompt: "A piece of paper proving that money or goods have been paid for is a...",
                correctWord: "receipt",
                explainEn: "A 'receipt' is proof of payment.",
                explainVi: "'Receipt' = biên lai / hóa đơn thanh toán.",
              },
            ],
          },
          {
            id: "mset-collocation",
            taskTitle: "Task 3 · Kết hợp từ (Collocation Matching — Chuẩn Aptis B2)",
            instructionVi: "Chọn từ ghép tự nhiên nhất với từ cho sẵn để tạo cụm B2 chuẩn bản xứ.",
            wordBank: [
              "complaint",
              "traffic",
              "discount",
              "effort",
              "decision",
              "mistake",
              "advice",
              "damage",
              "progress",
              "attention",
            ],
            pairs: [
              {
                id: "mc1",
                prompt: "heavy _______",
                correctWord: "traffic",
                explainEn: "'Heavy traffic' means many vehicles on the road.",
                explainVi: "'Heavy traffic' = giao thông đông đúc / kẹt xe.",
              },
              {
                id: "mc2",
                prompt: "pay close _______",
                correctWord: "attention",
                explainEn: "'Pay close attention (to)' is a high-frequency B2 collocation.",
                explainVi: "'Pay close attention' = chú ý kỹ lưỡng.",
              },
              {
                id: "mc3",
                prompt: "make steady _______",
                correctWord: "progress",
                explainEn: "'Make steady progress' means improving gradually and consistently.",
                explainVi: "'Make steady progress' = tiến bộ đều đặn.",
              },
              {
                id: "mc4",
                prompt: "file a formal _______",
                correctWord: "complaint",
                explainEn: "'File/lodge a formal complaint' is standard formal English.",
                explainVi: "'File a formal complaint' = gửi khiếu nại chính thức.",
              },
              {
                id: "mc5",
                prompt: "offer a generous _______",
                correctWord: "discount",
                explainEn: "'Offer a generous/steep discount' collocates naturally in club notices.",
                explainVi: "'Offer a generous discount' = đưa ra mức giảm giá hào phóng.",
              },
            ],
          },
        ],
      }),
    },

    // =========================================================================
    // 3. APTIS CORE GRAMMAR — SỬA LỖI NGỮ PHÁP TRỌNG TÂM A2 -> B2
    // =========================================================================
    {
      id: "aptis-grammar-core1",
      examId: "aptis",
      dayNumber: 1,
      slot: "morning",
      skill: "grammar",
      part: "Aptis Core Grammar · 5 bẫy hay sai",
      level: "B2",
      accent: null,
      title: "Ngữ pháp Aptis Core & Email: Thì hoàn thành, Giới từ & Cấu trúc lịch sự",
      summaryVi: "5 cấu trúc xuất hiện dày đặc trong 25 câu Core Grammar và Email trang trọng Part 4",
      estimatedMinutes: 5,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        drills: [
          {
            id: "ag1",
            code: "G05",
            wrong: "I look forward to hear from you soon.",
            fixed: "I look forward to hearing from you soon.",
            bugToken: "hear",
            fixOptions: ["hearing", "heard", "be heard"],
            correctOptionIndex: 0,
            explainEn: "In 'look forward to', 'to' is a preposition, so it must be followed by V-ing.",
            explainVi: "Trong cụm kết thư 'look forward to + V-ing', chữ 'to' là giới từ nên bắt buộc dùng 'hearing'.",
          },
          {
            id: "ag2",
            code: "G01",
            wrong: "I joined this photography club since three years ago.",
            fixed: "I have been in this photography club for three years.",
            bugToken: "joined",
            fixOptions: ["have been in", "am joining", "was joining"],
            correctOptionIndex: 0,
            explainEn: "For an action starting in the past and continuing now, use Present Perfect with 'for + duration'.",
            explainVi: "Hành động bắt đầu trong quá khứ kéo dài đến hiện tại phải dùng Hiện tại hoàn thành ('have been' + 'for three years').",
          },
          {
            id: "ag3",
            code: "G09",
            wrong: "The outdoor workshop cancelled because the heavy storm.",
            fixed: "The outdoor workshop was cancelled because of the heavy storm.",
            bugToken: "cancelled",
            fixOptions: ["was cancelled", "is cancel", "has cancel"],
            correctOptionIndex: 0,
            explainEn: "The workshop receives the action, so use passive voice 'was cancelled' (+ 'because of' before a noun phrase).",
            explainVi: "Buổi workshop 'bị hủy' nên phải chia câu bị động 'was cancelled' (và dùng 'because of' trước cụm danh từ).",
          },
          {
            id: "ag4",
            code: "G07",
            wrong: "Although the fee increased, but most members still signed up.",
            fixed: "Although the fee increased, most members still signed up.",
            bugToken: "but",
            fixOptions: ["(bỏ 'but')", "so", "and"],
            correctOptionIndex: 0,
            explainEn: "Never use 'Although' and 'but' together in the same English sentence.",
            explainVi: "Lỗi kinh điển của người Việt: Đã có 'Although' ở vế đầu thì tuyệt đối không dùng 'but' ở vế sau.",
          },
          {
            id: "ag5",
            code: "G02",
            wrong: "The number of club members have risen sharply this year.",
            fixed: "The number of club members has risen sharply this year.",
            bugToken: "have",
            fixOptions: ["has", "are", "were"],
            correctOptionIndex: 0,
            explainEn: "'The number of + plural noun' takes a SINGULAR verb ('has'). ('A number of' takes plural).",
            explainVi: "'The number of...' (Con số của...) là chủ ngữ SỐ ÍT nên đi với 'has'.",
          },
        ],
      }),
    },

    // =========================================================================
    // 4. APTIS READING PART 2 (SENTENCE ORDERING) & PART 3 (OPINION MATCHING)
    // =========================================================================
    {
      id: "aptis-reading-p23",
      examId: "aptis",
      dayNumber: 1,
      slot: "afternoon",
      skill: "reading",
      part: "Aptis Reading Part 2 & Part 3 · Ordering + Matching",
      level: "B2",
      accent: "UK",
      title: "Sắp xếp đoạn văn (Part 2) & Ghép quan điểm 4 người về Làm việc từ xa (Part 3)",
      summaryVi: "Luyện 2 dạng bài đặc sản của Aptis Reading: xếp thứ tự 5 câu mạch lạc & đọc ý kiến 4 người A/B/C/D chọn ai nói gì",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        orderingTask: {
          title: "Aptis Reading Part 2 · Sắp xếp thứ tự câu thành hướng dẫn hoàn chỉnh",
          topicVi: "Quy trình đăng ký mượn thiết bị máy ảnh tại CLB Nhiếp ảnh",
          firstSentenceFixed:
            "1. (Câu mở đầu cố định) Members of the Photography Club can borrow professional cameras free of charge for weekend trips.",
          jumbledSentences: [
            {
              id: "ord-c",
              textEn: "Once that form is submitted, the equipment coordinator will send you a confirmation email within 24 hours.",
              textVi: "Ngay khi đơn đó được gửi đi, điều phối viên thiết bị sẽ gửi email xác nhận cho bạn trong vòng 24 giờ.",
            },
            {
              id: "ord-a",
              textEn: "To request a camera, first log into your member account and fill out the online booking form.",
              textVi: "Để đăng ký mượn máy, trước tiên hãy đăng nhập tài khoản thành viên và điền vào biểu mẫu đặt lịch trực tuyến.",
            },
            {
              id: "ord-e",
              textEn: "Finally, please return the equipment before Monday noon so that other members can use it.",
              textVi: "Cuối cùng, vui lòng hoàn trả thiết bị trước trưa thứ Hai để các thành viên khác có thể sử dụng.",
            },
            {
              id: "ord-b",
              textEn: "In this form, you must specify the exact model you need and the dates of your trip.",
              textVi: "Trong biểu mẫu này, bạn phải ghi rõ dòng máy cụ thể mình cần và ngày đi dự kiến.",
            },
            {
              id: "ord-d",
              textEn: "You should bring that printed email to the studio reception on Friday afternoon to collect your gear.",
              textVi: "Bạn cần mang bản in email đó tới quầy lễ tân studio vào chiều thứ Sáu để nhận thiết bị.",
            },
          ],
          correctOrder: ["ord-a", "ord-b", "ord-c", "ord-d", "ord-e"],
          explainEn:
            "Cohesion clues: 'first... fill out the online booking form' -> 'In this form' -> 'Once that form is submitted... confirmation email' -> 'bring that printed email' -> 'Finally, please return...'",
          explainVi:
            "Mẹo liên kết câu (Cohesion) ăn điểm tuyệt đối Aptis Part 2: 'first... online booking form' → 'In this form' (lặp danh từ) → 'Once that form is submitted... confirmation email' → 'that printed email' → 'Finally, please return...'.",
        },
        paragraphs: [
          {
            id: "p1",
            label: "Person A — Minh (Graphic Designer)",
            textEn:
              "Working from home three days a week has completely transformed my productivity. Without a noisy open-plan office and a one-hour morning commute, I can concentrate deeply on creative tasks. However, junior staff still need face-to-face mentoring, so going fully remote would be a mistake.",
            textVi:
              "Làm việc tại nhà 3 ngày một tuần đã thay đổi hoàn toàn năng suất của tôi. Không còn văn phòng mở ồn ào và một tiếng đi làm buổi sáng, tôi có thể tập trung sâu vào các việc sáng tạo. Tuy nhiên, nhân viên mới vẫn cần được hướng dẫn trực tiếp, nên làm từ xa 100% sẽ là một sai lầm.",
          },
          {
            id: "p2",
            label: "Person B — Sarah (Team Manager)",
            textEn:
              "To be honest, managing a scattered team across video calls is exhausting. Spontaneous corridor conversations often solve problems in two minutes, whereas online messages drag on all afternoon. I also notice people working late into the night because the boundary between home and work disappears.",
            textVi:
              "Thành thật mà nói, quản lý một nhóm phân tán qua cuộc gọi video rất kiệt sức. Những cuộc trò chuyện ngẫu hứng ngoài hành lang thường giải quyết xong vấn đề trong 2 phút, trong khi tin nhắn online kéo dài cả buổi chiều. Tôi cũng thấy mọi người làm khuya vì ranh giới giữa nhà và công việc biến mất.",
          },
          {
            id: "p3",
            label: "Person C — David (Accountant)",
            textEn:
              "My main reason for preferring remote days is financial rather than social. Fuel prices and city-centre lunches used to eat up a huge portion of my monthly salary. As long as targets are clearly measured, employers shouldn't care where the spreadsheet is completed.",
            textVi:
              "Lý do chính khiến tôi thích ngày làm từ xa là vấn đề tài chính chứ không phải giao tiếp xã hội. Giá xăng và bữa trưa ở trung tâm thành phố từng ngốn một khoản lớn trong lương tháng của tôi. Miễn là chỉ tiêu được đo lường rõ ràng, sếp không nên bận tâm bảng tính được hoàn thành ở đâu.",
          },
          {
            id: "p4",
            label: "Person D — Lan (Software Intern)",
            textEn:
              "When I joined the company last winter, everyone stayed online and I felt quite isolated in my small rented room. I hesitated to bother senior engineers on chat whenever I got stuck. Coming into the office at least twice a week gave me the confidence to ask questions and learn faster.",
            textVi:
              "Khi tôi mới vào công ty mùa đông năm ngoái, mọi người đều làm online và tôi cảm thấy khá cô lập trong căn phòng trọ nhỏ. Tôi ngại làm phiền các kỹ sư đàn anh trên chat mỗi khi bí. Lên văn phòng ít nhất 2 buổi/tuần giúp tôi tự tin đặt câu hỏi và học nhanh hơn.",
          },
        ],
        keyPhrases: [
          {
            phrase: "concentrate deeply on",
            meaningVi: "tập trung sâu vào",
            noteEn: "concentrate on + noun/V-ing (B2 alternative to 'focus on')",
            noteVi: "Cụm động từ B2 đồng nghĩa với 'focus closely on'.",
          },
          {
            phrase: "face-to-face mentoring",
            meaningVi: "hướng dẫn kèm cặp trực tiếp",
            noteEn: "Useful noun phrase for workplace & education topics.",
            noteVi: "Cụm danh từ rất đắt giá cho cả Speaking và Writing chủ đề công việc/giáo dục.",
          },
          {
            phrase: "boundary between home and work",
            meaningVi: "ranh giới giữa nhà và công việc",
            noteEn: "blur/lose the boundary between A and B.",
            noteVi: "Dùng để nói về nhược điểm làm việc online (mất cân bằng work-life balance).",
          },
          {
            phrase: "eat up a huge portion of",
            meaningVi: "ngốn mất một phần lớn (chi phí/thời gian)",
            noteEn: "Natural B2 idiom for money or time expenses.",
            noteVi: "Cách diễn đạt tự nhiên mức B2 khi nói về chi phí đắt đỏ.",
          },
        ],
        questions: [
          {
            id: "ar1",
            paragraphId: "p2",
            prompt: "Who worries that remote workers fail to separate their personal time from working hours?",
            options: ["Person A (Minh)", "Person B (Sarah)", "Person C (David)", "Person D (Lan)"],
            correctIndex: 1,
            evidence: "working late into the night because the boundary between home and work disappears",
            paraphrase: {
              inText: "the boundary between home and work disappears",
              inAnswer: "fail to separate personal time from working hours",
            },
            explainEn: "Person B notes people work late into the night as the home/work boundary disappears.",
            explainVi: "Person B (Sarah) nhận xét ranh giới giữa nhà và công việc biến mất khiến nhân viên làm tới khuya.",
          },
          {
            id: "ar2",
            paragraphId: "p3",
            prompt: "Who values working from home mainly because it saves everyday living expenses?",
            options: ["Person A (Minh)", "Person B (Sarah)", "Person C (David)", "Person D (Lan)"],
            correctIndex: 2,
            evidence: "Fuel prices and city-centre lunches used to eat up a huge portion of my monthly salary",
            paraphrase: {
              inText: "financial... Fuel prices and city-centre lunches",
              inAnswer: "saves everyday living expenses",
            },
            explainEn: "Person C emphasizes financial savings on fuel and city-centre lunches.",
            explainVi: "Person C (David) nhấn mạnh lý do tài chính: tiết kiệm tiền xăng và ăn trưa ở trung tâm.",
          },
          {
            id: "ar3",
            paragraphId: "p4",
            prompt: "Who felt lonely and reluctant to ask for help when working exclusively online?",
            options: ["Person A (Minh)", "Person B (Sarah)", "Person C (David)", "Person D (Lan)"],
            correctIndex: 3,
            evidence: "I felt quite isolated in my small rented room. I hesitated to bother senior engineers",
            paraphrase: {
              inText: "isolated... hesitated to bother",
              inAnswer: "lonely and reluctant to ask for help",
            },
            explainEn: "'Isolated' paraphrases 'lonely', and 'hesitated' paraphrases 'reluctant'.",
            explainVi: "'Isolated' = 'lonely' (cô lập/cô đơn); 'hesitated' = 'reluctant' (ngần ngại hỏi).",
          },
          {
            id: "ar4",
            paragraphId: "p1",
            prompt: "Who believes a hybrid schedule boosts focus for experienced staff while still supporting newcomers?",
            options: ["Person A (Minh)", "Person B (Sarah)", "Person C (David)", "Person D (Lan)"],
            correctIndex: 0,
            evidence: "junior staff still need face-to-face mentoring, so going fully remote would be a mistake",
            paraphrase: {
              inText: "three days a week... junior staff still need face-to-face mentoring",
              inAnswer: "hybrid schedule... supporting newcomers",
            },
            explainEn: "Person A praises 3 remote days for focus while keeping office days for junior staff mentoring.",
            explainVi: "Person A (Minh) ủng hộ làm kết hợp (3 ngày ở nhà tập trung, còn lại lên công ty kèm nhân viên mới).",
          },
        ],
      }),
    },

    // =========================================================================
    // 5. APTIS READING PART 4 — MATCHING HEADINGS (CHUẨN B2–C)
    // =========================================================================
    {
      id: "aptis-reading-p4",
      examId: "aptis",
      dayNumber: 2,
      slot: "afternoon",
      skill: "reading",
      part: "Aptis Reading Part 4 · Matching Headings B2",
      level: "B2",
      accent: "UK",
      title: "Nối tiêu đề đoạn văn (Matching Headings): Đô thị xe đạp & Giao thông xanh",
      summaryVi: "Bài quyết định điểm B2/C của Aptis Reading Part 4 — tìm ý bao quát (Main Heading) tránh bẫy từ khóa lẻ",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        paragraphs: [
          {
            id: "p1",
            label: "Paragraph A",
            textEn:
              "For decades, expanding multi-lane highways was seen as the obvious cure for urban congestion. Yet transport planners across Europe and Asia discovered a frustrating paradox: building wider roads simply encouraged more residents to buy private cars, restoring traffic jams within a few years.",
            textVi:
              "Suốt nhiều thập kỷ, mở rộng cao tốc nhiều làn từng được coi là liều thuốc hiển nhiên cho nạn kẹt xe đô thị. Thế nhưng các nhà quy hoạch giao thông khắp Âu Á đã phát hiện một nghịch lý đáng nản: xây đường rộng hơn chỉ càng khuyến khích người dân mua thêm xe hơi cá nhân, khiến tắc đường quay lại chỉ sau vài năm.",
          },
          {
            id: "p2",
            label: "Paragraph B",
            textEn:
              "Painting a thin white line along the edge of a busy street is rarely enough to persuade hesitant commuters to cycle. Surveys consistently reveal that parents and older adults only switch to two wheels when bike lanes are physically separated from heavy trucks and buses by concrete kerbs or trees.",
            textVi:
              "Chỉ kẻ một vạch sơn trắng mỏng dọc mép đường đông đúc hiếm khi đủ thuyết phục người đi làm còn do dự chuyển sang đạp xe. Các khảo sát liên tục chỉ ra rằng phụ huynh và người lớn tuổi chỉ chuyển sang xe hai bánh khi làn xe đạp được ngăn cách vật lý khỏi xe tải và xe buýt bằng dải phân cách bê tông hoặc hàng cây.",
          },
          {
            id: "p3",
            label: "Paragraph C",
            textEn:
              "Shopkeepers often protest when car parking spaces in front of their stores are replaced by cycle tracks. In practice, however, cyclists and pedestrians stop far more frequently at local bakeries and cafés than drivers rushing past, leading to higher retail turnover within twelve months.",
            textVi:
              "Chủ cửa hàng thường phản đối khi chỗ đậu ô tô trước tiệm bị thay bằng làn xe đạp. Tuy nhiên trên thực tế, người đi xe đạp và đi bộ ghé vào các tiệm bánh, quán cà phê địa phương thường xuyên hơn hẳn tài xế phóng vụt qua, giúp doanh thu bán lẻ tăng cao hơn chỉ sau 12 tháng.",
          },
        ],
        keyPhrases: [
          {
            phrase: "urban congestion",
            meaningVi: "ùn tắc giao thông đô thị",
            noteEn: "B2 formal synonym for 'traffic jams in cities'.",
            noteVi: "Từ học thuật B2 thay cho 'city traffic jams'.",
          },
          {
            phrase: "physically separated from",
            meaningVi: "được ngăn cách vật lý khỏi...",
            noteEn: "Passive adjective phrase describing safe infrastructure.",
            noteVi: "Cụm từ mô tả hạ tầng an toàn rất rõ nghĩa.",
          },
          {
            phrase: "retail turnover",
            meaningVi: "doanh thu bán lẻ",
            noteEn: "Business/economic B2 term meaning total sales revenue.",
            noteVi: "Thuật ngữ B2 chỉ doanh số bán hàng của cửa tiệm.",
          },
        ],
        questions: [
          {
            id: "ah1",
            paragraphId: "p1",
            prompt: "Choose the best heading for Paragraph A:",
            options: [
              "Why building bigger roads fails to solve traffic jams",
              "The rising cost of manufacturing private cars",
              "How European drivers pass their driving tests",
              "A new smartphone app for highway commuters",
            ],
            correctIndex: 0,
            evidence: "building wider roads simply encouraged more residents to buy private cars, restoring traffic jams",
            paraphrase: {
              inText: "building wider roads... restoring traffic jams",
              inAnswer: "building bigger roads fails to solve traffic jams",
            },
            explainEn: "Paragraph A explains the paradox that wider highways attract more cars and bring back congestion.",
            explainVi: "Đoạn A giải thích nghịch lý: mở đường to hơn lại thu hút thêm ô tô và làm kẹt xe tái diễn.",
          },
          {
            id: "ah2",
            paragraphId: "p2",
            prompt: "Choose the best heading for Paragraph B:",
            options: [
              "Teaching primary school children how to ride safely",
              "Protected infrastructure as the key to attracting cyclists",
              "Why buses are faster than bicycles in winter",
              "Reducing the price of electric bicycles",
            ],
            correctIndex: 1,
            evidence: "only switch to two wheels when bike lanes are physically separated from heavy trucks",
            paraphrase: {
              inText: "bike lanes are physically separated",
              inAnswer: "Protected infrastructure",
            },
            explainEn: "Paragraph B focuses on physical barriers (protected lanes) convincing hesitant people to cycle.",
            explainVi: "Đoạn B nhấn mạnh hạ tầng có dải phân cách bảo vệ mới là chìa khóa thuyết phục người dân đạp xe.",
          },
          {
            id: "ah3",
            paragraphId: "p3",
            prompt: "Choose the best heading for Paragraph C:",
            options: [
              "A shortage of bakeries in modern city centres",
              "Penalties for illegal car parking on weekends",
              "Unexpected commercial benefits for neighbourhood businesses",
              "How delivery trucks supply local supermarkets",
            ],
            correctIndex: 2,
            evidence: "leading to higher retail turnover within twelve months",
            paraphrase: {
              inText: "higher retail turnover",
              inAnswer: "Unexpected commercial benefits",
            },
            explainEn: "Despite initial protests, local shops experience higher sales revenue from cyclists.",
            explainVi: "Trái với nỗi lo ban đầu của chủ tiệm, làn xe đạp mang lại lợi ích thương mại bất ngờ (tăng doanh thu).",
          },
        ],
      }),
    },

    // =========================================================================
    // 6. APTIS LISTENING — NGHE 2 LẦN CHUẨN HỘI ĐỒNG ANH (UK / US / AU)
    // =========================================================================
    {
      id: "aptis-listening-d1",
      examId: "aptis",
      dayNumber: 1,
      slot: "morning",
      skill: "listening",
      part: "Aptis Listening Part 1–3 · Hội thoại & Thái độ B2",
      level: "B2",
      accent: "UK",
      title: "Thông báo CLB Thể thao & Thảo luận đổi địa điểm Hội thảo (UK / AU)",
      summaryVi: "Luyện chế độ Phòng thi Aptis (Nghe tối đa 2 lần) + bắt bẫy đổi ý phút chót & nhận diện thái độ người nói",
      estimatedMinutes: 10,
      source: "seed",
      createdAt: now,
      audioUrl: "/api/tts/exercise/aptis-listening-d1",
      contentJson: JSON.stringify({
        maxExamPlays: 2,
        accentNoteVi: "Giọng Anh-Anh (UK) kết hợp Anh-Úc (AU) chuẩn ngân hàng đề Aptis British Council",
        segments: [
          {
            speaker: "Receptionist (UK)",
            accent: "UK",
            gender: "female",
            textEn:
              "Hello Mark, this is Claire from the Sports Club. Your tennis court booking for Thursday at six thirty has been moved to seven fifteen because the floodlights are being repaired.",
            textVi:
              "Chào Mark, tôi là Claire từ CLB Thể thao. Lịch đặt sân tennis của bạn lúc 6h30 thứ Năm đã được dời sang 7h15 vì hệ thống đèn pha đang được sửa chữa.",
          },
          {
            speaker: "Liam (AU)",
            accent: "AU",
            gender: "male",
            textEn:
              "Have you seen the two venues for our company workshop? The Grand Hotel has spacious conference rooms, though their catering fee is ridiculously overpriced. Personally, I'd rather book the Innovation Hub near the station.",
            textVi:
              "Bạn đã xem 2 địa điểm cho buổi hội thảo công ty chưa? Khách sạn Grand có phòng họp rộng rãi, nhưng phí tiệc trà của họ đắt vô lý. Cá nhân tôi thà đặt Innovation Hub gần nhà ga còn hơn.",
          },
          {
            speaker: "Hannah (UK)",
            accent: "UK",
            gender: "female",
            textEn:
              "I agree the hotel charges too much for lunch, Liam, and being right next to the train station makes the Innovation Hub far more convenient for visiting clients. Let's confirm that one today.",
            textVi:
              "Tôi đồng ý là khách sạn tính phí bữa trưa quá đắt, Liam ạ, và việc nằm ngay cạnh ga tàu giúp Innovation Hub tiện lợi hơn hẳn cho khách hàng ghé thăm. Hãy chốt chỗ đó ngay hôm nay đi.",
          },
        ],
        dictationIndices: [0, 2],
        questions: [
          {
            id: "al1",
            segmentIndex: 0,
            prompt: "What time will Mark's tennis session start on Thursday?",
            options: ["6:15 PM", "6:30 PM", "7:15 PM", "7:30 PM"],
            correctIndex: 2,
            paraphrase: {
              inText: "moved from six thirty to seven fifteen",
              inAnswer: "7:15 PM",
            },
            explainEn: "6:30 was the original booking; it has been moved to 7:15.",
            explainVi: "Bẫy số liệu kinh điển ở Aptis Part 1: 6:30 là giờ cũ, giờ mới đã dời sang là 7:15.",
          },
          {
            id: "al2",
            segmentIndex: 1,
            prompt: "What is Liam's criticism of the Grand Hotel?",
            options: [
              "Its conference rooms are too small.",
              "Its food and drink service is far too expensive.",
              "It is located too far from the airport.",
              "It is already fully booked this month.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "catering fee is ridiculously overpriced",
              inAnswer: "food and drink service is far too expensive",
            },
            explainEn: "'Catering fee' refers to food/drink service, and 'overpriced' means too expensive.",
            explainVi: "'Catering fee' = chi phí phục vụ ăn uống; 'ridiculously overpriced' = quá đắt đỏ.",
          },
          {
            id: "al3",
            segmentIndex: 2,
            prompt: "Which point do BOTH speakers agree on regarding the Innovation Hub?",
            options: [
              "It offers free parking for all employees.",
              "It is better priced and easier to reach by public transport.",
              "It has larger rooms than the Grand Hotel.",
              "They should wait until next week to decide.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "hotel charges too much... right next to the train station",
              inAnswer: "better priced and easier to reach by public transport",
            },
            explainEn: "Both agree on avoiding the hotel's high cost and choosing the Hub near the train station.",
            explainVi: "Dạng câu hỏi Aptis Part 3 (2 người cùng đồng tình điểm nào): tránh chi phí đắt của khách sạn và chọn Hub sát ga tàu.",
          },
        ],
      }),
    },
    {
      id: "aptis-listening-d2",
      examId: "aptis",
      dayNumber: 2,
      slot: "morning",
      skill: "listening",
      part: "Aptis Listening Part 2 & Part 4 · Monologue Attitude B2",
      level: "B2",
      accent: "US",
      title: "Độc thoại chia sẻ thói quen đọc sách & Bài nói chuyên gia về Giấc ngủ (US / UK)",
      summaryVi: "Luyện Aptis Listening Part 2 & Part 4 (câu hỏi suy luận thái độ & lời khuyên ngầm — chốt mốc ≥ 38/50 B2/C)",
      estimatedMinutes: 10,
      source: "seed",
      createdAt: now,
      audioUrl: "/api/tts/exercise/aptis-listening-d2",
      contentJson: JSON.stringify({
        maxExamPlays: 2,
        accentNoteVi: "Kết hợp giọng Anh-Mỹ (US) và Anh-Anh (UK) tốc độ chuẩn B2 Hội đồng Anh (được nghe 2 lần)",
        segments: [
          {
            speaker: "Speaker A — Elena (US)",
            accent: "US",
            gender: "female",
            textEn:
              "I used to buy dozens of paperbacks every year, though my tiny apartment ran out of shelf space ages ago. Switching to an e-reader during my train commute meant I could carry a whole library in my coat pocket without straining my eyes.",
            textVi:
              "Tôi từng mua hàng tá sách giấy mỗi năm, nhưng căn hộ nhỏ xíu của tôi hết chỗ để kệ từ lâu rồi. Chuyển sang máy đọc sách khi đi tàu đi làm giúp tôi mang cả thư viện trong túi áo khoác mà không mỏi mắt.",
          },
          {
            speaker: "Dr. Gareth — Sleep Researcher (UK)",
            accent: "UK",
            gender: "male",
            textEn:
              "Many office workers assume they can catch up on lost sleep by staying in bed until noon on Sundays. In reality, shifting your wake-up time by four hours confuses your internal body clock and makes Monday mornings feel even worse. Keeping a steady wake-up hour—even at weekends—is far more restorative.",
            textVi:
              "Nhiều nhân viên văn phòng tưởng rằng có thể ngủ bù cuối tuần bằng cách nằm đến trưa Chủ nhật. Thực tế, xê dịch giờ thức dậy tới 4 tiếng làm rối loạn đồng hồ sinh học và khiến sáng thứ Hai càng mệt hơn. Giữ giờ thức dậy cố định kể cả cuối tuần mới thực sự giúp hồi phục.",
          },
        ],
        dictationIndices: [0, 1],
        questions: [
          {
            id: "al2_1",
            segmentIndex: 0,
            prompt: "Why did Elena switch from printed books to an e-reader?",
            options: [
              "Printed books became too expensive for her budget.",
              "Her local bookshop closed down last year.",
              "She lacked storage space at home and wanted portability while commuting.",
              "Her doctor advised her to stop reading on trains.",
            ],
            correctIndex: 2,
            paraphrase: {
              inText: "ran out of shelf space... carry a whole library in my coat pocket",
              inAnswer: "lacked storage space at home and wanted portability",
            },
            explainEn: "'Ran out of shelf space' = lacked storage space; 'in my coat pocket' = portability.",
            explainVi: "'Ran out of shelf space' = hết chỗ chứa ở nhà; mang trong túi áo khi đi tàu = tiện mang theo.",
          },
          {
            id: "al2_2",
            segmentIndex: 1,
            prompt: "What does Dr. Gareth warn against doing on Sundays?",
            options: [
              "Drinking coffee after midday.",
              "Waking up much later than your normal weekday schedule.",
              "Exercising outdoors in cold weather.",
              "Taking a twenty-minute afternoon nap.",
            ],
            correctIndex: 1,
            paraphrase: {
              inText: "staying in bed until noon... shifting your wake-up time by four hours",
              inAnswer: "waking up much later than your normal weekday schedule",
            },
            explainEn: "He warns that sleeping until noon shifts your wake-up time by four hours and disrupts your body clock.",
            explainVi: "Tiến sĩ cảnh báo việc ngủ nướng tới trưa Chủ nhật làm lệch nhịp sinh học khiến thứ Hai mệt hơn.",
          },
          {
            id: "al2_3",
            segmentIndex: 1,
            prompt: "What is Dr. Gareth's main recommendation for better energy?",
            options: [
              "Getting up at roughly the same time every day of the week.",
              "Going to bed before nine o'clock every night.",
              "Buying a firmer mattress and darker curtains.",
              "Working from home on Monday mornings.",
            ],
            correctIndex: 0,
            paraphrase: {
              inText: "Keeping a steady wake-up hour—even at weekends",
              inAnswer: "Getting up at roughly the same time every day",
            },
            explainEn: "'Steady wake-up hour even at weekends' means waking up at a consistent time all week.",
            explainVi: "'Steady wake-up hour—even at weekends' = thức dậy cố định một khung giờ cả tuần.",
          },
        ],
      }),
    },

    // =========================================================================
    // 7. APTIS WRITING FULL 4 PARTS — TRAVEL & PHOTOGRAPHY CLUB (CHUẨN 50 PHÚT)
    // =========================================================================
    {
      id: "aptis-writing-club1",
      examId: "aptis",
      dayNumber: 1,
      slot: "afternoon",
      skill: "writing",
      part: "Aptis Writing Full 4 Parts · Outdoor & Travel Club",
      level: "B2",
      accent: "UK",
      title: "Đề chuẩn Aptis Writing 4 Parts: CLB Du lịch & Dã ngoại (Part 1 → Part 4 Cặp Email)",
      summaryVi: "Làm trọn vẹn 4 phần liên hoàn trong 1 đề giống hệt phòng thi: Trả lời ngắn → Điền đơn → Chat CLB → Viết 2 Email (Bạn thân 50 từ & Quản lý 120–150 từ)",
      estimatedMinutes: 35,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        templateId: "aptis-part4-dual",
        minWords: 220,
        safeWords: 290,
        suggestedMinutes: 35,
        minParagraphs: 4,
        promptEn:
          "You have just joined the **Aptis Outdoor & Travel Club**. Complete all 4 parts below:\n• **Part 1**: Answer 5 short messages from another member (1–5 words each).\n• **Part 2**: Tell us why you joined the Travel Club (20–30 words).\n• **Part 3**: Reply to 3 questions in the club chat room (30–40 words each).\n• **Part 4**: Read the club manager's notice: *\"Dear members, due to rising transport costs, next month's mountain camping trip fee will increase by 40%, and departure will change from Saturday morning to Friday afternoon.\"* Write **(4.1)** an informal email to your friend (~50 words) and **(4.2)** a formal email to the club manager (120–150 words) expressing your feelings and suggesting alternatives.",
        promptVi:
          "Bạn vừa gia nhập **CLB Du lịch & Dã ngoại (Outdoor & Travel Club)**. Hoàn thành đủ 4 phần:\n• **Part 1**: Trả lời ngắn 5 câu thông tin cơ bản (1–5 từ/câu).\n• **Part 2**: Điền lý do bạn tham gia CLB (20–30 từ).\n• **Part 3**: Trả lời 3 tin nhắn trong phòng Chat CLB (30–40 từ/câu).\n• **Part 4 (Quyết định điểm B2)**: Quản lý CLB thông báo *chuyến cắm trại tháng sau tăng phí 40% và đổi giờ khởi hành từ sáng Thứ Bảy sang chiều Thứ Sáu*. Hãy viết **4.1 Email thân mật cho bạn thân (~50 từ)** và **4.2 Email trang trọng cho Quản lý CLB (120–150 từ)** nêu cảm nhận và đề xuất giải pháp.",
        aptisParts: [
          {
            id: "p1",
            label: "Part 1 · Short Messages (1–5 từ/câu)",
            hintVi: "Viết cực ngắn, đúng trọng tâm 1–5 từ mỗi dòng (không cần câu phức).",
            minWords: 8,
            maxWords: 30,
            placeholder:
              "1. Where are you from? -> Ho Chi Minh City.\n2. What is your favourite season? -> Autumn.\n3. How do you usually travel to work? -> By motorbike.\n4. What hobby do you enjoy on weekends? -> Taking landscape photos.\n5. What foreign food do you like? -> Japanese sushi.",
            questions: [
              "1. Where do you live?",
              "2. What is your favourite season for travelling?",
              "3. How do you usually commute to work or school?",
              "4. What do you enjoy doing in your free time?",
              "5. Which country would you love to visit?",
            ],
          },
          {
            id: "p2",
            label: "Part 2 · Form Filling (20–30 từ)",
            promptEn: "Please write why you are interested in joining the Outdoor & Travel Club.",
            hintVi: "Viết 2 câu gọn gàng (20–30 từ): nêu sở thích khám phá thiên nhiên và mong muốn kết bạn cùng đam mê.",
            minWords: 20,
            maxWords: 35,
            placeholder: "I joined this club because I am passionate about exploring nature and hiking. Moreover, I hope to meet like-minded friends and share useful budget travel tips.",
          },
          {
            id: "p3",
            label: "Part 3 · Club Chat Room (3 câu × 30–40 từ)",
            promptEn:
              "Sam: Hi! Welcome to the club. How did you hear about us?\nMaya: I prefer travelling in a small group rather than alone. What about you?\nLeo: What do you think of the club's plan to organize more winter hiking trips?",
            hintVi: "Trả lời từng người Sam / Maya / Leo, mỗi câu khoảng 30–40 từ (tổng 90–120 từ), giọng văn thân thiện tự nhiên.",
            minWords: 85,
            maxWords: 135,
            placeholder:
              "To Sam: ...\n\nTo Maya: ...\n\nTo Leo: ...",
          },
          {
            id: "p4_informal",
            label: "Part 4.1 · Email Thân mật cho Bạn thân (~50 từ)",
            promptEn:
              "Write an email to your friend (who is also in the club) about the 40% fee increase and the new Friday afternoon departure time. Write about 50 words.",
            hintVi: "Dùng từ viết tắt (I'm, can't, let's), phrasal verbs, bắt đầu bằng 'Hi Alex,' — tuyệt đối KHÔNG chép văn phong trang trọng vào đây!",
            minWords: 40,
            maxWords: 65,
            placeholder: "Hi Alex,\nHave you seen the club's latest email?...",
          },
          {
            id: "p4_formal",
            label: "Part 4.2 · Email Trang trọng cho Quản lý CLB (120–150 từ · Trọng số B2 cao nhất)",
            promptEn:
              "Write a formal email to the Club Manager explaining how members feel about the 40% price hike and the Friday departure, and suggest two practical solutions. Write 120–150 words.",
            hintVi: "Bắt đầu 'Dear Sir or Madam,' / 'Dear Club Manager,', KHÔNG viết tắt, dùng cấu trúc B2: 'I am writing with regard to...', 'On behalf of...', 'I would be grateful if you could...', kết bằng 'Yours faithfully,'.",
            minWords: 115,
            maxWords: 165,
            placeholder: "Dear Club Manager,\nI am writing with regard to your recent announcement concerning...",
          },
        ],
        targetVocab: [
          "with regard to",
          "on behalf of",
          "inconvenient",
          "reschedule",
          "full refund",
          "take into consideration",
        ],
      }),
    },

    // =========================================================================
    // 8. APTIS WRITING PART 4 CHUYÊN SÂU — FITNESS CLUB (CẶP EMAIL ĂN CHẮC B2)
    // =========================================================================
    {
      id: "aptis-writing-club2",
      examId: "aptis",
      dayNumber: 2,
      slot: "afternoon",
      skill: "writing",
      part: "Aptis Writing Part 4 Focus · Fitness Club",
      level: "B2",
      accent: "UK",
      title: "Chuyên đề ăn điểm B2 Aptis: Cặp Email Đóng cửa Hồ bơi & Tăng phí CLB Thể thao",
      summaryVi: "Luyện riêng Part 4 (chiếm điểm phân hóa B1 vs B2 mạnh nhất): chuyển tông mượt mà giữa Informal (50 từ) và Formal (120–150 từ)",
      estimatedMinutes: 20,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        templateId: "aptis-part4-dual",
        minWords: 160,
        safeWords: 200,
        suggestedMinutes: 20,
        minParagraphs: 3,
        promptEn:
          "Notice from **City Fitness Club**: *\"Dear members, the indoor swimming pool will be closed for six weeks for maintenance starting Monday. During this period, monthly membership fees will remain unchanged.\"* Write **(1) an informal email to your friend (~50 words)** and **(2) a formal email to the customer service manager (120–150 words)**.",
        promptVi:
          "Thông báo từ **CLB Thể hình Thành phố**: *\"Hồ bơi trong nhà sẽ đóng cửa 6 tuần để bảo trì từ thứ Hai tới, nhưng phí hội viên hằng tháng vẫn giữ nguyên không giảm.\"* Hãy viết **(1) Email cho bạn thân (~50 từ)** và **(2) Email trang trọng gửi Quản lý CSKH (120–150 từ)** phản ánh sự bất hợp lý và đề xuất giảm phí hoặc gia hạn thẻ.",
        aptisParts: [
          {
            id: "p4_informal",
            label: "Task 4.1 · Email cho bạn thân (~50 từ · Informal)",
            promptEn: "Write to your friend Minh who swims with you every week (~50 words).",
            hintVi: "Giọng tự nhiên đời thường: 'Hi Minh, Bad news! Did you hear that...' + rủ chuyển sang chạy bộ hoặc hỏi ý bạn.",
            minWords: 40,
            maxWords: 65,
            placeholder: "Hi Minh,\nBad news! Have you heard about the pool closing for six weeks?...",
          },
          {
            id: "p4_formal",
            label: "Task 4.2 · Email gửi Quản lý CLB (120–150 từ · Formal B2)",
            promptEn:
              "Write to the Club Manager expressing disappointment about paying full price while the pool is closed, and suggest either a temporary discount or extending memberships by six weeks (120–150 words).",
            hintVi: "Chia 3 đoạn rõ ràng: Mở bài nêu lý do viết thư -> Thân bài nêu bất cập & 2 giải pháp -> Kết thư lịch sự.",
            minWords: 115,
            maxWords: 165,
            placeholder: "Dear Sir or Madam,\nI am writing with reference to your announcement regarding the six-week closure of the indoor swimming pool...",
          },
        ],
        targetVocab: [
          "with reference to",
          "express my disappointment",
          "extend our membership",
          "partial discount",
          "look forward to hearing",
        ],
      }),
    },

    // =========================================================================
    // 9. APTIS SPEAKING PART 1, PART 2 (TẢ TRANH), PART 3 (SO SÁNH 2 TRANH), PART 4
    // =========================================================================
    {
      id: "aptis-speaking-p1",
      examId: "aptis",
      dayNumber: 1,
      slot: "evening",
      skill: "speaking",
      part: "Aptis Speaking Part 1 · 3 câu × 30s",
      level: "B1",
      accent: "UK",
      title: "Phản xạ cá nhân 30 giây: Thói quen buổi sáng, Thời tiết & Cuối tuần",
      summaryVi: "3 câu hỏi mở màn Aptis Speaking (không có thời gian chuẩn bị, nói gọn 30s/câu = ~4 câu tiếng Anh trôi chảy)",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "part1",
        prepSeconds: 0, // Đề thật Part 1 không có thời gian chuẩn bị: nghe câu hỏi → bíp → nói
        speakSeconds: 90,
        topic: "Personal Information & Daily Life (3 × 30s)",
        questions: [
          "Please tell me about your typical morning routine. (30s)",
          "What kind of weather do you enjoy most, and why? (30s)",
          "Tell me about your plans for this coming weekend. (30s)",
        ],
        ideaHints: [
          "Công thức 30s vừa khít cho Aptis Part 1: 1 câu trả lời trực tiếp + 1 câu giải thích lý do + 1 ví dụ cụ thể hôm qua/tuần tới.",
          "Tránh trả lời cụt 1 câu rồi im lặng 20 giây — hãy kéo dài bằng 'For instance, on weekdays I usually...'.",
        ],
      }),
    },
    {
      id: "aptis-speaking-p2",
      examId: "aptis",
      dayNumber: 1,
      slot: "evening",
      skill: "speaking",
      part: "Aptis Speaking Part 2 · Mô tả Tranh (45s × 3)",
      level: "B2",
      accent: "UK",
      title: "Mô tả Bức tranh (45s): Làm việc nhóm tại quán cà phê & Thảo luận dự án",
      summaryVi: "Đúng đề thi thật Aptis Part 2: Quan sát bức ảnh trực quan trên màn hình → Câu 1 Tả tranh (45s) + Câu 2 & 3 Mở rộng trải nghiệm cá nhân (45s)",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "aptis_part2",
        prepSeconds: 0, // Đề thật Part 2 không có thời gian chuẩn bị
        speakSeconds: 135,
        topic: "Describing a Photograph — Teamwork in a Modern Café",
        visualScenes: [
          {
            id: "cafe-teamwork",
            label: "Photograph · Working Together in a Café",
            captionVi: "Hai người trẻ đang ngồi cạnh cửa sổ quán cà phê sáng sủa, cùng chỉ vào biểu đồ trên laptop, trên bàn có 2 ly cà phê và sổ ghi chép; phía sau là quầy pha chế và kệ cây xanh.",
          },
        ],
        questions: [
          "1. Describe this picture in detail. (45 seconds)",
          "2. Tell me about a time when you worked with someone else on an important project. (45 seconds)",
          "3. Why do many people today enjoy studying or working in cafés instead of staying at home? (45 seconds)",
        ],
        ideaHints: [
          "Khung tả tranh 45s bất bại (Câu 1): Tổng quan ('This picture shows...') → Tiền cảnh ('In the foreground, I can see two young colleagues...') → Hậu cảnh ('In the background, there is...') → Suy đoán cảm xúc ('They seem deeply focused and enthusiastic, perhaps preparing a presentation.').",
          "Câu 2 (Kể kỷ niệm 45s): Dùng quá khứ đơn + kết quả ('Last semester, I teamed up with a classmate...').",
          "Câu 3 (Quan điểm B2 45s): Nêu 2 lý do ('First, the ambient noise boosts creativity... Second, it prevents the isolation of staying in a bedroom all day.').",
        ],
      }),
    },
    {
      id: "aptis-speaking-p3",
      examId: "aptis",
      dayNumber: 2,
      slot: "evening",
      skill: "speaking",
      part: "Aptis Speaking Part 3 · So sánh 2 Tranh (45s × 3)",
      level: "B2",
      accent: "UK",
      title: "So sánh 2 Bức tranh (45s): Học trên giảng đường truyền thống vs Tự học Online tại nhà",
      summaryVi: "Phần ăn điểm B2 quan trọng của Aptis Speaking: Dùng từ nối đối lập (Whereas / While / In contrast) so sánh trực tiếp 2 bức ảnh trên màn hình",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "aptis_part3",
        prepSeconds: 0, // Đề thật Part 3 không có thời gian chuẩn bị
        speakSeconds: 135,
        topic: "Comparing Two Photographs — Classroom vs Online Learning",
        visualScenes: [
          {
            id: "lecture-hall",
            label: "Picture A · University Classroom",
            captionVi: "Giảng đường đông sinh viên giơ tay thảo luận trực tiếp cùng giảng viên đứng trước bảng trắng.",
          },
          {
            id: "home-online-study",
            label: "Picture B · Studying Online at Home",
            captionVi: "Một học viên đeo tai nghe ngồi học một mình trước màn hình máy tính trong phòng riêng yên tĩnh buổi tối.",
          },
        ],
        questions: [
          "1. Tell me what you see in the two pictures. (Compare & contrast — 45 seconds)",
          "2. Which of these two ways of learning would you prefer for preparing for an English exam? (45 seconds)",
          "3. Do you think online courses will completely replace traditional universities in the future? (45 seconds)",
        ],
        ideaHints: [
          "Khung so sánh 2 tranh B2 (Câu 1): Điểm chung ('Both pictures illustrate different ways of learning...') → Đối lập ('In the first picture, students are interacting face-to-face..., whereas the second picture shows an individual studying independently with headphones at home.').",
          "Nhớ dùng ít nhất 2 từ nối đối lập B2: 'while', 'whereas', 'in contrast', 'on the other hand'.",
        ],
      }),
    },
    {
      id: "aptis-speaking-p4",
      examId: "aptis",
      dayNumber: 3,
      slot: "evening",
      skill: "speaking",
      part: "Aptis Speaking Part 4 · Nói dài B2 (1p chuẩn bị + 2p nói)",
      level: "B2",
      accent: "UK",
      title: "Lượt nói dài 2 phút (Part 4 B2): Vượt qua một thử thách khó khăn",
      summaryVi: "Giống hệt phòng thi Aptis Part 4 (không có tranh): 60 giây ghi chú nhanh trên giấy nháp → Nói liên tục 120 giây gộp trọn 3 câu hỏi trên màn hình",
      estimatedMinutes: 12,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        partType: "aptis_part4",
        prepSeconds: 60,
        speakSeconds: 120,
        topic: "Overcoming a Difficult Challenge (1m Prep · 2m Long Turn)",
        questions: [
          "1. Tell me about a time when you faced a difficult challenge at work or in your studies.",
          "2. How did you feel during that experience, and how did you overcome it?",
          "3. Why do you think facing challenges is important for personal growth?",
        ],
        ideaHints: [
          "Chia đúng 120 giây làm 3 chặng (40s/câu): 0:00–0:40 Bối cảnh thử thách → 0:40–1:20 Cảm xúc & Cách vượt qua → 1:20–2:00 Bài học khái quát mức B2.",
          "Cấu trúc ăn điểm B2 ở Part 4: 'Looking back on that experience, had I not pushed myself, I wouldn't have gained...'",
        ],
      }),
    },

    // =========================================================================
    // 10. ĐỀ KHỞI ĐỘNG SẴN CHO KHUNG IELTS (SẴN SÀNG KHI CHUYỂN QUA IELTS SAU NÀY)
    // =========================================================================
    {
      id: "diag-day0-ielts",
      examId: "ielts",
      dayNumber: 0,
      slot: "diagnostic",
      skill: "reading",
      part: "IELTS Placement Diagnostic",
      level: "B2",
      accent: null,
      title: "Kiểm tra đầu vào IELTS Academic (15 phút · Thang Band 0–9.0)",
      summaryVi: "Đánh giá nhanh Band điểm nền IELTS 4 kỹ năng trước khi mở lộ trình",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        steps: [
          {
            key: "reading",
            titleVi: "Bước 1 · IELTS Reading — Academic Excerpt (2 câu)",
            passage:
              "Recent neuroscientific studies suggest that bilingualism delays cognitive decline in older adults. Regularly switching between two linguistic systems strengthens executive control networks in the prefrontal cortex.",
            questions: [
              {
                id: "idr1",
                prompt: "According to the excerpt, what benefit is linked to speaking two languages?",
                options: [
                  "Faster childhood physical growth.",
                  "Slower age-related cognitive decline.",
                  "Elimination of all memory disorders.",
                  "Higher musical pitch recognition.",
                ],
                correctIndex: 1,
                evidence: "bilingualism delays cognitive decline in older adults",
                explainEn: "'Delays cognitive decline' matches 'slower age-related cognitive decline'.",
                explainVi: "'Delays cognitive decline' = làm chậm sự suy giảm nhận thức do tuổi tác.",
              },
            ],
          },
          {
            key: "grammar",
            titleVi: "Bước 2 · Academic Grammar & Coherence (2 câu)",
            questions: [
              {
                id: "idg1",
                code: "G08",
                prompt: "Cities _______ invest heavily in public transit tend to report lower carbon emissions.",
                options: ["where", "who", "which", "whom"],
                correctIndex: 2,
              },
              {
                id: "idg2",
                code: "G09",
                prompt: "Rarely _______ such dramatic shifts in global temperature been recorded within a single century.",
                options: ["has", "have", "did", "were"],
                correctIndex: 1,
              },
            ],
          },
          {
            key: "writing",
            titleVi: "Bước 3 · IELTS Writing Task 2 — Mini Paragraph (70–100 từ)",
            promptEn:
              "Some people believe university education should be free for everyone. Write one body paragraph (70–100 words) explaining your main argument with a clear example.",
            promptVi:
              "Viết 1 đoạn thân bài IELTS Task 2 (70–100 từ) nêu luận điểm và ví dụ về việc miễn học phí đại học.",
            minWords: 50,
          },
          {
            key: "speaking",
            titleVi: "Bước 4 · IELTS Speaking Part 2 — Mini Cue Card",
            promptEn:
              "Describe a skill you learned recently that has been useful in your daily life, and explain how you learned it.",
            promptVi:
              "Mô tả một kỹ năng hữu ích bạn mới học gần đây và cách bạn đã rèn luyện nó.",
          },
        ],
      }),
    },
    {
      id: "ielts-writing-t2-d1",
      examId: "ielts",
      dayNumber: 1,
      slot: "afternoon",
      skill: "writing",
      part: "IELTS Writing Task 2 · Opinion Essay",
      level: "B2",
      accent: "UK",
      title: "IELTS Task 2: Artificial Intelligence in Modern Workplaces (250+ words)",
      summaryVi: "Bài luận học thuật chuẩn IELTS Band 6.5+ (4 đoạn, từ vựng Academic & câu phức)",
      estimatedMinutes: 40,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        templateId: "task2-opinion",
        minWords: 250,
        safeWords: 280,
        suggestedMinutes: 40,
        minParagraphs: 4,
        promptEn:
          "Some people think artificial intelligence will replace most human workers, while others believe it will create more valuable jobs. Discuss both views and give your own opinion. Write at least 250 words.",
        promptVi:
          "Một số người cho rằng AI sẽ thay thế phần lớn lao động con người, trong khi số khác tin rằng nó sẽ tạo ra nhiều công việc giá trị hơn. Thảo luận cả hai quan điểm và nêu ý kiến của bạn (ít nhất 250 từ).",
        outlineBullets: [
          "Intro: Paraphrase both views + state balanced thesis.",
          "Body 1: Why routine clerical/manufacturing jobs face automation.",
          "Body 2: How AI boosts productivity and creates new supervisory/creative roles.",
          "Conclusion: Summarize + emphasize workforce reskilling.",
        ],
        targetVocab: [
          "automation of routine tasks",
          "workforce reskilling",
          "augment human productivity",
          "economic displacement",
        ],
      }),
    },
  ];
}
