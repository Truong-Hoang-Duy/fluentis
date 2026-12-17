import { useEffect, useState } from "react";
import { api, type SpeakingVisualScene } from "../../lib/api";
import {
  getSavedAccentMode,
  playNeuralSpeech,
  preloadNeuralSpeech,
  resolvePracticeAccent,
  subscribeSpeechState,
  type PracticeAccentMode,
  type SpeechRuntimeState,
} from "../../lib/audio";
import { IconStop, IconVolume } from "../common/Icons";
import { Badge, Button } from "../ui/Primitives";

export interface PhotoHotspot {
  id: string;
  xPct: number;
  yPct: number;
  layerVi: string;
  collocationEn: string;
  sentenceEn: string;
  meaningVi: string;
}

export const SCENE_VISUAL_ASSETS: Record<
  string,
  {
    imageUrl: string;
    titleEn: string;
    hotspots: PhotoHotspot[];
  }
> = {
  "cafe-teamwork": {
    imageUrl: "/images/aptis/cafe-teamwork.jpg",
    titleEn: "Collaborating in a Sunlit Modern Café",
    hotspots: [
      {
        id: "h1",
        xPct: 48,
        yPct: 46,
        layerVi: "1. Tiền cảnh · Hành động chính",
        collocationEn: "collaborate on a project / point at growth charts",
        sentenceEn:
          "In the foreground, two young colleagues are collaborating closely and pointing at growth charts on a laptop.",
        meaningVi:
          "Ở tiền cảnh, hai đồng nghiệp trẻ đang phối hợp chặt chẽ và chỉ vào biểu đồ tăng trưởng trên laptop.",
      },
      {
        id: "h2",
        xPct: 26,
        yPct: 78,
        layerVi: "2. Chi tiết trên bàn",
        collocationEn: "ceramic coffee cups & handwritten notes",
        sentenceEn:
          "On the wooden table in front of them, there are two ceramic coffee cups and a notepad for jotting down ideas.",
        meaningVi:
          "Trên mặt bàn gỗ trước mặt họ có hai tách cà phê sứ và cuốn sổ tay để ghi nhanh ý tưởng.",
      },
      {
        id: "h3",
        xPct: 76,
        yPct: 24,
        layerVi: "3. Hậu cảnh · Không gian",
        collocationEn: "sunlit window & cosy barista counter",
        sentenceEn:
          "In the background, natural morning sunlight streams through a large window near indoor plants and a cosy counter.",
        meaningVi:
          "Ở hậu cảnh, nắng sáng tự nhiên chiếu qua khung cửa sổ lớn cạnh cây xanh và quầy pha chế ấm cúng.",
      },
      {
        id: "h4",
        xPct: 62,
        yPct: 34,
        layerVi: "4. Suy đoán ăn điểm B2",
        collocationEn: "Judging from their enthusiastic expressions...",
        sentenceEn:
          "Judging from their enthusiastic expressions, they seem deeply engaged—perhaps preparing for an upcoming client pitch.",
        meaningVi:
          "Đánh giá qua nét mặt hào hứng, họ có vẻ rất nhập tâm — có lẽ đang chuẩn bị cho buổi thuyết trình sắp tới.",
      },
    ],
  },
  "lecture-hall": {
    imageUrl: "/images/aptis/lecture-hall.jpg",
    titleEn: "Interactive University Lecture Hall",
    hotspots: [
      {
        id: "l1",
        xPct: 34,
        yPct: 54,
        layerVi: "1. Tiền cảnh · Sinh viên tương tác",
        collocationEn: "raise a hand eagerly / face-to-face discussion",
        sentenceEn:
          "In the first picture, university students are seated in rows, with one student eagerly raising her hand to ask a question.",
        meaningVi:
          "Ở bức ảnh đầu tiên, sinh viên ngồi theo dãy bàn và một bạn hào hứng giơ tay đặt câu hỏi trực tiếp.",
      },
      {
        id: "l2",
        xPct: 74,
        yPct: 30,
        layerVi: "2. Hậu cảnh · Giảng viên",
        collocationEn: "explain concepts beside a whiteboard",
        sentenceEn:
          "At the front of the lecture hall, a lecturer is explaining key diagrams on a large whiteboard.",
        meaningVi:
          "Ở phía trên giảng đường, giảng viên đang giải thích các sơ đồ chính trên bảng trắng lớn.",
      },
      {
        id: "l3",
        xPct: 55,
        yPct: 72,
        layerVi: "3. Câu nối đối lập B2 (Part 3)",
        collocationEn: "lively and collaborative atmosphere, whereas...",
        sentenceEn:
          "Picture A creates a lively, collaborative classroom atmosphere, whereas Picture B depicts solitary self-paced learning.",
        meaningVi:
          "Tranh A tạo bầu không khí lớp học sôi nổi và giàu tương tác, trái ngược với việc tự học độc lập ở Tranh B.",
      },
    ],
  },
  "home-online-study": {
    imageUrl: "/images/aptis/home-online-study.svg",
    titleEn: "Independent Online Learning at Night",
    hotspots: [
      {
        id: "s1",
        xPct: 48,
        yPct: 48,
        layerVi: "1. Trung tâm · Tự học tập trung",
        collocationEn: "wear noise-cancelling headphones / study at one's own pace",
        sentenceEn:
          "In contrast, the second picture shows a learner wearing over-ear headphones and studying independently at home.",
        meaningVi:
          "Ngược lại, bức tranh thứ hai cho thấy một học viên đeo tai nghe chụp tai và tự học độc lập tại nhà.",
      },
      {
        id: "s2",
        xPct: 25,
        yPct: 44,
        layerVi: "2. Ánh sáng & Góc học tập",
        collocationEn: "under the warm glow of a desk lamp",
        sentenceEn:
          "The tidy wooden desk is illuminated by the warm glow of a lamp, creating a distraction-free environment.",
        meaningVi:
          "Chiếc bàn gỗ gọn gàng được chiếu sáng bởi ánh đèn bàn ấm áp, tạo không gian không xao nhãng.",
      },
      {
        id: "s3",
        xPct: 78,
        yPct: 26,
        layerVi: "3. Hậu cảnh · Cửa sổ đêm",
        collocationEn: "quiet evening skyline outside the window",
        sentenceEn:
          "In the background, a quiet evening sky outside the window highlights the flexibility of late-night online courses.",
        meaningVi:
          "Ở hậu cảnh, bầu trời đêm yên tĩnh ngoài cửa sổ làm nổi bật sự linh hoạt về giờ giấc của các khóa học online.",
      },
    ],
  },
  "outdoor-market": {
    imageUrl: "/images/aptis/outdoor-market.svg",
    titleEn: "Bustling Weekend Farmers' Market",
    hotspots: [
      {
        id: "m1",
        xPct: 35,
        yPct: 58,
        layerVi: "1. Tiền cảnh · Quầy nông sản tươi",
        collocationEn: "wooden crates of fresh organic produce",
        sentenceEn:
          "In the foreground, colourful wooden crates are packed with freshly harvested fruits and organic vegetables.",
        meaningVi:
          "Ở tiền cảnh, những khay gỗ đầy màu sắc bày kín trái cây mới thu hoạch và rau củ hữu cơ.",
      },
      {
        id: "m2",
        xPct: 54,
        yPct: 48,
        layerVi: "2. Giao tiếp mua bán",
        collocationEn: "chat warmly with a local vendor",
        sentenceEn:
          "A shopper carrying a reusable tote bag is chatting warmly with a friendly stallholder in an apron.",
        meaningVi:
          "Một người mua hàng mang túi vải tái sử dụng đang trò chuyện vui vẻ với người bán hàng đeo tạp dề.",
      },
      {
        id: "m3",
        xPct: 82,
        yPct: 24,
        layerVi: "3. Không khí ngoài trời B2",
        collocationEn: "vibrant open-air community vibe",
        sentenceEn:
          "Bathed in bright weekend sunshine, the scene conveys a vibrant open-air community atmosphere.",
        meaningVi:
          "Ngập tràn nắng cuối tuần, khung cảnh truyền tải bầu không khí cộng đồng ngoài trời đầy sức sống.",
      },
    ],
  },
};

export function AptisPhotoScene({
  scene,
  compact = false,
  examMode = false,
  blindText = false,
  accentMode,
  onSavedCard,
}: {
  scene: SpeakingVisualScene;
  compact?: boolean;
  examMode?: boolean;
  blindText?: boolean;
  accentMode?: PracticeAccentMode;
  onSavedCard?: () => void;
}) {
  const asset = SCENE_VISUAL_ASSETS[scene.id];
  const resolvedImage = scene.imageUrl ?? asset?.imageUrl;
  const hotspots = !examMode ? (asset?.hotspots ?? []) : [];
  const effectiveAccent = accentMode ?? getSavedAccentMode();

  const [showPins, setShowPins] = useState(!examMode);
  const [localBlind, setLocalBlind] = useState(blindText);
  const [revealedPinIds, setRevealedPinIds] = useState<Set<string>>(() => new Set());
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [savedPinIds, setSavedPinIds] = useState<Set<string>>(() => new Set());
  const [speechState, setSpeechState] = useState<SpeechRuntimeState>({
    status: "idle",
    activeText: null,
    accent: null,
  });

  useEffect(() => {
    setLocalBlind(blindText);
    if (blindText) setRevealedPinIds(new Set());
  }, [blindText]);

  useEffect(() => subscribeSpeechState(setSpeechState), []);

  // Tải trước toàn bộ câu mẫu của các điểm chạm trên bức tranh vào RAM để click phát NGAY LẬP TỨC!
  useEffect(() => {
    if (examMode || hotspots.length === 0) return;
    void preloadNeuralSpeech(
      hotspots.map((h) => h.sentenceEn),
      { accent: effectiveAccent, gender: "female" }
    );
  }, [effectiveAccent, examMode, hotspots, scene.id]);

  const activePin = hotspots.find((h) => h.id === activePinId) ?? null;

  const handleSaveHotspot = async (pin: PhotoHotspot) => {
    if (savedPinIds.has(pin.id)) return;
    await api.saveReviewCard({
      itemType: "upgrade",
      skill: "speaking",
      frontLabel: `Cụm tả tranh B2 · ${scene.label}`,
      frontPrompt: pin.meaningVi,
      backAnswer: pin.collocationEn,
      backEn: pin.sentenceEn,
      backVi: pin.meaningVi,
    });
    setSavedPinIds((prev) => new Set(prev).add(pin.id));
    onSavedCard?.();
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-1.5 text-[11.5px]">
        <span className="font-bold text-[var(--ink-primary)]">{scene.label}</span>
        {hotspots.length > 0 ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLocalBlind((b) => !b);
                setRevealedPinIds(new Set());
              }}
              className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                localBlind
                  ? "border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
              }`}
            >
              {localBlind ? "🙈 Đang ẩn câu đọc" : "👁 Hiện câu đọc"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPins((v) => !v);
                setActivePinId(null);
              }}
              className="cursor-pointer rounded-full border border-[var(--accent)]/30 bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
            >
              {showPins ? "Ẩn nút số" : `🔍 Bật ${hotspots.length} nút số`}
            </button>
          </div>
        ) : (
          <span className="text-[10.5px] text-[var(--ink-muted)]">
            Quan sát Tiền cảnh & Hậu cảnh
          </span>
        )}
      </div>

      <div className="relative overflow-hidden bg-[var(--bg-canvas)]">
        {resolvedImage ? (
          <img
            src={resolvedImage}
            alt={scene.label}
            className={`w-full object-cover transition duration-300 ${
              compact ? "h-44 sm:h-48" : "h-56 sm:h-64"
            }`}
          />
        ) : (
          <div className="flex h-48 items-center justify-center text-[12px] text-[var(--ink-muted)]">
            {scene.label}
          </div>
        )}

        {/* Các nút chấm sáng (Interactive B2 Hotspots) đặt trực tiếp lên bức ảnh */}
        {showPins &&
          hotspots.map((pin, idx) => {
            const isSelected = activePinId === pin.id;
            const isPinSpeaking =
              speechState.status !== "idle" &&
              speechState.activeText === pin.sentenceEn.trim();
            return (
              <button
                key={pin.id}
                type="button"
                style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                onClick={() => {
                  setActivePinId(pin.id);
                  void playNeuralSpeech(pin.sentenceEn, {
                    accent: effectiveAccent,
                    gender: "female",
                    toggleIfSame: isSelected && isPinSpeaking,
                  });
                }}
                title={`${pin.layerVi}: ${pin.collocationEn}`}
                className={`font-mono-num absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-white font-extrabold shadow-md transition-transform hover:scale-110 ${
                  compact ? "h-6 w-6 text-[11px]" : "h-7 w-7 text-[12px]"
                } ${
                  isPinSpeaking
                    ? "scale-115 animate-pulse bg-emerald-600 text-white ring-4 ring-emerald-400/50"
                    : isSelected
                      ? "scale-115 bg-[var(--gold)] text-white ring-4 ring-amber-400/45"
                      : "bg-[var(--accent)] text-white ring-4 ring-indigo-500/30"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
      </div>

      {/* Thẻ bật ra ngay dưới bức ảnh khi người học chạm vào điểm nóng */}
      {activePin ? (
        <div className="animate-pop-in space-y-2 border-t border-[var(--accent)]/25 bg-[var(--accent-soft)]/55 p-3">
          {(() => {
            const pinText = activePin.sentenceEn.trim();
            const isThisActive = speechState.activeText === pinText;
            const isThisLoading = isThisActive && speechState.status === "loading";
            const isThisPlaying = isThisActive && speechState.status === "playing";
            const resolvedAcc = resolvePracticeAccent(effectiveAccent, pinText);

            return (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone="accent">{activePin.layerVi}</Badge>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant={isThisPlaying ? "dark" : "secondary"}
                    size="xs"
                    leftIcon={isThisPlaying ? <IconStop /> : <IconVolume />}
                    onClick={() =>
                      void playNeuralSpeech(activePin.sentenceEn, {
                        accent: effectiveAccent,
                        gender: "female",
                        toggleIfSame: true,
                      })
                    }
                  >
                    {isThisLoading
                      ? `Đang nạp (${resolvedAcc})...`
                      : isThisPlaying
                        ? `Đang đọc (${speechState.accent ?? resolvedAcc}) · Dừng`
                        : `Nghe mẫu (${resolvedAcc})`}
                  </Button>
                  <Button
                    variant={savedPinIds.has(activePin.id) ? "success" : "primary"}
                    size="xs"
                    onClick={() => void handleSaveHotspot(activePin)}
                  >
                    {savedPinIds.has(activePin.id) ? "✓ Đã lưu FSRS" : "+ Lưu FSRS"}
                  </Button>
                </div>
              </div>
            );
          })()}
          <div className="text-[12.5px] font-bold text-[var(--accent)]">
            {localBlind && !revealedPinIds.has(activePin.id) ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--accent)]/40 bg-[var(--bg-surface)] p-3">
                <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  🙈 Câu đọc đang ẩn để luyện tai thực chiến — Hãy nghe và nhại lại trước!
                </span>
                <Button
                  variant="soft"
                  size="xs"
                  onClick={() =>
                    setRevealedPinIds((prev) => new Set(prev).add(activePin.id))
                  }
                >
                  👁 Mở chữ kiểm tra
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div>★ Cụm B2: {activePin.collocationEn}</div>
                <p className="text-[13px] leading-relaxed font-medium text-[var(--ink-primary)]">
                  “{activePin.sentenceEn}”
                </p>
                <p className="text-[11.5px] font-normal text-[var(--ink-secondary)]">
                  {activePin.meaningVi}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11.5px] leading-snug text-[var(--ink-secondary)]">
          <span>
            {examMode || localBlind
              ? "🙈 Đang ẩn gợi ý mô tả tranh (Chế độ luyện phản xạ thực chiến)"
              : scene.captionVi}
          </span>
          {showPins && hotspots.length > 0 && (
            <span className="shrink-0 font-semibold text-[var(--accent)]">
              Chạm số 1–{hotspots.length} để nghe 👆
            </span>
          )}
        </div>
      )}
    </div>
  );
}
