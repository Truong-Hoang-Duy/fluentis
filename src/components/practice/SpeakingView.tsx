import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type SpeakingExerciseRecord, type SpeakingSubmissionItem } from "../../lib/api";
import {
  playNeuralSpeech,
  preloadNeuralSpeech,
  stopActiveSpeech,
} from "../../lib/audio";
import { formatExamScoreFull } from "../../lib/examUtils";
import { pickNextExercise, staleContentNoticeVi } from "../../lib/exercisePicker";
import type { ExamTrack } from "../../types/vstep";
import { DualLangText } from "../common/DualLangText";
import { IconMic, IconPlay, IconStop, IconVolume } from "../common/Icons";
import type { PracticeFocus } from "../layout/GuidedSessionBar";
import { AptisPhotoScene } from "./AptisPhotoScene";

interface SpeakingViewProps {
  focus?: PracticeFocus | null;
  currentDay: number;
  explainDefaultLang: "en" | "vi";
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

/** Tiếng bíp ngắn giống máy thi trước khi bắt đầu ghi âm */
function playBeep(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.18;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
      osc.onended = () => {
        ctx.close().catch(() => {});
        resolve();
      };
    } catch {
      resolve();
    }
  });
}

type SpeechRecInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function SpeakingView({
  focus,
  currentDay,
  explainDefaultLang,
  onProgressUpdated,
  onContextChange,
}: SpeakingViewProps) {
  const [examTrack, setExamTrack] = useState<ExamTrack | null>(null);
  const [items, setItems] = useState<SpeakingExerciseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [openedFresh, setOpenedFresh] = useState(true);
  const [selectionNote, setSelectionNote] = useState<string | null>(null);
  const choiceKeyRef = useRef<string | null>(null);
  const [showHints, setShowHints] = useState(false);
  const [yourIdea, setYourIdea] = useState("");
  const [rightTab, setRightTab] = useState<"studio" | "history" | "shadowing">("studio");
  const [shadowRate, setShadowRate] = useState<0.85 | 1.0>(1.0);

  // VLU Room Noise (âm nền phòng thi nhẹ bằng Web Audio API)
  const [roomNoiseOn, setRoomNoiseOn] = useState(false);
  const noiseCtxRef = useRef<AudioContext | null>(null);

  // Chế độ Thi / Ẩn câu hỏi & gợi ý (chỉ bấm nghe giám khảo đọc câu hỏi)
  const [blindQuestions, setBlindQuestions] = useState(false);
  const [revealedQuestions, setRevealedQuestions] = useState<Set<string>>(() => new Set());

  // Prep timer + Recording state
  const [phase, setPhase] = useState<"idle" | "prep" | "recording" | "recorded">("idle");
  const [countdown, setCountdown] = useState(0);
  const [recordDuration, setRecordDuration] = useState(0);
  const [waveBars, setWaveBars] = useState<number[]>(() => Array(28).fill(12));

  // Captured audio + transcript (CHỈ HIỆN SAU KHI DỪNG GHI ÂM!)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);
  const [capturedTranscript, setCapturedTranscript] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  // History compare selection
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);

  // MediaRecorder & WebAudio refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const analyserCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const speechRecRef = useRef<SpeechRecInstance | null>(null);
  const finalTranscriptRef = useRef("");

  const loadSpeaking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSpeakingExercises();
      setExamTrack(res.exam);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSpeaking();
  }, [loadSpeaking]);

  // Chọn đề theo bước học: Shadowing → đề có bài nói đã chấm gần nhất; còn lại → đề CHƯA nói
  useEffect(() => {
    if (items.length === 0) return;
    const key = focus ?? "default";
    if (choiceKeyRef.current === key) return;
    choiceKeyRef.current = key;

    if (focus === "speaking_shadowing") {
      const graded = items
        .map((it) => ({ it, g: it.history.find((h) => h.status === "graded" && h.grading) }))
        .filter((x) => x.g)
        .sort((a, b) => (b.g?.gradedAt ?? "").localeCompare(a.g?.gradedAt ?? ""));
      if (graded[0]) {
        setSelectedId(graded[0].it.id);
        setOpenedFresh(true);
        setSelectionNote(
          "Shadowing: nghe bài mẫu B2 từ lần chấm gần nhất ở tốc độ 0.85x, nói đè theo, rồi lên 1.0x."
        );
        setRightTab("shadowing");
        return;
      }
      setSelectionNote(
        "Chưa có bài nói nào được chấm để lấy bài mẫu Shadowing — hôm nay hãy thu âm một bài và nhờ Antigravity chấm."
      );
    } else {
      setSelectionNote(null);
    }

    const pickable = items.map((it) => ({
      ...it,
      attemptCount: it.history.length,
      lastAttemptAt: it.history[0]?.createdAt ?? null,
    }));
    const pick = pickNextExercise(pickable, currentDay);
    setOpenedFresh(pick.isFresh);
    if (pick.item) setSelectedId(pick.item.id);
    setRightTab("studio");
  }, [items, focus, currentDay]);

  const exercise = useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  useEffect(() => {
    setRevealedQuestions(new Set());
    if (exercise?.content.questions?.length) {
      void preloadNeuralSpeech(exercise.content.questions, {
        accent: "UK",
        gender: "female",
      });
    }
  }, [exercise]);

  // Dọn dẹp toàn bộ mic / audio khi đổi bài hoặc unmount
  const cleanupRecordingHardware = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        /* ignore */
      }
      speechRecRef.current = null;
    }
    if (analyserCtxRef.current) {
      analyserCtxRef.current.close().catch(() => {});
      analyserCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setWaveBars(Array(28).fill(12));
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecordingHardware();
      stopActiveSpeech();
      if (noiseCtxRef.current) {
        noiseCtxRef.current.close().catch(() => {});
        noiseCtxRef.current = null;
      }
    };
  }, [cleanupRecordingHardware]);

  // Reset khi chuyển bài Speaking
  const selectExercise = (id: string) => {
    cleanupRecordingHardware();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setSelectedId(id);
    setOpenedFresh((items.find((i) => i.id === id)?.history.length ?? 0) === 0);
    setSelectionNote(null);
    setPhase("idle");
    setCountdown(0);
    setRecordDuration(0);
    setRecordedBlob(null);
    if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
    setRecordedPreviewUrl(null);
    setCapturedTranscript("");
    setMicError(null);
    setSubmitBanner(null);
    setSelectedHistoryId(null);
    setRightTab("studio");
  };

  // Bật/tắt âm nền phòng thi VLU nhẹ (Brown/Pink-filtered murmur)
  const toggleRoomNoise = () => {
    if (roomNoiseOn) {
      noiseCtxRef.current?.close().catch(() => {});
      noiseCtxRef.current = null;
      setRoomNoiseOn(false);
      return;
    }
    try {
      const ctx = new AudioContext();
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 520;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.09;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      noiseCtxRef.current = ctx;
      setRoomNoiseOn(true);
    } catch {
      setRoomNoiseOn(false);
    }
  };

  // Đồng bộ ngữ cảnh sang Góc Gia Sư Antigravity
  useEffect(() => {
    if (!exercise) return;
    onContextChange(
      `Speaking Tối · ${exercise.title}`,
      exercise.latestSubmission?.status === "pending_grading"
        ? `Chấm file ghi âm Speaking (${exercise.title}) tôi vừa nộp trên Fluentis, nhận xét phát âm từng từ và viết bản nâng cấp B2 để tôi Shadowing.`
        : `Tôi đang luyện ${exercise.part} ("${exercise.title}"). Gợi ý giúp tôi 3 câu mẫu mở ý tự nhiên mức B2.`
    );
  }, [exercise, onContextChange]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    cleanupRecordingHardware();
    setPhase("recorded");
  }, [cleanupRecordingHardware]);

  const startRecording = useCallback(async () => {
    if (!exercise) return;
    setMicError(null);
    setSubmitBanner(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      finalTranscriptRef.current = "";
      setCapturedTranscript("");

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setRecordedBlob(blob);
        setRecordedPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        // Chỉ hiển thị nội dung đã thu SAU KHI dừng ghi âm
        setCapturedTranscript(finalTranscriptRef.current.trim());
      };

      // Sóng âm live từ micro (chỉ hiện sóng âm + đồng hồ để không phân tâm)
      const audioCtx = new AudioContext();
      const src = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      analyserCtxRef.current = audioCtx;
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const tickWave = () => {
        analyser.getByteFrequencyData(dataArr);
        const bars = Array.from({ length: 28 }, (_, i) => {
          const v = dataArr[i % dataArr.length] ?? 0;
          return Math.max(10, Math.min(100, Math.round((v / 255) * 100)));
        });
        setWaveBars(bars);
        rafRef.current = requestAnimationFrame(tickWave);
      };
      rafRef.current = requestAnimationFrame(tickWave);

      // Chạy ngầm SpeechRecognition để thu transcript, KHÔNG render ra màn hình lúc đang nói
      const SpeechRecCtor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecInstance; webkitSpeechRecognition?: new () => SpeechRecInstance })
          .SpeechRecognition ??
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecInstance })
          .webkitSpeechRecognition;

      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = "en-US";
          let latestCombined = "";
          rec.onresult = (ev) => {
            let built = "";
            for (let i = 0; i < ev.results.length; i++) {
              built += `${ev.results[i][0]?.transcript ?? ""} `;
            }
            latestCombined = built.trim();
            finalTranscriptRef.current = latestCombined;
          };
          rec.onerror = () => {};
          rec.start();
          speechRecRef.current = rec;
        } catch {
          /* ignore */
        }
      }

      recorder.start(250);
      setPhase("recording");
      setRecordDuration(0);
      setCountdown(exercise.content.speakSeconds ?? 90);
    } catch {
      setMicError("Chưa cấp quyền Micro cho trình duyệt. Hãy bật Micro trên thanh địa chỉ rồi thử lại.");
      setPhase("idle");
    }
  }, [exercise]);

  // Như máy thi: nghe tiếng bíp rồi nói ngay (Part 1–3 không có thời gian chuẩn bị)
  const beepThenRecord = useCallback(async () => {
    await playBeep();
    await startRecording();
  }, [startRecording]);

  // Đồng hồ đếm ngược Chuẩn bị (Part 4: 60s) -> bíp -> tự động bật ghi âm như máy thi
  useEffect(() => {
    if (phase !== "prep" && phase !== "recording") return;
    const timer = window.setInterval(() => {
      if (phase === "prep") {
        setCountdown((prev) => {
          if (prev <= 1) {
            void beepThenRecord();
            return 0;
          }
          return prev - 1;
        });
      } else if (phase === "recording") {
        setRecordDuration((d) => d + 1);
        setCountdown((prev) => {
          if (prev <= 1) {
            stopRecording();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, beepThenRecord, stopRecording]);

  const handleSubmitAudio = async () => {
    if (!exercise || !recordedBlob || submitting) return;
    setSubmitting(true);
    try {
      const audioBase64 = await blobToDataUrl(recordedBlob);
      const res = await api.submitSpeaking({
        exerciseId: exercise.id,
        transcript: capturedTranscript,
        audioBase64,
        mimeType: recordedBlob.type || "audio/webm",
        durationSec: Math.max(2, recordDuration),
      });
      setSubmitBanner(
        `Đã lưu & gửi file (${res.submissionId}). Nhắn chat Antigravity: "Chấm bài vừa nộp"!`
      );
      await loadSpeaking();
      onProgressUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !exercise) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải Speaking Studio...
      </div>
    );
  }

  const prepSec = exercise.content.prepSeconds ?? 30;
  const historyList: SpeakingSubmissionItem[] = exercise.history ?? [];
  const activeHistoryItem =
    historyList.find((h) => h.id === selectedHistoryId) ?? exercise.latestSubmission;
  const latestGraded = historyList.find((h) => h.status === "graded" && h.grading) ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      {/* Thanh trên: Chọn Part + Phòng thi ồn + Gợi ý */}
      <div className="card-elevated flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {items.map((it) => {
            const active = it.id === exercise.id;
            const latestScore = it.history.find((h) => h.scoreVstep != null)?.scoreVstep;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => selectExercise(it.id)}
                className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {it.part.split("·")[0].trim()} · {it.level}
                {latestScore != null && (
                  <span className="font-mono-num ml-1.5 rounded bg-[var(--bg-surface)] px-1 text-[10.5px] text-[var(--success)]">
                    {examTrack
                      ? formatExamScoreFull(latestScore, examTrack, "speaking")
                      : latestScore.toFixed(1)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBlindQuestions((b) => {
                const next = !b;
                if (next) setShowHints(false);
                return next;
              });
              setRevealedQuestions(new Set());
            }}
            className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition ${
              blindQuestions
                ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-2xs"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--accent)]"
            }`}
            title="Ẩn toàn bộ chữ câu hỏi & gợi ý — chỉ nghe giám khảo đọc qua loa"
          >
            {blindQuestions ? "🙈 Chế độ Thi: Đang ẨN câu hỏi" : "🙈 Chế độ Thi (Ẩn câu hỏi)"}
          </button>

          <button
            type="button"
            onClick={toggleRoomNoise}
            className={`cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
              roomNoiseOn
                ? "border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
            title="Mô phỏng tiếng ồn nhẹ của các thí sinh khác nói cùng lúc trong phòng máy"
          >
            {roomNoiseOn
              ? `Đang bật: Ồn phòng máy ${examTrack?.name.split(" ")[0] ?? ""}`
              : `Âm nền phòng máy ${examTrack?.name.split(" ")[0] ?? "thi"}`}
          </button>

          <button
            type="button"
            onClick={() => setShowHints((v) => !v)}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {showHints ? "Ẩn gợi ý ý" : "Gợi ý ý tưởng"}
          </button>
        </div>
      </div>

      {(selectionNote || !openedFresh) && (
        <div
          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11.5px] ${
            !openedFresh
              ? "bg-[var(--gold-soft)] text-[var(--gold)]"
              : "bg-[var(--accent-soft)] text-[var(--accent)]"
          }`}
        >
          {!openedFresh
            ? items.every((i) => i.history.length > 0)
              ? staleContentNoticeVi("đề nói")
              : "Đề này bạn đã nói trước đây — nói lại câu đã thuộc không luyện được phản xạ; ưu tiên đề chưa nói."
            : selectionNote}
        </div>
      )}

      {/* Khung Split-Pane Responsive */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:overflow-hidden">
        {/* Khung Trái (6/12): Đề bài */}
        <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-6">
          <div className="border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)]">
              <span>{exercise.part}</span>
              <span className="font-mono-num">
                {prepSec > 0 ? `Chuẩn bị ${prepSec}s` : "Không chuẩn bị (như đề thật)"} · Nói{" "}
                {exercise.content.speakSeconds ?? 90}s
              </span>
            </div>
            <h2 className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)]">
              {exercise.title}
            </h2>
          </div>

          <div className="thin-scroll my-3 flex-1 space-y-3 overflow-y-auto pr-1">
            {/* APTIS PART 2 / PART 3 / PART 4 (CÓ TRANH MÔ TẢ HOẶC SO SÁNH 2 TRANH) */}
            {(exercise.content.partType === "aptis_part2" ||
              exercise.content.partType === "aptis_part3" ||
              exercise.content.partType === "aptis_part4") && (
              <div className="space-y-3">
                {exercise.content.visualScenes && exercise.content.visualScenes.length > 0 && (
                  <div
                    className={`grid gap-2.5 ${
                      exercise.content.visualScenes.length >= 2 ? "grid-cols-2" : "grid-cols-1"
                    }`}
                  >
                    {exercise.content.visualScenes.map((sc) => (
                      <AptisPhotoScene
                        key={sc.id}
                        scene={sc}
                        compact={(exercise.content.visualScenes?.length ?? 0) >= 2}
                        examMode={blindQuestions}
                      />
                    ))}
                  </div>
                )}

                {exercise.content.questions && (
                  <div className="space-y-2">
                    {exercise.content.questions.map((q, idx) => {
                      const isHidden = blindQuestions && !revealedQuestions.has(q);
                      return (
                        <div
                          key={q}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5"
                        >
                          {isHidden ? (
                            <span className="text-[12.5px] font-semibold text-[var(--ink-secondary)]">
                              🙈 Câu hỏi {idx + 1} đang ẩn chữ — Bấm loa để nghe đề
                            </span>
                          ) : (
                            <span className="text-[13px] font-medium text-[var(--ink-primary)]">
                              {q}
                            </span>
                          )}
                          <div className="flex shrink-0 items-center gap-1.5">
                            {isHidden && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedQuestions((prev) => new Set(prev).add(q))
                                }
                                className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]"
                              >
                                👁 Mở chữ
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void playNeuralSpeech(q, {
                                  accent: "UK",
                                  gender: "female",
                                  toggleIfSame: true,
                                })
                              }
                              className="flex cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
                              title="Nghe giám khảo đọc câu hỏi"
                            >
                              <IconVolume />
                              <span>Nghe câu {idx + 1}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* PART 1 */}
            {exercise.content.partType === "part1" && exercise.content.questions && (
              <div className="space-y-2.5">
                {exercise.content.questions.map((q, idx) => {
                  const isHidden = blindQuestions && !revealedQuestions.has(q);
                  return (
                    <div
                      key={q}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
                    >
                      {isHidden ? (
                        <div className="text-[13px] font-semibold text-[var(--ink-secondary)]">
                          <span className="font-mono-num mr-2 text-[var(--accent)]">
                            Q{idx + 1}.
                          </span>
                          🙈 Câu hỏi đang ẩn chữ — Bấm loa bên phải để nghe giám khảo hỏi
                        </div>
                      ) : (
                        <div className="text-[13.5px] font-medium text-[var(--ink-primary)]">
                          <span className="font-mono-num mr-2 text-[var(--accent)]">
                            Q{idx + 1}.
                          </span>
                          {q}
                        </div>
                      )}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isHidden && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedQuestions((prev) => new Set(prev).add(q))
                            }
                            className="cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]"
                          >
                            👁 Mở chữ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void playNeuralSpeech(q, {
                              accent: "UK",
                              gender: "female",
                              toggleIfSame: true,
                            })
                          }
                          className="flex cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)]"
                          title="Nghe giám khảo đọc câu hỏi"
                        >
                          <IconVolume />
                          <span>Nghe Q{idx + 1}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* PART 2 */}
            {exercise.content.partType === "part2" && (
              <div className="space-y-3">
                <p className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[13.5px] leading-relaxed text-[var(--ink-primary)]">
                  {exercise.content.situationEn}
                </p>
                {exercise.content.options && (
                  <div className="grid grid-cols-3 gap-2">
                    {exercise.content.options.map((opt, idx) => (
                      <div
                        key={opt}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-center text-[12.5px] font-semibold text-[var(--ink-primary)]"
                      >
                        <div className="font-mono-num text-[10.5px] text-[var(--ink-muted)]">
                          Phương án {idx + 1}
                        </div>
                        <div className="mt-0.5">{opt}</div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5 text-[12px] text-[var(--ink-secondary)]">
                  Công thức VLU: Chọn 1 phương án → Nêu 2 lý do chọn → Phản biện nhanh 2 phương án còn lại.
                </div>
              </div>
            )}

            {/* PART 3: MIND-MAP TRỰC QUAN */}
            {exercise.content.partType === "part3" && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <div className="mx-auto w-fit rounded-xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2 text-center text-[13.5px] font-bold text-[var(--accent)]">
                    {exercise.content.mindMapCenter}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {(exercise.content.mindMapBranches ?? []).map((b) => (
                      <div
                        key={b}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-center text-[12.5px] font-semibold text-[var(--ink-primary)]"
                      >
                        {b}
                      </div>
                    ))}
                    <input
                      type="text"
                      value={yourIdea}
                      onChange={(e) => setYourIdea(e.target.value)}
                      placeholder="+ Ý riêng của bạn..."
                      className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-center text-[12px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {exercise.content.followUpQuestions && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase text-[var(--ink-muted)]">
                      Câu hỏi mở rộng (Follow-up)
                    </div>
                    {exercise.content.followUpQuestions.map((fq, idx) => (
                      <div
                        key={fq}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[12px] text-[var(--ink-secondary)]"
                      >
                        {idx + 1}. {fq}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {showHints && exercise.content.ideaHints && (
              <div className="rounded-lg border border-[var(--gold)]/40 bg-[var(--gold-soft)] p-3">
                <div className="text-[11px] font-semibold text-[var(--gold)]">
                  Từ khóa gợi mở (chỉ nhìn ý, tự ghép thành câu):
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {exercise.content.ideaHints.map((h) => (
                    <span
                      key={h}
                      className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-primary)]"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-2 text-[11.5px] text-[var(--ink-muted)]">
            {examTrack?.examFamily === "aptis"
              ? "Mẹo phòng máy Hội đồng Anh: Nói đều nhịp tới khi hết vạch 45s/120s, luôn mô tả cả Tiền cảnh + Hậu cảnh + Suy đoán cảm xúc."
              : "Mẹo phòng thi: Đeo sát mic và nói rõ âm cuối (-s / -t / -ed) để át tiếng thí sinh bên cạnh."}
          </div>
        </div>

        {/* Khung Phải (6/12): Studio Thu âm / Lịch sử / Shadowing B2 */}
        <div className="card-elevated flex min-h-0 flex-col justify-between rounded-2xl p-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRightTab("studio")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                  rightTab === "studio"
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                Thu âm
              </button>
              <button
                type="button"
                onClick={() => setRightTab("history")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                  rightTab === "history"
                    ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                Lịch sử ({historyList.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab("shadowing")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                  rightTab === "shadowing"
                    ? "bg-[var(--success)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                Shadowing B2
              </button>
            </div>

            {latestGraded?.scoreVstep != null && (
              <span className="font-mono-num rounded bg-[var(--success-soft)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--success)]">
                Điểm mới nhất: {latestGraded.scoreVstep.toFixed(1)}
              </span>
            )}
          </div>

          {/* TAB 1: STUDIO THU ÂM */}
          {rightTab === "studio" && (
            <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
              {/* Khung Sóng âm + Đồng hồ (SẠCH TUYỆT ĐỐI KHI ĐANG CHUẨN BỊ HOẶC ĐANG NÓI) */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11.5px] font-semibold uppercase tracking-wide ${
                      phase === "recording"
                        ? "text-[var(--danger)]"
                        : phase === "prep"
                          ? "text-[var(--gold)]"
                          : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {phase === "prep"
                      ? "Đang chuẩn bị ý (tự bật mic khi hết giờ)"
                      : phase === "recording"
                        ? "Đang ghi âm — hãy nói tự nhiên"
                        : phase === "recorded"
                          ? `Đã thu xong (${recordDuration}s)`
                          : "Sẵn sàng thu âm Phiên Tối"}
                  </span>

                  <span className="font-mono-num text-[22px] font-bold text-[var(--ink-primary)]">
                    {phase === "prep" || phase === "recording"
                      ? formatClock(countdown)
                      : formatClock(exercise.content.speakSeconds ?? 90)}
                  </span>
                </div>

                {/* Thanh sóng âm 28 cột */}
                <div className="my-4 flex h-16 items-center justify-between gap-1 px-2">
                  {waveBars.map((h, i) => (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`w-1.5 rounded-full transition-all duration-75 ${
                        phase === "recording"
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--border-strong)]"
                      }`}
                    />
                  ))}
                </div>

                {/* Nút điều khiển như máy thi: Part 1–3 bíp là nói; Part 4 đếm chuẩn bị rồi bíp */}
                <div className="flex items-center justify-center gap-2">
                  {phase === "idle" || phase === "recorded" ? (
                    <>
                      {prepSec > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCountdown(prepSec);
                            setPhase("prep");
                          }}
                          className="cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          Đếm chuẩn bị ({prepSec}s) → bíp
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void beepThenRecord()}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:opacity-90"
                      >
                        <IconMic />
                        <span>
                          {phase === "recorded"
                            ? "Thu lại (bíp là nói)"
                            : prepSec > 0
                              ? "Bỏ qua chuẩn bị · bíp là nói"
                              : "Nghe bíp & nói ngay"}
                        </span>
                      </button>
                    </>
                  ) : phase === "prep" ? (
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      <IconMic />
                      <span>Vào nói ngay (bỏ qua đếm)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--danger)] px-5 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      <IconStop />
                      <span>Dừng ghi âm</span>
                    </button>
                  )}
                </div>

                {micError && (
                  <p className="mt-2.5 text-center text-[12px] text-[var(--danger)]">{micError}</p>
                )}
              </div>

              {/* CHỈ HIỆN NỘI DUNG ĐÃ THU + NGHE LẠI SAU KHI DỪNG GHI ÂM */}
              <div className="my-2.5 flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-hidden">
                {phase === "recording" || phase === "prep" ? (
                  <div className="my-auto text-center text-[12px] text-[var(--ink-muted)]">
                    Đang giữ màn hình sạch để bạn tập trung nói. Bản ghi âm & nội dung thu được sẽ hiện ngay sau khi dừng.
                  </div>
                ) : recordedPreviewUrl ? (
                  <>
                    <audio controls src={recordedPreviewUrl} className="h-9 w-full shrink-0" />
                    <div className="flex min-h-0 flex-1 flex-col">
                      <div className="mb-1 text-[11px] text-[var(--ink-muted)]">
                        <span>
                          Nội dung máy nghe được — <strong>đừng dùng để tự đánh giá phát âm</strong>:
                          nhận dạng giọng nói hay tự "đoán đúng" từ bạn phát âm sai. Antigravity sẽ nghe
                          file ghi âm để chấm phát âm.
                        </span>
                      </div>
                      <textarea
                        value={capturedTranscript}
                        onChange={(e) => setCapturedTranscript(e.target.value)}
                        placeholder="Nếu trình duyệt không hỗ trợ nhận diện giọng nói tự động, bạn có thể bỏ trống — Antigravity vẫn nghe trực tiếp file âm thanh của bạn!"
                        className="thin-scroll flex-1 resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-[12.5px] leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                  </>
                ) : (
                  <div className="my-auto rounded-lg border border-dashed border-[var(--border-hairline)] p-4 text-center text-[12px] text-[var(--ink-muted)]">
                    {prepSec > 0 ? (
                      <>
                        Bấm <strong>Đếm chuẩn bị</strong> (ghi 2–3 từ khóa mỗi câu hỏi), hết giờ máy bíp và tự
                        ghi âm.
                      </>
                    ) : (
                      <>
                        Như phòng thi: bấm <strong>Nghe bíp & nói ngay</strong> — không có thời gian chuẩn bị.
                      </>
                    )}{" "}
                    Sau khi dừng, bạn nghe lại được giọng mình và gửi file cho Antigravity chấm phát âm.
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <span className="truncate text-[11.5px] text-[var(--ink-muted)]">
                  {submitBanner ?? "File .webm lưu lại trong Lịch sử để bạn so sánh tiến bộ."}
                </span>
                <button
                  type="button"
                  disabled={!recordedBlob || submitting || phase === "recording"}
                  onClick={handleSubmitAudio}
                  className="shrink-0 cursor-pointer rounded-lg bg-[var(--success)] px-4 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {submitting ? "Đang lưu..." : "Gửi Antigravity nghe chấm"}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: LỊCH SỬ GHI ÂM ĐỂ SO SÁNH TIẾN BỘ */}
          {rightTab === "history" && (
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 pt-3">
              {historyList.length === 0 ? (
                <div className="my-auto text-center text-[12.5px] text-[var(--ink-muted)]">
                  Chưa có bản thu âm nào cho đề này. Hãy thu lượt đầu tiên để lưu mốc so sánh!
                </div>
              ) : (
                <>
                  <div className="thin-scroll max-h-[145px] space-y-1.5 overflow-y-auto pr-1">
                    {historyList.map((h, idx) => {
                      const isSel = h.id === activeHistoryItem?.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => setSelectedHistoryId(h.id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-[12px] transition ${
                            isSel
                              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              Lần #{historyList.length - idx} · {h.durationSec}s
                            </span>
                            <span className="ml-2 text-[11px] text-[var(--ink-muted)]">
                              {new Date(h.createdAt).toLocaleString("vi-VN")}
                            </span>
                          </div>
                          <span
                            className={`font-mono-num rounded px-1.5 py-0.5 text-[11px] font-bold ${
                              h.scoreVstep != null
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : "bg-[var(--gold-soft)] text-[var(--gold)]"
                            }`}
                          >
                            {h.scoreVstep != null
                              ? examTrack
                                ? formatExamScoreFull(h.scoreVstep, examTrack, "speaking")
                                : h.scoreVstep.toFixed(1)
                              : "Chờ chấm"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeHistoryItem && (
                    <div className="thin-scroll flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 pr-2">
                      {activeHistoryItem.audioUrl && (
                        <audio controls src={activeHistoryItem.audioUrl} className="h-9 w-full" />
                      )}

                      {activeHistoryItem.userAnswer?.transcript && (
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[12px] text-[var(--ink-secondary)]">
                          <div className="mb-0.5 text-[10.5px] font-semibold uppercase text-[var(--ink-muted)]">
                            Nội dung đã thu
                          </div>
                          {activeHistoryItem.userAnswer.transcript}
                        </div>
                      )}

                      {activeHistoryItem.grading ? (
                        <div className="space-y-2">
                          <DualLangText
                            en={activeHistoryItem.grading.summaryEn}
                            vi={activeHistoryItem.grading.summaryVi}
                            defaultLang={explainDefaultLang}
                            compact
                          />
                          {activeHistoryItem.grading.inlineDiffs?.map((d, i) => (
                            <div
                              key={i}
                              className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[12px]"
                            >
                              <div className="line-through text-[var(--danger)]">{d.wrong}</div>
                              <div className="font-semibold text-[var(--success)]">+ {d.right}</div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[12px] text-[var(--ink-muted)]">
                          Lượt thu này đang chờ Antigravity nghe chấm. Sang chat gõ "Chấm bài vừa nộp".
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: SHADOWING BẢN B2 CỦA CHÍNH BẠN */}
          {rightTab === "shadowing" && (
            <div className="flex min-h-0 flex-1 flex-col justify-between pt-3">
              {!latestGraded?.grading?.modelAnswerB2 ? (
                <div className="my-auto space-y-2 rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center">
                  <div className="text-[13px] font-semibold text-[var(--ink-primary)]">
                    Chưa có bài mẫu B2 để Shadowing
                  </div>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Hãy thu âm 1 lượt rồi nhờ Antigravity chấm — hệ thống sẽ viết lại một phiên bản B2 giữ nguyên ý của bạn để bạn nghe và nhại theo tại đây.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[var(--ink-primary)]">
                      Bản B2 viết lại theo ý của bạn (Shadowing)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {([0.85, 1.0] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setShadowRate(r)}
                          className={`font-mono-num cursor-pointer rounded px-2 py-0.5 text-[11px] font-semibold ${
                            shadowRate === r
                              ? "bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                              : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          {r}x
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          void playNeuralSpeech(latestGraded.grading!.modelAnswerB2!, {
                            accent: "US",
                            gender: "male",
                            playbackRate: shadowRate,
                          })
                        }
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-white"
                      >
                        <IconPlay />
                        <span>Nghe mẫu B2</span>
                      </button>
                    </div>
                  </div>

                  <div className="thin-scroll my-3 flex-1 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-[14px] leading-[1.85] text-[var(--ink-primary)]">
                    {latestGraded.grading.modelAnswerB2}
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[12px]">
                    <span className="text-[var(--ink-muted)]">
                      Nghe nhại 2 lần ở 0.85x → 1.0x rồi thu lại lần 2!
                    </span>
                    <button
                      type="button"
                      onClick={() => setRightTab("studio")}
                      className="cursor-pointer rounded-lg bg-[var(--success)] px-3 py-1 text-[12px] font-semibold text-white"
                    >
                      Thu âm lại lần 2 →
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
