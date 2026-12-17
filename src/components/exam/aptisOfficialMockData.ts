// Bộ đề giả lập chuẩn 100% tương tác phần mềm thi máy tính Aptis ESOL (British Council)

export interface ReadingPart1Gap {
  id: string;
  before: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  after: string;
}

export const APTIS_MOCK_READING_4PARTS = {
  durationMinutes: 35,
  // PART 1: Điền từ dropdown ngay giữa dòng bức thư ngắn (3 phương án A/B/C)
  part1: {
    greeting: "Hi Emma,",
    exampleLine: "Thanks for inviting me to your birthday dinner (0) [on ✓] Saturday night.",
    gaps: [
      {
        id: "rp1_1",
        before: "I have just finished my shift at the hospital, so I might arrive a little",
        options: ["late", "lately", "later"],
        correctIndex: 0 as const,
        after: "around seven thirty.",
      },
      {
        id: "rp1_2",
        before: "Would you like me to",
        options: ["take", "bring", "fetch"],
        correctIndex: 1 as const,
        after: "a homemade chocolate cake for dessert?",
      },
      {
        id: "rp1_3",
        before: "Also, please send me the restaurant's exact",
        options: ["direction", "location", "street"],
        correctIndex: 1 as const,
        after: "so I don't get lost on the way.",
      },
      {
        id: "rp1_4",
        before: "If there isn't a bus stop nearby, I will probably",
        options: ["catch", "drive", "ride"],
        correctIndex: 0 as const,
        after: "a taxi from the station.",
      },
      {
        id: "rp1_5",
        before: "I really look forward to",
        options: ["see", "saw", "seeing"],
        correctIndex: 2 as const,
        after: "everyone again this weekend!",
      },
    ],
    signOff: "Love,\nSophie",
  },

  // PART 2: Sắp xếp 6 câu thành báo cáo sự kiện mạch lạc (Câu 1 cố định + 5 câu xáo trộn)
  part2: {
    topic: "History of the City Community Garden",
    fixedFirst:
      "1. Five years ago, an empty piece of land behind the railway station was covered in rubbish and weeds.",
    jumbled: [
      {
        id: "rp2_c",
        text: "With that funding approved, volunteers spent the entire spring clearing stones and building wooden vegetable beds.",
      },
      {
        id: "rp2_a",
        text: "A small group of local residents decided to transform this neglected space into a green area for families.",
      },
      {
        id: "rp2_e",
        text: "Today, the garden supplies fresh herbs to over sixty households and hosts free weekend workshops for children.",
      },
      {
        id: "rp2_b",
        text: "They first submitted a proposal to the town council asking for permission and a small grant to buy tools.",
      },
      {
        id: "rp2_d",
        text: "By the end of the first summer, the team harvested their earliest crops of tomatoes and lettuce.",
      },
    ],
    correctOrder: ["rp2_a", "rp2_b", "rp2_c", "rp2_d", "rp2_e"],
  },

  // PART 3: 4 người A/B/C/D nêu ý kiến + 7 câu hỏi chọn Dropdown trên cùng 1 màn hình
  part3: {
    topic: "Four Opinions on Learning a Musical Instrument as an Adult",
    people: [
      {
        id: "A",
        name: "Person A (Marcus)",
        text: "Picking up the piano at thirty-five was far harder than I expected because my fingers felt stiff and I wanted instant results. Watching ten-year-old kids play effortlessly on video sites nearly made me quit. Once I stopped comparing myself to prodigies and practiced just fifteen minutes every evening after dinner, I finally started enjoying the process.",
      },
      {
        id: "B",
        name: "Person B (Nadia)",
        text: "I tried learning guitar through free smartphone apps for six months, yet I developed terrible posture that hurt my wrist. Hiring a qualified local teacher twice a month cost more money, of course, though having someone correct my technique immediately saved me months of frustration. Self-study only works once you master the basics.",
      },
      {
        id: "C",
        name: "Person C (Tomas)",
        text: "As a software manager staring at screens ten hours a day, playing drums in a weekend amateur band is my favourite way to switch off. You simply cannot check work emails while keeping rhythm with three other musicians. Performing at our neighbourhood street festival last autumn gave me a thrill I hadn't felt since college.",
      },
      {
        id: "D",
        name: "Person D (Helen)",
        text: "My parents forced me to take violin lessons throughout primary school, which made me resent classical music for twenty years. Recently, however, I joined a casual folk music group where nobody cares about exams or grades. Playing purely for fun without pressure helped me rediscover how comforting music can be.",
      },
    ],
    questions: [
      {
        id: "rp3_1",
        prompt: "Who uses music to disconnect completely from a stressful digital job?",
        correctPerson: "C",
      },
      {
        id: "rp3_2",
        prompt: "Who warns that learning without professional feedback can cause physical strain?",
        correctPerson: "B",
      },
      {
        id: "rp3_3",
        prompt: "Who disliked music in the past due to strict childhood training?",
        correctPerson: "D",
      },
      {
        id: "rp3_4",
        prompt: "Who felt discouraged after watching talented youngsters online?",
        correctPerson: "A",
      },
      {
        id: "rp3_5",
        prompt: "Who found progress by keeping a short, consistent daily practice habit?",
        correctPerson: "A",
      },
      {
        id: "rp3_6",
        prompt: "Who highlights the excitement of playing live in front of local residents?",
        correctPerson: "C",
      },
      {
        id: "rp3_7",
        prompt: "Who now enjoys playing in a relaxed environment free from formal testing?",
        correctPerson: "D",
      },
    ],
  },

  // PART 4: Long Text — Chọn Tiêu đề (Heading Dropdown) đặt ngay trên đầu mỗi đoạn văn (5 đoạn, 7 tiêu đề có 2 tiêu đề nhiễu)
  part4: {
    title: "The Rise of Night-Time Economies in Modern Cities",
    headingsBank: [
      "Balancing resident rest with evening entertainment",
      "How flexible working hours reshaped evening demand",
      "Why historic city centres banned all night buses",
      "Dedicated leadership to coordinate night services",
      "Safety and transport as prerequisites for growth",
      "Cultural venues expanding beyond daytime schedules",
      "Decreasing electricity prices across major capitals",
    ],
    paragraphs: [
      {
        id: "rp4_1",
        correctHeading: "How flexible working hours reshaped evening demand",
        text: "Twenty years ago, most urban districts emptied out shortly after six o'clock when office staff headed home. Today, remote collaboration across international time zones and freelance schedules mean thousands of professionals finish work late in the evening, creating strong demand for gyms, libraries, and grocers that stay open until midnight.",
      },
      {
        id: "rp4_2",
        correctHeading: "Cultural venues expanding beyond daytime schedules",
        text: "Nightlife is no longer limited to loud clubs and bars. Museums, art galleries, and independent bookshops in cities from London to Seoul have introduced late-night Friday openings featuring acoustic talks and workshops, attracting visitors who are too busy with family or work commitments during standard opening hours.",
      },
      {
        id: "rp4_3",
        correctHeading: "Safety and transport as prerequisites for growth",
        text: "However, vibrant evening activities collapse quickly if visitors struggle to return home affordably—or if hospital nurses and restaurant staff cannot commute safely at 2 a.m. Well-lit pedestrian corridors and reliable all-night metro or bus routes consistently prove essential before any night-time economy can thrive.",
      },
      {
        id: "rp4_4",
        correctHeading: "Balancing resident rest with evening entertainment",
        text: "Friction inevitably arises when lively café terraces operate directly beneath residential apartments. Progressive municipalities address noise complaints not by shutting venues down, but through soundproofing grants and designated quiet zones that protect families' sleep alongside commercial vitality.",
      },
      {
        id: "rp4_5",
        correctHeading: "Dedicated leadership to coordinate night services",
        text: "To prevent transport authorities, police, business owners, and neighbourhood associations from working in isolation, over fifty cities worldwide have appointed an official 'Night Mayor'. Acting as an impartial mediator, this coordinator resolves disputes early and designs long-term policies for life after dark.",
      },
    ],
  },
};
