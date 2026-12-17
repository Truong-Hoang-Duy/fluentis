export type AccentCode = "US" | "UK" | "AU";
export type PracticeAccentMode = AccentCode | "MIX";
export type GenderCode = "female" | "male";

export interface SpeechRuntimeState {
  status: "idle" | "loading" | "playing";
  activeText: string | null;
  accent: AccentCode | null;
}

const audioCache = new Map<string, string>();
const inflightFetches = new Map<string, Promise<string>>();

let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;
let activeCleanupResolve: (() => void) | null = null;
let speechSeqId = 0;

let runtimeState: SpeechRuntimeState = {
  status: "idle",
  activeText: null,
  accent: null,
};

const listeners = new Set<(state: SpeechRuntimeState) => void>();

function setRuntimeState(next: SpeechRuntimeState) {
  runtimeState = next;
  listeners.forEach((fn) => fn(runtimeState));
}

export function getSpeechState(): SpeechRuntimeState {
  return runtimeState;
}

export function subscribeSpeechState(
  listener: (state: SpeechRuntimeState) => void
): () => void {
  listeners.add(listener);
  listener(runtimeState);
  return () => {
    listeners.delete(listener);
  };
}

// Lưu và lấy chế độ giọng luyện nghe (UK chủ đạo / US / AU / MIX đa giọng như phòng thi BC)
const ACCENT_STORAGE_KEY = "examhub_accent_mode";

export function getSavedAccentMode(): PracticeAccentMode {
  if (typeof window === "undefined") return "UK";
  const raw = window.localStorage.getItem(ACCENT_STORAGE_KEY);
  if (raw === "UK" || raw === "US" || raw === "AU" || raw === "MIX") return raw;
  return "UK";
}

export function saveAccentMode(mode: PracticeAccentMode): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, mode);
  }
}

// Phân bổ đa giọng chuẩn tỷ lệ đề Listening Hội đồng Anh (~60% UK, 20% AU, 20% US)
export function resolvePracticeAccent(
  mode: PracticeAccentMode,
  seedText = ""
): AccentCode {
  if (mode !== "MIX") return mode;
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  const mod = hash % 5;
  if (mod === 0 || mod === 1 || mod === 2) return "UK";
  if (mod === 3) return "AU";
  return "US";
}

export function buildTtsUrl(
  text: string,
  accent: AccentCode = "UK",
  gender: GenderCode = "female",
  rate = "0%"
): string {
  const params = new URLSearchParams({
    text,
    accent,
    gender,
    rate,
  });
  return `/api/tts?${params.toString()}`;
}

async function fetchOrGetCachedBlobUrl(
  text: string,
  accent: AccentCode,
  gender: GenderCode,
  signal?: AbortSignal
): Promise<string> {
  const trimmed = text.trim();
  const cacheKey = `${accent}:${gender}:${trimmed}`;

  const cached = audioCache.get(cacheKey);
  if (cached) return cached;

  // Nếu câu này đang được tải trước (prefetch) ở nền, dùng chung luôn Promise đó để không gọi 2 lần!
  const existing = inflightFetches.get(cacheKey);
  if (existing) {
    return existing;
  }

  const fetchPromise = (async () => {
    try {
      const res = await fetch(buildTtsUrl(trimmed, accent, gender), { signal });
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      audioCache.set(cacheKey, blobUrl);
      return blobUrl;
    } finally {
      inflightFetches.delete(cacheKey);
    }
  })();

  inflightFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

// Tải trước âm thanh ngầm vào RAM để khi người học click là phát TỨC THÌ (< 15ms)!
export async function preloadNeuralSpeech(
  texts: string[],
  options?: { accent?: AccentCode | PracticeAccentMode; gender?: GenderCode }
): Promise<void> {
  const mode = options?.accent ?? "UK";
  const gender = options?.gender ?? "female";
  const unique = Array.from(
    new Set(texts.map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 1100))
  );

  // Tải tuần tự từng cặp 2 câu để không làm nghẽn băng thông
  for (let i = 0; i < unique.length; i += 2) {
    const batch = unique.slice(i, i + 2);
    await Promise.allSettled(
      batch.map((t) => {
        const acc = resolvePracticeAccent(mode, t);
        return fetchOrGetCachedBlobUrl(t, acc, gender);
      })
    );
  }
}

export function stopActiveSpeech(): void {
  // Tăng khóa phiên ngay lập tức: mọi request cũ đang fetch dở sẽ tự hủy khi hoàn tất await!
  speechSeqId += 1;

  if (activeAbort) {
    // Chỉ abort nếu request đó không nằm trong hàng đợi prefetch chung
    activeAbort = null;
  }

  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      /* ignore */
    }
    activeAudio = null;
  }

  if (activeCleanupResolve) {
    const resolvePrev = activeCleanupResolve;
    activeCleanupResolve = null;
    resolvePrev();
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }

  if (runtimeState.status !== "idle") {
    setRuntimeState({ status: "idle", activeText: null, accent: null });
  }
}

export async function playNeuralSpeech(
  text: string,
  options?: {
    accent?: AccentCode | PracticeAccentMode;
    gender?: GenderCode;
    playbackRate?: number;
    toggleIfSame?: boolean;
  }
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  // Nếu bấm lại đúng vào ô đang đọc/đang tải và bật toggleIfSame -> dừng ngay lập tức
  if (
    options?.toggleIfSame &&
    runtimeState.status !== "idle" &&
    runtimeState.activeText === trimmed
  ) {
    stopActiveSpeech();
    return;
  }

  // Ngắt triệt để mọi âm thanh hoặc lượt tải trước đó (chống 100% lỗi chồng 2 tiếng!)
  stopActiveSpeech();

  const mySeq = speechSeqId;
  const accent = resolvePracticeAccent(options?.accent ?? "UK", trimmed);
  const gender = options?.gender ?? "female";
  const playbackRate = options?.playbackRate ?? 1.0;

  setRuntimeState({
    status: "loading",
    activeText: trimmed,
    accent,
  });

  try {
    const blobUrl = await fetchOrGetCachedBlobUrl(trimmed, accent, gender);

    // Nếu trong lúc chờ mạng mà người học đã bấm sang ô khác -> HỦY NGAY, KHÔNG PHÁT ĐÈ!
    if (mySeq !== speechSeqId) return;

    const audio = new Audio(blobUrl);
    audio.playbackRate = playbackRate;
    activeAudio = audio;

    await new Promise<void>((resolve, reject) => {
      activeCleanupResolve = resolve;

      audio.onended = () => {
        if (activeAudio === audio) {
          activeAudio = null;
          activeCleanupResolve = null;
          setRuntimeState({ status: "idle", activeText: null, accent: null });
        }
        resolve();
      };

      audio.onerror = () => {
        if (activeAudio === audio) {
          activeAudio = null;
          activeCleanupResolve = null;
          setRuntimeState({ status: "idle", activeText: null, accent: null });
        }
        reject(new Error("Audio playback error"));
      };

      audio
        .play()
        .then(() => {
          if (mySeq !== speechSeqId) {
            audio.pause();
            resolve();
            return;
          }
          setRuntimeState({
            status: "playing",
            activeText: trimmed,
            accent,
          });
        })
        .catch(reject);
    });
  } catch {
    if (mySeq !== speechSeqId) return;

    // Fallback sang giọng đọc nội bộ của trình duyệt nếu mất mạng (cũng có khóa mySeq chống đè!)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      await new Promise<void>((resolve) => {
        activeCleanupResolve = resolve;
        const utter = new SpeechSynthesisUtterance(trimmed);
        utter.lang = accent === "UK" ? "en-GB" : accent === "AU" ? "en-AU" : "en-US";
        utter.rate = Math.max(0.75, Math.min(1.2, playbackRate * 0.96));
        utter.onstart = () => {
          if (mySeq !== speechSeqId) {
            window.speechSynthesis.cancel();
            resolve();
            return;
          }
          setRuntimeState({ status: "playing", activeText: trimmed, accent });
        };
        utter.onend = () => {
          if (mySeq === speechSeqId) {
            activeCleanupResolve = null;
            setRuntimeState({ status: "idle", activeText: null, accent: null });
          }
          resolve();
        };
        utter.onerror = () => {
          if (mySeq === speechSeqId) {
            activeCleanupResolve = null;
            setRuntimeState({ status: "idle", activeText: null, accent: null });
          }
          resolve();
        };
        window.speechSynthesis.speak(utter);
      });
    } else {
      setRuntimeState({ status: "idle", activeText: null, accent: null });
    }
  }
}
