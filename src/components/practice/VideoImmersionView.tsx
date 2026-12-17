import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
  resolvePracticeAccent,
  saveAccentMode,
  stopActiveSpeech,
  subscribeSpeechState,
  type PracticeAccentMode,
  type SpeechRuntimeState,
} from "../../lib/audio";
import {
  IconCheck,
  IconPause,
  IconPlay,
  IconSparkles,
  IconStop,
  IconVideo,
  IconVolume,
} from "../common/Icons";
import { Badge, Button, SegmentedControl } from "../ui/Primitives";
import { AptisPhotoScene, SCENE_VISUAL_ASSETS } from "./AptisPhotoScene";

interface VideoImmersionViewProps {
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

interface CinemaSlide {
  id: string;
  chapterVi: string;
  imageUrl: string;
  highlightBadge: string;
  visualFormula: string;
  narrationEn: string;
  subtitleVi: string;
  keyPhraseEn: string;
  keyPhraseVi: string;
}

interface VideoLesson {
  id: string;
  titleVi: string;
  durationLabel: string;
  skillTag: string;
  // (Đã gỡ youtubeEmbedUrl: cả 3 mã video cũ trả về 404 — dùng youtubeTitle để tìm video thật)
  youtubeTitle: string;
  summaryVi: string;
  slides: CinemaSlide[];
  quiz: Array<{
    id: string;
    promptVi: string;
    options: string[];
    correctIndex: number;
    explainVi: string;
  }>;
}

const VIDEO_LESSONS: VideoLesson[] = [
  {
    id: "vid-speaking-photo",
    titleVi: "Bài 1 · Công thức 4 Tầng Tả & So Sánh Tranh Speaking B2 (≥ 41/50)",
    durationLabel: "Video tương tác · 4 cảnh",
    skillTag: "Speaking Part 2 & 3",
    youtubeTitle: "British Council Aptis ESOL Speaking Test Format",
    summaryVi:
      "Xem chuyển động 4 bước quét ảnh (Toàn cảnh → Tiền cảnh → Hậu cảnh → Phỏng đoán cảm xúc B2) để nói tròn 45 giây không bao giờ bí từ.",
    slides: [
      {
        id: "s1",
        chapterVi: "Tầng 1 (0–8s): Mở câu bao quát bối cảnh",
        imageUrl: "/images/aptis/cafe-teamwork.jpg",
        highlightBadge: "LAYER 1 · OVERVIEW (8 GIÂY)",
        visualFormula: "This photograph captures a lively scene of...",
        narrationEn:
          "This photograph captures a lively scene of two young colleagues collaborating at a sunlit modern café.",
        subtitleVi:
          "Bức ảnh này ghi lại khung cảnh sống động của hai đồng nghiệp trẻ đang làm việc nhóm tại một quán cà phê hiện đại đầy nắng.",
        keyPhraseEn: "captures a lively scene of...",
        keyPhraseVi: "ghi lại khung cảnh sống động của...",
      },
      {
        id: "s2",
        chapterVi: "Tầng 2 (8–23s): Quét chi tiết Tiền cảnh (Thì hiện tại tiếp diễn)",
        imageUrl: "/images/aptis/cafe-teamwork.jpg",
        highlightBadge: "LAYER 2 · FOREGROUND + V-ING (15 GIÂY)",
        visualFormula: "In the foreground, I can clearly see [Subject + V-ing]...",
        narrationEn:
          "In the foreground, they are sitting at a wooden table, smiling and pointing at growth charts on a laptop screen, with two ceramic coffee cups in front of them.",
        subtitleVi:
          "Ở tiền cảnh, họ đang ngồi bên bàn gỗ, mỉm cười và chỉ vào biểu đồ tăng trưởng trên màn hình laptop, trước mặt có hai tách cà phê sứ.",
        keyPhraseEn: "pointing at growth charts on a laptop",
        keyPhraseVi: "chỉ vào biểu đồ tăng trưởng trên laptop",
      },
      {
        id: "s3",
        chapterVi: "Tầng 3 (23–33s): Quét chiều sâu Hậu cảnh",
        imageUrl: "/images/aptis/cafe-teamwork.jpg",
        highlightBadge: "LAYER 3 · BACKGROUND SPACE (10 GIÂY)",
        visualFormula: "In the background, natural light streams through...",
        narrationEn:
          "In the background, natural morning light streams through a large window beside indoor green plants and a cosy barista counter.",
        subtitleVi:
          "Ở hậu cảnh, ánh nắng buổi sáng chiếu qua cửa sổ lớn cạnh những chậu cây xanh và quầy pha chế ấm cúng.",
        keyPhraseEn: "natural light streams through a large window",
        keyPhraseVi: "ánh sáng tự nhiên chiếu qua khung cửa sổ lớn",
      },
      {
        id: "s4",
        chapterVi: "Tầng 4 (33–45s): Suy đoán cảm xúc & So sánh đối lập B2",
        imageUrl: "/images/aptis/lecture-hall.jpg",
        highlightBadge: "LAYER 4 · B2 SPECULATION & CONTRAST (12 GIÂY)",
        visualFormula: "Judging from their expressions, they seem... / Whereas...",
        narrationEn:
          "Judging from their enthusiastic expressions, they seem deeply focused, perhaps preparing for a client presentation—whereas a university lecture hall offers structured group discussions.",
        subtitleVi:
          "Đánh giá qua nét mặt hào hứng, họ có vẻ rất tập trung, có lẽ đang chuẩn bị thuyết trình — trong khi giảng đường đại học mang lại thảo luận nhóm có cấu trúc.",
        keyPhraseEn: "Judging from their enthusiastic expressions...",
        keyPhraseVi: "Đánh giá qua nét mặt hào hứng của họ...",
      },
    ],
    quiz: [
      {
        id: "q1",
        promptVi: "Khi tả hành động đang diễn ra trong tranh (Part 2), thì nào bắt buộc phải dùng chủ đạo?",
        options: [
          "Quá khứ đơn (worked, pointed)",
          "Hiện tại tiếp diễn (are sitting, are pointing)",
          "Tương lai đơn (will sit, will point)",
        ],
        correctIndex: 1,
        explainVi: "Mô tả hành động trong ảnh tĩnh luôn dùng Hiện tại tiếp diễn (be + V-ing).",
      },
      {
        id: "q2",
        promptVi: "Cấu trúc nào giúp bài tả tranh vọt từ bậc B1 lên chuẩn B2 Hội đồng Anh ở 12 giây cuối?",
        options: [
          "I like this picture very much.",
          "There is a table and two chairs.",
          "Judging from their expressions, they seem deeply focused, perhaps preparing for...",
        ],
        correctIndex: 2,
        explainVi:
          "Giám khảo Aptis đánh giá cao khả năng phỏng đoán ngữ cảnh (Speculation: seem / perhaps / judging from...).",
      },
    ],
  },
  {
    id: "vid-writing-register",
    titleVi: "Bài 2 · Cú Đổi Giọng 180° Trong Writing Club Part 4 (Ăn Chắc ≥ 40/50)",
    durationLabel: "Video tương tác · 3 cảnh",
    skillTag: "Writing Part 4",
    youtubeTitle: "Aptis ESOL Writing Test Tips — Formal vs Informal Register",
    summaryVi:
      "Trực quan hóa cách biến cùng 1 ý phàn nàn thành 2 bức email trái ngược hoàn toàn: 50 từ thân mật cho Bạn thân và 140 từ trang trọng cho Ban quản lý CLB.",
    slides: [
      {
        id: "w1",
        chapterVi: "Cảnh 1: Nhận thông báo bất ngờ từ Câu lạc bộ",
        imageUrl: "/images/aptis/study-hero.svg",
        highlightBadge: "SCENARIO · CLUB ANNOUNCEMENT",
        visualFormula: "Đề luôn cho 1 thông báo đổi lịch / tăng phí / hủy sự kiện CLB",
        narrationEn:
          "Dear Members, due to maintenance work, our photography workshop next Saturday has been moved online, and the membership fee will increase by twenty percent.",
        subtitleVi:
          "Đề bài chuẩn: Do bảo trì, buổi workshop nhiếp ảnh thứ Bảy tới sẽ chuyển sang online và phí hội viên tăng 20%.",
        keyPhraseEn: "due to maintenance work",
        keyPhraseVi: "do công tác bảo trì",
      },
      {
        id: "w2",
        chapterVi: "Cảnh 2: Email 4.1 gửi Bạn thân (50 từ · Bắt buộc Thân mật)",
        imageUrl: "/images/aptis/cafe-teamwork.jpg",
        highlightBadge: "EMAIL 1 · INFORMAL FRIEND (~50 WORDS)",
        visualFormula: "Hi Alex, + Contractions (I'm, don't) + Phrasal verbs (catch up, reckon)",
        narrationEn:
          "Hi Alex, have you heard about the workshop moving online? Honestly, I'm pretty gutted because paying extra for a Zoom session doesn't make sense! What do you reckon we should do? Let's catch up tonight!",
        subtitleVi:
          "Chào Alex, cậu nghe tin buổi workshop chuyển sang online chưa? Thật tình mình khá hụt hẫng vì đóng thêm tiền để học qua Zoom thật vô lý! Cậu nghĩ tụi mình nên làm gì?",
        keyPhraseEn: "What do you reckon we should do?",
        keyPhraseVi: "Cậu nghĩ tụi mình nên làm gì? (Cực tự nhiên cho Email thân mật)",
      },
      {
        id: "w3",
        chapterVi: "Cảnh 3: Email 4.2 gửi Quản lý CLB (140 từ · Tuyệt đối Trang trọng)",
        imageUrl: "/images/aptis/lecture-hall.jpg",
        highlightBadge: "EMAIL 2 · FORMAL MANAGER (120–150 WORDS)",
        visualFormula: "Dear Sir or Madam, + KHÔNG viết tắt + I would be grateful if you could...",
        narrationEn:
          "Dear Sir or Madam, I am writing with regard to your recent announcement concerning the workshop format and fee increase. Therefore, I would be grateful if you could offer a partial fee reduction while sessions remain online. Yours faithfully.",
        subtitleVi:
          "Kính gửi Quý Ông/Bà, tôi viết thư này liên quan đến thông báo gần đây... Do đó, tôi rất cảm kích nếu Ban quản lý xem xét giảm một phần học phí trong thời gian học trực tuyến.",
        keyPhraseEn: "I am writing with regard to your recent announcement",
        keyPhraseVi: "Tôi viết thư này liên quan đến thông báo gần đây của Quý vị",
      },
    ],
    quiz: [
      {
        id: "wq1",
        promptVi: "Lỗi nào dưới đây làm rớt điểm B2 nặng nhất trong Email 4.2 gửi Quản lý CLB?",
        options: [
          "Viết 135 từ chia làm 4 đoạn rõ ràng",
          "Dùng viết tắt (I'm, don't, can't) và chào 'Hi Manager!'",
          "Kết thư bằng 'Yours faithfully,' kèm họ tên đầy đủ",
        ],
        correctIndex: 1,
        explainVi:
          "Giám khảo chấm điểm Register (Giọng văn): Email trang trọng tuyệt đối KHÔNG viết tắt và mở đầu bằng 'Dear Sir or Madam,'.",
      },
      {
        id: "wq2",
        promptVi: "Cặp câu đề xuất giải pháp lịch sự chuẩn B2 trong Email trang trọng là câu nào?",
        options: [
          "You must give me my money back right now!",
          "I would be grateful if you could consider rescheduling the session.",
          "Please fix it soon, bye!",
        ],
        correctIndex: 1,
        explainVi: "'I would be grateful if you could consider + V-ing' là cấu trúc ăn điểm B2/C1 chắc chắn nhất.",
      },
    ],
  },
  {
    id: "vid-listening-traps",
    titleVi: "Bài 3 · Bắt Bẫy Đổi Ý (Distractors) Trong Listening Nghe 2 Lần",
    durationLabel: "Video tương tác · 3 cảnh",
    skillTag: "Listening (Mỏ điểm B2 ≥ 34/50)",
    youtubeTitle: "Aptis ESOL Listening Strategy — Spotting Distractors",
    summaryVi:
      "Listening có ngưỡng B2 thấp nhất (34/50) và được nghe 2 lần. Video này chỉ rõ cách nhận diện từ chuyển hướng ('However', 'Actually', 'Originally... but') để không dính bẫy câu đầu.",
    slides: [
      {
        id: "l1",
        chapterVi: "Cảnh 1: Bẫy con số xuất hiện đầu tiên",
        imageUrl: "/images/aptis/outdoor-market.svg",
        highlightBadge: "TRAP 1 · THE FIRST NUMBER DISTRACTOR",
        visualFormula: "Originally [Bẫy A], but due to..., it's been moved to [Đáp án B]!",
        narrationEn:
          "Originally we booked the table for half past six, and I even told Sarah seven o'clock, but the restaurant only had space at quarter past seven.",
        subtitleVi:
          "Ban đầu chúng tôi đặt bàn lúc 6:30, tôi còn bảo Sarah là 7:00, NHƯNG nhà hàng chỉ còn chỗ lúc 7:15 (Đáp án đúng là 7:15!).",
        keyPhraseEn: "Originally..., but...",
        keyPhraseVi: "Ban đầu là [bẫy], nhưng thực tế chuyển thành [đáp án đúng]",
      },
      {
        id: "l2",
        chapterVi: "Cảnh 2: Chiến thuật tách việc cho Lượt nghe 1 & Lượt nghe 2",
        imageUrl: "/images/aptis/home-online-study.svg",
        highlightBadge: "2-PLAY STRATEGY · CHIA VIỆC 2 LƯỢT NGHE",
        visualFormula: "Lượt 1: Nắm ý chính & chọn nháp → Lượt 2: Rình từ 'but / actually / however'",
        narrationEn:
          "On your first listen, capture the general context and eliminate clearly wrong options. On your second listen, focus strictly on contrast words like actually, however, or instead.",
        subtitleVi:
          "Ở lượt nghe 1, nắm bối cảnh và loại đáp án sai rõ. Ở lượt nghe 2, tập trung rình các từ đảo ý như 'actually', 'however', 'instead'.",
        keyPhraseEn: "focus strictly on contrast words",
        keyPhraseVi: "tập trung bắt các từ nối đảo ngược ý",
      },
      {
        id: "l3",
        chapterVi: "Cảnh 3: Phân biệt Ý Nam, Ý Nữ hay Cả Hai (Part 3 Opinion)",
        imageUrl: "/images/aptis/cafe-teamwork.jpg",
        highlightBadge: "PART 3 · MAN, WOMAN, OR BOTH?",
        visualFormula: "'I couldn't agree more' / 'Fair point' = CẢ HAI (Both)!",
        narrationEn:
          "If the woman suggests cutting travel costs and the man replies, 'Fair point, I hadn't thought of that, let's do it,' then the opinion belongs to both speakers.",
        subtitleVi:
          "Nếu người Nữ đề xuất cắt chi phí đi lại và người Nam đáp 'Fair point, làm vậy đi', thì quan điểm đó thuộc về CẢ HAI (Both).",
        keyPhraseEn: "Fair point, I couldn't agree more",
        keyPhraseVi: "Ý kiến hợp lý đấy, tôi hoàn toàn đồng tình (= Both)",
      },
    ],
    quiz: [
      {
        id: "lq1",
        promptVi: "Trong đoạn băng trên, bàn ăn tối cuối cùng được chốt lúc mấy giờ?",
        options: ["6:30 (half past six)", "7:00 (seven o'clock)", "7:15 (quarter past seven)"],
        correctIndex: 2,
        explainVi: "6:30 và 7:00 đều là bẫy ban đầu; thông tin chốt sau chữ 'but' là 'quarter past seven' (7:15).",
      },
    ],
  },
];

export function VideoImmersionView({
  onProgressUpdated,
  onContextChange,
}: VideoImmersionViewProps) {
  const [subMode, setSubMode] = useState<"cinema" | "gallery">("cinema");
  // Chế độ Thi / Ẩn câu đọc & câu hỏi (Blind Listening Mode)
  const [blindMode, setBlindMode] = useState(false);
  const [peekedIds, setPeekedIds] = useState<Set<string>>(() => new Set());
  const [revealModel45s, setRevealModel45s] = useState(false);
  const [accentMode, setAccentMode] = useState<PracticeAccentMode>(() =>
    getSavedAccentMode()
  );
  const [speechState, setSpeechState] = useState<SpeechRuntimeState>({
    status: "idle",
    activeText: null,
    accent: null,
  });
  const [lessonIdx, setLessonIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<0.85 | 1.0 | 1.15>(1.0);
  const [quizAns, setQuizAns] = useState<Record<string, number>>({});
  const [savedKeys, setSavedKeys] = useState<Set<string>>(() => new Set());
  const [completedLogged, setCompletedLogged] = useState<Set<string>>(() => new Set());

  // Visual Scene Gallery Challenge state
  const [gallerySceneId, setGallerySceneId] = useState<string>("cafe-teamwork");
  const [flashChallengeIdx, setFlashChallengeIdx] = useState(0);
  const [flashPicked, setFlashPicked] = useState<number | null>(null);

  const playTokenRef = useRef(0);
  const lesson = VIDEO_LESSONS[lessonIdx] ?? VIDEO_LESSONS[0];
  const slide = lesson.slides[slideIdx] ?? lesson.slides[0];

  useEffect(() => subscribeSpeechState(setSpeechState), []);

  const handleChangeAccent = (next: PracticeAccentMode) => {
    stopCinema();
    setAccentMode(next);
    saveAccentMode(next);
  };

  // Tải trước (prefetch) toàn bộ câu thoại của bài Video & Minigame đang mở để click ô nào cũng PHÁT NGAY LẬP TỨC!
  useEffect(() => {
    const slideTexts = lesson.slides.map((s) => s.narrationEn);
    void preloadNeuralSpeech(slideTexts, {
      accent: accentMode,
      gender: "female",
    });
  }, [accentMode, lesson]);

  const toggleBlindMode = () => {
    setBlindMode((b) => !b);
    setPeekedIds(new Set());
    setRevealModel45s(false);
  };

  useEffect(() => {
    onContextChange(
      `Phòng Video & Tranh B2 · ${lesson.titleVi}`,
      `Tôi đang học bài "${lesson.titleVi}". Hãy cho tôi thêm 3 ví dụ thực tế và kiểm tra nhanh phản xạ của tôi về chủ đề này.`
    );
  }, [lesson.titleVi, onContextChange]);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      stopActiveSpeech();
    };
  }, []);

  const stopCinema = () => {
    playTokenRef.current += 1;
    stopActiveSpeech();
    setPlaying(false);
  };

  const playFromSlide = async (startIdx: number) => {
    const token = ++playTokenRef.current;
    setPlaying(true);

    for (let i = startIdx; i < lesson.slides.length; i++) {
      if (playTokenRef.current !== token) return;
      setSlideIdx(i);
      const current = lesson.slides[i];
      // playNeuralSpeech chờ đúng tới mili-giây câu đọc kết thúc (hoặc bị ngắt khi bấm ô khác)
      await playNeuralSpeech(current.narrationEn, {
        accent: accentMode,
        gender: "female",
        playbackRate: rate,
      });
      if (playTokenRef.current !== token) return;
      // Nhịp nghỉ tự nhiên 350ms giữa 2 phân cảnh
      if (i < lesson.slides.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
      if (playTokenRef.current !== token) return;
    }

    setPlaying(false);
  };

  const handleSavePhrase = async (s: CinemaSlide) => {
    if (savedKeys.has(s.id)) return;
    await api.saveReviewCard({
      itemType: "upgrade",
      skill: "speaking",
      frontLabel: `Video B2 · ${lesson.skillTag}`,
      frontPrompt: s.keyPhraseVi,
      backAnswer: s.keyPhraseEn,
      backEn: s.narrationEn,
      backVi: s.subtitleVi,
    });
    setSavedKeys((prev) => new Set(prev).add(s.id));
    onProgressUpdated();
  };

  // Chỉ đánh dấu đã xem — phút học do đồng hồ học tự đo theo thời gian xem thật (không cộng cứng 15 phút)
  const handleLogVideoMinutes = async () => {
    if (completedLogged.has(lesson.id)) return;
    setCompletedLogged((prev) => new Set(prev).add(lesson.id));
    onProgressUpdated();
  };

  const GALLERY_SCENES = [
    {
      id: "cafe-teamwork",
      label: "Tranh 1 · Làm việc nhóm ở Quán Cà phê",
      captionVi:
        "Hai đồng nghiệp trẻ ngồi cạnh cửa sổ nắng sáng chỉ tay vào biểu đồ trên laptop, trên bàn có hai ly cà phê và sổ tay.",
    },
    {
      id: "lecture-hall",
      label: "Tranh 2 · Thảo luận trên Giảng đường Đại học",
      captionVi:
        "Sinh viên hào hứng giơ tay đặt câu hỏi trực tiếp trong lớp học sáng sủa cùng giảng viên đứng cạnh bảng trắng.",
    },
    {
      id: "home-online-study",
      label: "Tranh 3 · Tự học Online Buổi Tối Tại Nhà",
      captionVi:
        "Học viên đeo tai nghe chụp tai tập trung học trên máy tính dưới ánh đèn bàn ấm áp, ngoài cửa sổ là bầu trời đêm yên tĩnh.",
    },
    {
      id: "outdoor-market",
      label: "Tranh 4 · Chợ Nông Sản Ngoài Trời Cuối Tuần",
      captionVi:
        "Khách mua hàng mang túi vải trò chuyện vui vẻ cùng người bán bên các khay gỗ đầy trái cây và rau củ tươi dưới nắng.",
    },
  ];

  const VISUAL_FLASH_CHALLENGES = [
    {
      sceneId: "cafe-teamwork",
      questionVi: "Nhìn ảnh Quán Cà phê: Cụm nào diễn tả chuẩn B2 hành động của 2 nhân vật ở tiền cảnh?",
      options: [
        "They look computer and drink water.",
        "They are collaborating closely and pointing at growth charts on a laptop.",
        "They sleeping in a dark room.",
      ],
      correct: 1,
    },
    {
      sceneId: "lecture-hall",
      questionVi: "Nhìn ảnh Giảng đường: Cụm nào dùng để so sánh đối lập bức ảnh này với việc tự học ở nhà?",
      options: [
        "Picture A creates a lively, interactive classroom atmosphere, whereas Picture B depicts solitary self-paced learning.",
        "Picture A has many chairs and Picture B also has one chair.",
        "Both pictures are exactly the same place.",
      ],
      correct: 0,
    },
    {
      sceneId: "outdoor-market",
      questionVi: "Nhìn ảnh Chợ Nông sản: Cụm danh từ B2 nào mô tả đẹp nhất các khay trái cây rau củ tươi?",
      options: [
        "Some food on box",
        "Colourful wooden crates packed with freshly harvested organic produce",
        "Plastic bags in a supermarket",
      ],
      correct: 1,
    },
  ];

  const currentGalleryScene =
    GALLERY_SCENES.find((s) => s.id === gallerySceneId) ?? GALLERY_SCENES[0];
  const currentChallenge =
    VISUAL_FLASH_CHALLENGES[flashChallengeIdx] ?? VISUAL_FLASH_CHALLENGES[0];

  useEffect(() => {
    if (subMode !== "gallery") return;
    void preloadNeuralSpeech(currentChallenge.options, {
      accent: accentMode,
      gender: "female",
    });
  }, [accentMode, currentChallenge.options, subMode]);

  return (
    <div className="thin-scroll h-full overflow-y-auto pr-0.5 pb-16 md:pb-4">
      <div className="space-y-3.5">
        {/* Thanh chuyển chế độ Video Bài Giảng vs Phòng Tranh Tương Tác + Bộ chọn Đa giọng thi thật */}
        <div className="card-elevated space-y-2.5 rounded-2xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <IconVideo />
              </span>
              <div>
                <h2 className="text-[14px] font-bold text-[var(--ink-primary)]">
                  Học Qua Hình Ảnh & Video Sinh Động
                </h2>
                <p className="text-[11.5px] text-[var(--ink-muted)]">
                  Đi thi Hội đồng Anh: Đọc đề Speaking dùng <strong>100% UK</strong>; phần Nghe gồm <strong>~60% UK + 40% Úc (AU) & Mỹ (US)</strong>
                </p>
              </div>
            </div>

            <SegmentedControl
              size="sm"
              value={subMode}
              onChange={(next) => {
                stopCinema();
                setSubMode(next);
              }}
              items={[
                { id: "cinema", label: "🎬 Video Bài Giảng B2" },
                { id: "gallery", label: "🖼 Khám Phá Tranh & Đố Nhanh" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                Giọng phát âm:
              </span>
              <SegmentedControl
                size="sm"
                value={accentMode}
                onChange={handleChangeAccent}
                items={[
                  { id: "UK", label: "🇬🇧 Anh (UK chủ đạo)" },
                  { id: "MIX", label: "🌐 Trộn UK·AU·US như thi" },
                  { id: "AU", label: "🇦🇺 Úc (AU)" },
                  { id: "US", label: "🇺🇸 Mỹ (US)" },
                ]}
              />

              <button
                type="button"
                onClick={toggleBlindMode}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[12px] font-bold transition ${
                  blindMode
                    ? "border-[var(--gold)] bg-[var(--gold)] text-white shadow-2xs"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent)]"
                }`}
              >
                {blindMode
                  ? "🙈 Chế độ Thi: Đang ẨN câu đọc & đáp án"
                  : "🙈 Bật Chế độ Thi (Ẩn câu đọc)"}
              </button>
            </div>

            {speechState.status !== "idle" && (
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--accent)]">
                <span className="h-2 w-2 animate-ping rounded-full bg-[var(--accent)]" />
                <span>
                  {speechState.status === "loading"
                    ? `Đang nạp giọng ${speechState.accent}...`
                    : `Đang phát giọng ${speechState.accent}`}
                </span>
                <button
                  type="button"
                  onClick={stopCinema}
                  className="ml-1 cursor-pointer rounded-md bg-[var(--danger-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--danger)]"
                >
                  ⏹ Dừng
                </button>
              </div>
            )}
          </div>
        </div>

        {subMode === "cinema" ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* CỘT TRÁI (7 PHẦN): MÀN HÌNH VIDEO CHUYỂN ĐỘNG / YOUTUBE + PHỤ ĐỀ SONG NGỮ */}
            <div className="space-y-3.5 lg:col-span-7">
              {/* Chọn 1 trong 3 bài học Video */}
              <div className="flex flex-wrap gap-2">
                {VIDEO_LESSONS.map((v, idx) => {
                  const active = idx === lessonIdx;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        stopCinema();
                        setLessonIdx(idx);
                        setSlideIdx(0);
                      }}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-[12px] font-semibold transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] shadow-2xs"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="text-[10.5px] font-bold uppercase opacity-80">
                        {v.skillTag}
                      </div>
                      <div className="mt-0.5 line-clamp-1 font-bold text-[var(--ink-primary)]">
                        {v.titleVi}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* KHUNG TRÌNH PHÁT VIDEO 16:9 */}
              <div className="card-elevated overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">{lesson.skillTag}</Badge>
                    <span className="text-[12px] font-semibold text-[var(--ink-secondary)]">
                      {lesson.durationLabel}
                    </span>
                  </div>

                  {/* Video YouTube nhúng cũ không tồn tại (404) → thay bằng tìm kiếm video thật */}
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      "British Council " + lesson.youtubeTitle
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    ▶ Tìm video thật trên YouTube ↗
                  </a>
                </div>

                {(
                  <div>
                    {/* Khung hình điện ảnh có hiệu ứng Ken Burns nhẹ + Lớp phủ Công thức + Phụ đề Karaoke */}
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                      <img
                        key={`${lesson.id}-${slide.id}`}
                        src={slide.imageUrl}
                        alt={slide.chapterVi}
                        className={`h-full w-full object-cover opacity-80 transition-transform duration-[7000ms] ease-out ${
                          playing ? "scale-108" : "scale-100"
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-slate-950/30" />

                      {/* Góc trên: Nhãn tầng kiến thức & Công thức đóng khung */}
                      <div className="absolute inset-x-4 top-3.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-indigo-600/95 px-3 py-1 text-[11px] font-extrabold tracking-wide text-white shadow-md">
                          {slide.highlightBadge}
                        </span>
                        <span className="font-mono-num rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur-xs">
                          Cảnh {slideIdx + 1}/{lesson.slides.length}
                        </span>
                      </div>

                      {/* Khung Công thức nổi giữa màn hình (ẩn khi bật Chế độ Thi Nghe Mù) */}
                      {(!blindMode || peekedIds.has(`vid:${slide.id}`)) && (
                        <div className="absolute inset-x-4 top-14 sm:inset-x-8">
                          <div className="inline-block max-w-full rounded-xl border border-white/20 bg-slate-900/75 px-3.5 py-2 text-[12.5px] font-bold text-amber-200 shadow-lg backdrop-blur-md sm:text-[13.5px]">
                            💡 {slide.visualFormula}
                          </div>
                        </div>
                      )}

                      {/* Đáy Video: Phụ đề song ngữ hoặc Khóa ẩn chữ chế độ Thi */}
                      <div className="absolute inset-x-4 bottom-3.5 rounded-xl border border-white/15 bg-black/75 p-3 text-center backdrop-blur-md sm:inset-x-6">
                        {blindMode && !peekedIds.has(`vid:${slide.id}`) ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-left">
                            <span className="text-[12.5px] font-semibold text-amber-200">
                              🙈 Phụ đề & Câu đọc đang ẩn để luyện tai thực chiến
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPeekedIds((prev) =>
                                  new Set(prev).add(`vid:${slide.id}`)
                                )
                              }
                              className="cursor-pointer rounded-lg bg-white/15 px-2.5 py-1 text-[11.5px] font-bold text-white hover:bg-white/25"
                            >
                              👁 Mở chữ cảnh này
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="text-[13.5px] leading-snug font-bold text-white sm:text-[15px]">
                              “{slide.narrationEn}”
                            </p>
                            <p className="mt-1 text-[12px] text-slate-300">
                              {slide.subtitleVi}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Thanh điều khiển Video (Play/Pause, Scrubber từng cảnh, Tốc độ 0.85x - 1.15x, Lưu FSRS) */}
                    <div className="space-y-2.5 bg-[var(--bg-surface)] p-3.5">
                      {/* Thanh tiến độ phân cảnh */}
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {lesson.slides.map((s, idx) => {
                          const active = idx === slideIdx;
                          const passed = idx < slideIdx;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                stopCinema();
                                setSlideIdx(idx);
                                void playNeuralSpeech(s.narrationEn, {
                                  accent: accentMode,
                                  gender: "female",
                                  playbackRate: rate,
                                });
                              }}
                              className={`cursor-pointer rounded-lg p-1.5 text-left transition ${
                                active
                                  ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                                  : passed
                                    ? "bg-[var(--success-soft)]/50"
                                    : "bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle)]/80"
                              }`}
                            >
                              <div className="h-1 w-full overflow-hidden rounded-full bg-black/10">
                                <div
                                  className={`h-full ${
                                    active
                                      ? "w-full bg-[var(--accent)]"
                                      : passed
                                        ? "w-full bg-[var(--success)]"
                                        : "w-0"
                                  }`}
                                />
                              </div>
                              <div className="mt-1 truncate text-[10.5px] font-semibold text-[var(--ink-primary)]">
                                {idx + 1}. {s.chapterVi.split(":")[0]}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {playing ? (
                            <Button
                              variant="danger"
                              size="sm"
                              leftIcon={<IconPause />}
                              onClick={stopCinema}
                            >
                              Tạm dừng
                            </Button>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<IconPlay />}
                              onClick={() => void playFromSlide(slideIdx)}
                            >
                              Phát Video liên hoàn
                            </Button>
                          )}

                          <Button
                            variant="secondary"
                            size="xs"
                            leftIcon={
                              speechState.status === "playing" &&
                              speechState.activeText === slide.narrationEn.trim() ? (
                                <IconStop />
                              ) : (
                                <IconVolume />
                              )
                            }
                            onClick={() =>
                              void playNeuralSpeech(slide.narrationEn, {
                                accent: accentMode,
                                gender: "female",
                                playbackRate: rate,
                                toggleIfSame: true,
                              })
                            }
                          >
                            {speechState.status === "loading" &&
                            speechState.activeText === slide.narrationEn.trim()
                              ? "Đang nạp âm..."
                              : speechState.status === "playing" &&
                                  speechState.activeText === slide.narrationEn.trim()
                                ? "Đang đọc · Bấm dừng"
                                : "Nghe cảnh này"}
                          </Button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {([0.85, 1.0, 1.15] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setRate(r)}
                              className={`font-mono-num cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold ${
                                rate === r
                                  ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              {r}x
                            </button>
                          ))}

                          <Button
                            variant={savedKeys.has(slide.id) ? "success" : "soft"}
                            size="xs"
                            onClick={() => void handleSavePhrase(slide)}
                          >
                            {savedKeys.has(slide.id)
                              ? "✓ Đã lưu FSRS"
                              : blindMode
                                ? "+ Lưu cụm cảnh này vào FSRS"
                                : `+ Lưu "${slide.keyPhraseEn.slice(0, 22)}..."`}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* CỘT PHẢI (5 PHẦN): KỊCH BẢN TƯƠNG TÁC & QUIZ KIỂM TRA NHANH SAU VIDEO */}
            <div className="space-y-3.5 lg:col-span-5">
              <div className="card-elevated rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                    Kịch bản Video & Cụm ăn điểm B2
                  </h3>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Bấm dòng bất kỳ để nhảy cảnh
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  {lesson.slides.map((s, idx) => {
                    const active = idx === slideIdx;
                    const isLineSpeaking =
                      speechState.status !== "idle" &&
                      speechState.activeText === s.narrationEn.trim();
                    const lineAcc = resolvePracticeAccent(accentMode, s.narrationEn);
                    return (
                      <div
                        key={s.id}
                        onClick={() => {
                          setPlaying(false);
                          playTokenRef.current += 1;
                          setSlideIdx(idx);
                          void playNeuralSpeech(s.narrationEn, {
                            accent: accentMode,
                            gender: "female",
                            playbackRate: rate,
                            toggleIfSame: active && isLineSpeaking,
                          });
                        }}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          isLineSpeaking
                            ? "border-emerald-500 bg-[var(--success-soft)]/45 ring-1 ring-emerald-500/40"
                            : active
                              ? "border-[var(--accent)] bg-[var(--accent-soft)]/55"
                              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[var(--accent)]">{s.chapterVi}</span>
                          <span className="font-mono-num font-semibold text-[var(--ink-secondary)]">
                            {isLineSpeaking
                              ? speechState.status === "loading"
                                ? `⏳ Đang nạp (${lineAcc})...`
                                : `🔊 Đang phát (${lineAcc})`
                              : `🔊 ${lineAcc}`}
                          </span>
                        </div>
                        {blindMode && !peekedIds.has(`script:${s.id}`) ? (
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-[12px] italic text-[var(--ink-muted)]">
                              🙈 Đã ẩn câu đọc — Bấm vào ô để nghe bằng tai
                            </span>
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setPeekedIds((prev) =>
                                  new Set(prev).add(`script:${s.id}`)
                                );
                              }}
                              className="shrink-0 cursor-pointer rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]"
                            >
                              👁 Xem chữ
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 text-[12.5px] leading-relaxed font-medium text-[var(--ink-primary)]">
                              {s.narrationEn}
                            </p>
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                              ★ Cụm B2: {s.keyPhraseEn} — {s.keyPhraseVi}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quiz áp dụng ngay sau khi xem */}
              <div className="card-elevated space-y-3 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                    Kiểm tra phản xạ sau Video
                  </h3>
                  <Badge tone="gold">Tuỳ chọn</Badge>
                </div>

                {lesson.quiz.map((q, qIdx) => {
                  const key = `${lesson.id}:${q.id}`;
                  const picked = quizAns[key];
                  return (
                    <div
                      key={q.id}
                      className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
                    >
                      <div className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                        Câu {qIdx + 1}. {q.promptVi}
                      </div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oIdx) => {
                          const isChosen = picked === oIdx;
                          const isCorrect = oIdx === q.correctIndex;
                          let cls =
                            "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]";
                          if (picked !== undefined && isCorrect)
                            cls =
                              "border-emerald-500 bg-[var(--success-soft)] font-bold text-[var(--success)]";
                          else if (isChosen && !isCorrect)
                            cls =
                              "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";

                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setQuizAns((prev) => ({ ...prev, [key]: oIdx }))
                              }
                              className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-[12px] transition ${cls}`}
                            >
                              {String.fromCharCode(65 + oIdx)}. {opt}
                            </button>
                          );
                        })}
                      </div>
                      {picked !== undefined && (
                        <p className="text-[11.5px] text-[var(--ink-secondary)]">
                          💡 {q.explainVi}
                        </p>
                      )}
                    </div>
                  );
                })}

                <Button
                  variant={completedLogged.has(lesson.id) ? "success" : "primary"}
                  size="sm"
                  fullWidth
                  leftIcon={<IconCheck />}
                  onClick={() => void handleLogVideoMinutes()}
                >
                  {completedLogged.has(lesson.id)
                    ? "✓ Đã xem xong bài này (phút học tính theo thời gian xem thật)"
                    : "Đánh dấu đã xem xong bài Video này"}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* CHẾ ĐỘ 2: PHÒNG KHÁM PHÁ TRANH TƯƠNG TÁC & ĐỐ NHANH NHÌN ẢNH CHỌN CỤM B2 */
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap gap-2">
                {GALLERY_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setGallerySceneId(sc.id)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition ${
                      gallerySceneId === sc.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              <AptisPhotoScene
                scene={currentGalleryScene}
                blindText={blindMode}
                accentMode={accentMode}
                onSavedCard={onProgressUpdated}
              />

              {/* Nghe mẫu bài tả trọn vẹn 45s của bức tranh đang chọn */}
              {SCENE_VISUAL_ASSETS[currentGalleryScene.id] && (
                <div className="card-elevated rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--ink-primary)]">
                      Bài mẫu tả trọn vẹn 45 giây cho bức tranh này
                    </span>
                    <div className="flex items-center gap-1.5">
                      {blindMode && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => setRevealModel45s((v) => !v)}
                        >
                          {revealModel45s ? "🙈 Ẩn lại văn bản" : "👁 Hiện văn bản"}
                        </Button>
                      )}
                      <Button
                        variant="soft"
                        size="xs"
                        leftIcon={<IconVolume />}
                        onClick={() => {
                          const fullText = SCENE_VISUAL_ASSETS[
                            currentGalleryScene.id
                          ].hotspots
                            .map((h) => h.sentenceEn)
                            .join(" ");
                          void playNeuralSpeech(fullText, {
                            accent: accentMode,
                            gender: "female",
                            toggleIfSame: true,
                          });
                        }}
                      >
                        🔊 Nghe mẫu 45s
                      </Button>
                    </div>
                  </div>
                  {blindMode && !revealModel45s ? (
                    <p className="mt-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-[12px] text-[var(--ink-muted)]">
                      🙈 Đang ẩn toàn bộ lời bài nói mẫu 45s — Hãy bấm <strong>🔊 Nghe mẫu 45s</strong> để luyện bắt ý bằng tai trước!
                    </p>
                  ) : (
                    <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                      {SCENE_VISUAL_ASSETS[currentGalleryScene.id].hotspots
                        .map((h) => h.sentenceEn)
                        .join(" ")}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Cột phải: Trò chơi Nhìn Tranh Phản Xạ Cụm B2 */}
            <div className="card-elevated flex flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone="accent">
                    <IconSparkles className="h-3 w-3" />
                    <span>Minigame Thị Giác · Câu {flashChallengeIdx + 1}/{VISUAL_FLASH_CHALLENGES.length}</span>
                  </Badge>
                </div>

                <img
                  src={SCENE_VISUAL_ASSETS[currentChallenge.sceneId]?.imageUrl}
                  alt="Visual challenge"
                  className="h-44 w-full rounded-xl object-cover"
                />

                <h3 className="text-[14px] font-bold text-[var(--ink-primary)]">
                  {blindMode && flashPicked === null
                    ? "🙈 Nghe lần lượt 3 băng A, B, C và chọn câu mô tả ĐÚNG bức ảnh trên:"
                    : currentChallenge.questionVi}
                </h3>

                <div className="space-y-2">
                  {currentChallenge.options.map((opt, idx) => {
                    const isPicked = flashPicked === idx;
                    const isRight = idx === currentChallenge.correct;
                    const letter = String.fromCharCode(65 + idx);
                    let cls =
                      "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]";
                    if (flashPicked !== null && isRight)
                      cls =
                        "border-emerald-500 bg-[var(--success-soft)] font-bold text-[var(--success)]";
                    else if (isPicked && !isRight)
                      cls =
                        "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";

                    if (blindMode && flashPicked === null) {
                      const isOptPlaying =
                        speechState.status !== "idle" &&
                        speechState.activeText === opt.trim();
                      return (
                        <div
                          key={opt}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5"
                        >
                          <Button
                            variant={isOptPlaying ? "dark" : "secondary"}
                            size="sm"
                            leftIcon={isOptPlaying ? <IconStop /> : <IconVolume />}
                            onClick={() =>
                              void playNeuralSpeech(opt, {
                                accent: accentMode,
                                gender: "female",
                                toggleIfSame: true,
                              })
                            }
                          >
                            {isOptPlaying
                              ? `Đang phát băng ${letter}...`
                              : `Nghe băng ${letter} (Đã ẩn chữ)`}
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setFlashPicked(idx)}
                          >
                            Chọn {letter}
                          </Button>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setFlashPicked(idx);
                          if (isRight) {
                            void playNeuralSpeech(opt, {
                              accent: accentMode,
                              gender: "female",
                            });
                          }
                        }}
                        className={`w-full cursor-pointer rounded-xl border p-3 text-left text-[12.5px] leading-snug transition ${cls}`}
                      >
                        {letter}. {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                <span className="text-[11.5px] text-[var(--ink-muted)]">
                  Chọn đúng sẽ tự phát âm mẫu UK
                </span>
                <Button
                  variant="dark"
                  size="sm"
                  onClick={() => {
                    setFlashPicked(null);
                    setFlashChallengeIdx(
                      (i) => (i + 1) % VISUAL_FLASH_CHALLENGES.length
                    );
                  }}
                >
                  Tranh tiếp theo →
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
