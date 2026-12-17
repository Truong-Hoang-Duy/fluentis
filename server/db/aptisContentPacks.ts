import { APTIS_CORE_GRAMMAR_SET1, APTIS_CORE_GRAMMAR_SET2 } from "../../src/lib/coreGrammarBank";

/**
 * Nội dung khởi động cho lộ trình Aptis:
 *  - 2 bộ trắc nghiệm Core Grammar (10 câu/bộ) dưới dạng bài trong DB → app chọn bộ CHƯA làm.
 *  - Gói 100 từ/cụm từ B1–B2 cho bước "Từ mới hôm nay" (10–15 từ/ngày ≈ 1–2 tuần đầu).
 * Các gói/bộ tiếp theo do Antigravity tạo hằng tuần (xem .agents/skills/vstep-coach/SKILL.md).
 */

type WordTuple = [
  id: string,
  term: string,
  pos: string,
  meaningVi: string,
  exampleEn: string,
  a2Equivalent: string,
  collocation: string,
];

const PACK1_WORDS: WordTuple[] = [
  // Câu lạc bộ, sự kiện, thông báo (Writing Part 4 · Listening)
  ["w1-001", "membership", "noun", "tư cách hội viên; gói hội viên", "My gym membership includes free yoga classes.", "being a member", "renew your membership"],
  ["w1-002", "enrol", "verb", "đăng ký (khóa học)", "I enrolled on an evening photography course last month.", "join a course", "enrol on/in a course"],
  ["w1-003", "register", "verb", "đăng ký (sự kiện, tài khoản)", "You need to register online before Friday.", "sign up", "register for an event"],
  ["w1-004", "organise", "verb", "tổ chức", "Our club organises a charity run every spring.", "plan", "organise an event"],
  ["w1-005", "participate", "verb", "tham gia", "Over two hundred students participated in the workshop.", "take part", "participate in sth"],
  ["w1-006", "volunteer", "verb / noun", "làm tình nguyện; tình nguyện viên", "I volunteer at a local animal shelter on Sundays.", "help for free", "volunteer at/for"],
  ["w1-007", "donate", "verb", "quyên góp", "Members donated old clothes to the community centre.", "give", "donate money to charity"],
  ["w1-008", "facility", "noun", "cơ sở vật chất, tiện ích", "The club has excellent sports facilities, including a pool.", "place, equipment", "sports facilities"],
  ["w1-009", "available", "adjective", "có sẵn; rảnh", "Is the meeting room available on Thursday afternoon?", "free", "available on/for"],
  ["w1-010", "cancel", "verb", "hủy", "The trip was cancelled because of the storm.", "stop", "cancel a booking"],
  ["w1-011", "confirm", "verb", "xác nhận", "Please confirm your place by replying to this email.", "say yes", "confirm a booking"],
  ["w1-012", "announcement", "noun", "thông báo", "The manager made an announcement about the new opening hours.", "news", "make an announcement"],
  ["w1-013", "schedule", "noun / verb", "lịch trình; lên lịch", "The new schedule starts next week.", "timetable", "a busy schedule"],
  ["w1-014", "fee", "noun", "phí, lệ phí", "The annual fee has gone up by ten percent.", "price", "a membership fee"],
  ["w1-015", "affordable", "adjective", "giá phải chăng", "The club offers affordable classes for students.", "cheap", "affordable prices"],
  ["w1-016", "reasonable", "adjective", "hợp lý", "I think the price is reasonable for a three-day trip.", "fair", "a reasonable request"],
  ["w1-017", "suggestion", "noun", "đề xuất, gợi ý", "Do you have any suggestions for next month's activity?", "idea", "make a suggestion"],
  ["w1-018", "alternative", "noun / adjective", "phương án thay thế", "If Saturday is not possible, Sunday morning is a good alternative.", "other choice", "an alternative to sth"],
  ["w1-019", "arrangement", "noun", "sự sắp xếp, chuẩn bị", "We need to make travel arrangements for the conference.", "plan", "make arrangements"],
  ["w1-020", "compensation", "noun", "tiền/sự bồi thường", "Passengers received compensation for the long delay.", "money back", "receive compensation"],

  // Du lịch & di chuyển
  ["w1-021", "destination", "noun", "điểm đến", "Hoi An is a popular destination for foreign tourists.", "place you go", "a holiday destination"],
  ["w1-022", "accommodation", "noun", "chỗ ở", "The price includes accommodation and breakfast.", "hotel, room", "book accommodation"],
  ["w1-023", "itinerary", "noun", "lịch trình chuyến đi", "The tour guide sent us the itinerary a week before the trip.", "travel plan", "a detailed itinerary"],
  ["w1-024", "departure", "noun", "sự khởi hành", "Departure has been moved from 7 a.m. to 9 a.m.", "leaving time", "departure time"],
  ["w1-025", "commute", "verb / noun", "đi lại giữa nhà và nơi làm/học", "I commute to work by bus, which takes about forty minutes.", "go to work", "a long commute"],
  ["w1-026", "crowded", "adjective", "đông đúc", "The beach gets very crowded at weekends.", "full of people", "a crowded street"],
  ["w1-027", "convenient", "adjective", "tiện lợi", "The hotel is in a convenient location near the station.", "easy", "convenient for sb"],
  ["w1-028", "explore", "verb", "khám phá", "We spent the afternoon exploring the old town.", "look around", "explore the city"],
  ["w1-029", "souvenir", "noun", "quà lưu niệm", "I bought a small souvenir for each of my colleagues.", "gift from a trip", "buy souvenirs"],
  ["w1-030", "scenery", "noun", "phong cảnh", "The scenery in Sa Pa is breathtaking.", "view", "beautiful scenery"],

  // Công việc & học tập
  ["w1-031", "colleague", "noun", "đồng nghiệp", "I often have lunch with my colleagues.", "people at work", "a close colleague"],
  ["w1-032", "responsibility", "noun", "trách nhiệm", "My main responsibility is to train new staff.", "job, duty", "take responsibility for"],
  ["w1-033", "deal with", "phrasal verb", "giải quyết, xử lý", "She deals with customer complaints every day.", "handle", "deal with a problem"],
  ["w1-034", "cope with", "phrasal verb", "đương đầu, xoay xở với", "It was hard to cope with so much pressure at work.", "manage", "cope with stress"],
  ["w1-035", "achieve", "verb", "đạt được", "She achieved her goal of running a marathon.", "get, reach", "achieve a goal"],
  ["w1-036", "improve", "verb", "cải thiện", "Reading every day has improved my vocabulary.", "get better", "improve your skills"],
  ["w1-037", "require", "verb", "yêu cầu, đòi hỏi", "This job requires good communication skills.", "need", "be required to do sth"],
  ["w1-038", "qualification", "noun", "bằng cấp, chứng chỉ", "You need an English qualification to apply for this course.", "certificate", "gain a qualification"],
  ["w1-039", "experienced", "adjective", "có kinh nghiệm", "We are looking for an experienced tour guide.", "has done it many times", "experienced in sth"],
  ["w1-040", "flexible", "adjective", "linh hoạt", "My company offers flexible working hours.", "can change", "flexible hours"],
  ["w1-041", "productive", "adjective", "năng suất, làm được nhiều việc", "I'm much more productive in the morning.", "do a lot", "a productive day"],
  ["w1-042", "distraction", "noun", "sự xao nhãng", "Social media is a big distraction when I'm studying.", "something that stops you working", "avoid distractions"],
  ["w1-043", "concentrate", "verb", "tập trung", "I can't concentrate when the room is noisy.", "think carefully", "concentrate on sth"],
  ["w1-044", "motivate", "verb", "thúc đẩy, tạo động lực", "Good teachers motivate students to keep trying.", "make sb want to", "be motivated to do sth"],
  ["w1-045", "revise", "verb", "ôn tập (Anh-Anh)", "I revised for the exam every evening for a month.", "study again", "revise for an exam"],

  // Sức khỏe & lối sống
  ["w1-046", "healthy diet", "noun phrase", "chế độ ăn lành mạnh", "A healthy diet includes plenty of fruit and vegetables.", "good food", "follow a healthy diet"],
  ["w1-047", "exhausted", "adjective", "kiệt sức", "After the ten-kilometre hike, we were completely exhausted.", "very tired", "feel exhausted"],
  ["w1-048", "stressful", "adjective", "gây căng thẳng", "Moving house can be very stressful.", "makes you worried", "a stressful job"],
  ["w1-049", "relieve", "verb", "làm giảm bớt (đau, căng thẳng)", "Yoga helps me relieve stress after work.", "make less", "relieve stress"],
  ["w1-050", "recover", "verb", "hồi phục", "It took him two weeks to recover from the flu.", "get better", "recover from sth"],
  ["w1-051", "work out", "phrasal verb", "tập thể dục", "I work out at the gym three times a week.", "do exercise", "work out regularly"],
  ["w1-052", "benefit", "noun / verb", "lợi ích; có lợi", "Regular exercise has many benefits for mental health.", "good thing", "benefit from sth"],
  ["w1-053", "habit", "noun", "thói quen", "Going to bed late is a bad habit I want to break.", "something you always do", "break a habit"],
  ["w1-054", "balance", "noun", "sự cân bằng", "It's important to find a balance between work and family.", "not too much of one thing", "work-life balance"],
  ["w1-055", "cut down on", "phrasal verb", "cắt giảm (ăn/dùng ít đi)", "I'm trying to cut down on sugar.", "eat or use less", "cut down on sth"],

  // Môi trường & đô thị
  ["w1-056", "pollution", "noun", "sự ô nhiễm", "Air pollution is a serious problem in big cities.", "dirty air", "reduce pollution"],
  ["w1-057", "reduce", "verb", "giảm", "Cycling to work reduces traffic and pollution.", "make smaller", "reduce costs"],
  ["w1-058", "recycle", "verb", "tái chế", "We recycle paper, glass and plastic at home.", "use again", "recycle waste"],
  ["w1-059", "waste", "noun / verb", "rác thải; lãng phí", "Restaurants throw away a lot of food waste.", "rubbish", "waste time/money"],
  ["w1-060", "environmentally friendly", "adjective", "thân thiện với môi trường", "Electric buses are more environmentally friendly than old ones.", "good for nature", "environmentally friendly products"],
  ["w1-061", "public transport", "noun", "giao thông công cộng", "Public transport in my city is cheap but slow.", "buses and trains", "use public transport"],
  ["w1-062", "resident", "noun", "cư dân", "Local residents complained about the noise from the bar.", "people who live there", "local residents"],
  ["w1-063", "community", "noun", "cộng đồng", "The library is the heart of our community.", "people in an area", "the local community"],
  ["w1-064", "green space", "noun", "không gian xanh", "Our neighbourhood needs more green spaces for children.", "parks", "public green spaces"],
  ["w1-065", "overcrowded", "adjective", "quá tải, chật cứng", "Hospitals in big cities are often overcrowded.", "too many people", "overcrowded classrooms"],

  // Công nghệ & mạng xã hội
  ["w1-066", "device", "noun", "thiết bị", "Please switch off all electronic devices during the exam.", "phone, machine", "mobile devices"],
  ["w1-067", "access", "noun / verb", "quyền truy cập; tiếp cận", "All members have free access to the online library.", "can use or enter", "have access to sth"],
  ["w1-068", "subscribe", "verb", "đăng ký (nhận tin, dịch vụ định kỳ)", "You can subscribe to our newsletter for free.", "sign up to get", "subscribe to sth"],
  ["w1-069", "privacy", "noun", "sự riêng tư", "Many people worry about their privacy on social media.", "keeping things secret", "protect your privacy"],
  ["w1-070", "rely on", "phrasal verb", "dựa vào, phụ thuộc vào", "Young people rely on their phones for almost everything.", "need, use a lot", "rely on sb/sth"],
  ["w1-071", "keep in touch", "phrase", "giữ liên lạc", "Social media helps me keep in touch with old friends.", "still talk to", "keep in touch with sb"],
  ["w1-072", "update", "noun / verb", "(bản) cập nhật", "I'll send you an update after the meeting.", "new information", "give sb an update"],
  ["w1-073", "advertisement", "noun", "quảng cáo", "I saw an advertisement for the course on Facebook.", "ad", "an advertisement for sth"],
  ["w1-074", "efficient", "adjective", "hiệu quả (ít tốn thời gian, công sức)", "Online banking is fast and efficient.", "quick and good", "an efficient way to do sth"],
  ["w1-075", "feature", "noun", "tính năng; đặc điểm", "The new phone has a useful translation feature.", "thing it can do", "a useful feature"],

  // Dịch vụ, khiếu nại, giải pháp (Writing Part 4 trang trọng)
  ["w1-076", "complain", "verb", "phàn nàn, khiếu nại", "Several members complained about the dirty changing rooms.", "say you are not happy", "complain about sth"],
  ["w1-077", "apologise", "verb", "xin lỗi", "The hotel apologised for the mistake.", "say sorry", "apologise for sth"],
  ["w1-078", "disappointed", "adjective", "thất vọng", "I was disappointed with the quality of the food.", "not happy", "disappointed with/about"],
  ["w1-079", "satisfied", "adjective", "hài lòng", "Most customers were satisfied with the service.", "happy", "satisfied with sth"],
  ["w1-080", "replace", "verb", "thay thế", "The shop agreed to replace the broken headphones.", "give a new one", "replace A with B"],
  ["w1-081", "damaged", "adjective", "bị hư hỏng", "The parcel arrived badly damaged.", "broken", "badly damaged"],
  ["w1-082", "solution", "noun", "giải pháp", "We need a solution that works for everyone.", "answer to a problem", "find a solution to sth"],
  ["w1-083", "solve", "verb", "giải quyết", "The manager promised to solve the problem quickly.", "fix", "solve a problem"],
  ["w1-084", "request", "noun / verb", "yêu cầu (lịch sự)", "I would like to request a change to my booking.", "ask for", "make a request"],
  ["w1-085", "appreciate", "verb", "trân trọng, cảm kích (không đi với 'with')", "I would appreciate it if you could reply soon.", "thank, like", "I'd appreciate it if you could..."],

  // Quan điểm, cảm xúc, mô tả tranh (Speaking)
  ["w1-086", "in my opinion", "phrase", "theo ý kiến của tôi", "In my opinion, online classes are less effective for beginners.", "I think", "In my opinion, ..."],
  ["w1-087", "on the other hand", "phrase", "mặt khác", "Cities offer more jobs. On the other hand, they are more expensive.", "but", "On the one hand..., on the other hand..."],
  ["w1-088", "whereas", "conjunction", "trong khi (đối lập)", "The first picture shows a busy office, whereas the second shows a quiet home.", "but", "A, whereas B"],
  ["w1-089", "seem", "verb", "có vẻ như", "The people in the picture seem relaxed and happy.", "look", "seem + adjective"],
  ["w1-090", "probably", "adverb", "có lẽ, chắc là", "They are probably colleagues having a meeting.", "maybe", "will probably + V"],
  ["w1-091", "atmosphere", "noun", "bầu không khí", "The café has a calm and friendly atmosphere.", "feeling of a place", "a relaxed atmosphere"],
  ["w1-092", "enthusiastic", "adjective", "nhiệt tình, hăng hái", "The students look enthusiastic about the project.", "very interested", "enthusiastic about sth"],
  ["w1-093", "confident", "adjective", "tự tin", "I feel more confident speaking English now.", "sure of yourself", "confident about sth"],
  ["w1-094", "challenging", "adjective", "đầy thử thách", "Learning a new language is challenging but rewarding.", "difficult", "a challenging task"],
  ["w1-095", "rewarding", "adjective", "đáng công sức, mang lại sự hài lòng", "Volunteering is a very rewarding experience.", "makes you feel good", "a rewarding job"],
  ["w1-096", "memorable", "adjective", "đáng nhớ", "Our trip to Ha Long Bay was truly memorable.", "you remember it", "a memorable experience"],
  ["w1-097", "impressive", "adjective", "ấn tượng", "The new library building is really impressive.", "very good", "an impressive result"],
  ["w1-098", "look forward to", "phrase", "mong đợi (+ V-ing)", "I look forward to hearing from you.", "wait happily for", "look forward to + V-ing"],
  ["w1-099", "as a result", "phrase", "kết quả là", "I missed the bus. As a result, I was late for work.", "so", "As a result, ..."],
  ["w1-100", "get used to", "phrase", "dần quen với (+ V-ing / danh từ)", "It took me a month to get used to working at night.", "become normal for you", "get used to + V-ing"],
];

export function buildAptisContentPacks(now: string) {
  return [
    {
      id: "aptis-core-mcq-set1",
      examId: "aptis",
      dayNumber: null,
      slot: "morning",
      skill: "grammar",
      part: "Aptis Core Grammar · Trắc nghiệm A/B/C · Bộ 1",
      level: "B1",
      accent: null,
      title: "Core Grammar Bộ 1: Hội thoại & câu viết (10 câu A/B/C)",
      summaryVi:
        "10 câu kiểu Aptis Core (3 phương án): thì, câu điều kiện, mệnh đề quan hệ, V-ing, danh từ không đếm được.",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({ mcqItems: APTIS_CORE_GRAMMAR_SET1 }),
    },
    {
      id: "aptis-core-mcq-set2",
      examId: "aptis",
      dayNumber: null,
      slot: "morning",
      skill: "grammar",
      part: "Aptis Core Grammar · Trắc nghiệm A/B/C · Bộ 2",
      level: "B1",
      accent: null,
      title: "Core Grammar Bộ 2: Hiện tại hoàn thành, bị động, câu hỏi đuôi & tường thuật (10 câu)",
      summaryVi:
        "10 câu mới: since/for, bị động tương lai, whose, avoid + V-ing, điều kiện loại 3, advice, despite, câu hỏi đuôi, tường thuật, should have + V3.",
      estimatedMinutes: 8,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({ mcqItems: APTIS_CORE_GRAMMAR_SET2 }),
    },
    {
      id: "aptis-vocab-b1b2-pack1",
      examId: "aptis",
      dayNumber: null,
      slot: "morning",
      skill: "vocab",
      part: "Từ mới B1–B2 · Gói 1 (100 từ)",
      level: "B2",
      accent: "UK",
      title: "Gói từ mới B1–B2 #1: CLB, du lịch, công việc, sức khỏe, môi trường, dịch vụ & mô tả tranh",
      summaryVi:
        "100 từ/cụm từ B1–B2 hay gặp trong Aptis (Core, Reading, Listening, Writing Part 4, Speaking). Học 10–15 từ/ngày ở bước 'Từ mới hôm nay'.",
      estimatedMinutes: 15,
      source: "seed",
      createdAt: now,
      audioUrl: null,
      contentJson: JSON.stringify({
        wordList: PACK1_WORDS.map(
          ([id, term, pos, meaningVi, exampleEn, a2Equivalent, collocation]) => ({
            id,
            term,
            pos,
            meaningVi,
            exampleEn,
            a2Equivalent,
            collocation,
          })
        ),
      }),
    },
  ];
}
