import { useCallback, useEffect, useRef, useState } from "react";
import { api, type SpeakingExerciseRecord } from "../../lib/api";
import { playNeuralSpeech, stopActiveSpeech } from "../../lib/audio";
import { AptisPhotoScene } from "../practice/AptisPhotoScene";
import { Badge, Button, Dropdown } from "../ui/Primitives";

interface AptisSpeakingExamRunnerProps {
  exercises: SpeakingExerciseRecord[];
  onSubmitted: () => void;
  onExit: () => void;
}

// Phát tiếng BÍP 880Hz đặc trưng của phòng máy Hội đồng Anh trước khi thu âm
async function playExamBeep(): Promise<void> {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.44);
    await new Promise((r) => setTimeout(r, 480));
    await ctx.close();
  } catch {
    await new Promise((r) => setTimeout(r, 300));
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function AptisSpeakingExamRunner({
  exercises,
  onSubmitted,
  onExit,
}: AptisSpeakingExamRunnerProps) {
  const [selectedExId, setSelectedExId] = useState(exercises[0]?.id ?? "");
  const exercise = exercises.find((e) => e.id === selectedExId) ?? exercises[0];

  const questions = exercise?.content.questions ?? [
    "Please describe your answer clearly.",
  ];
  const isPart4 = exercise?.content.partType === "aptis_part4";
  const perQuestionSec = isPart4
    ? 120
    : Math.max(30, Math.round((exercise?.content.speakSeconds ?? 90) / Math.max(1, questions.length)));

  const [stage, setStage] = useState<
    "ready" | "reading_prompt" | "prep_part4" | "recording" | "finished"
  >("ready");
  // Mặc định ở Phòng thi Speaking: Ẩn chữ câu hỏi (chỉ nghe máy đọc qua tai nghe + tiếng Bíp)
  const [hideQuestionText, setHideQuestionText] = useState(true);
  const [qIdx, setQIdx] = useState(0);
  const [timerLeft, setTimerLeft] = useState(0);
  const [totalRecordedSec, setTotalRecordedSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelledRef = useRef(false);

  const cleanup = useCallback(() => {
    cancelledRef.current = true;
    stopActiveSpeech();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  // Chạy liên hoàn tự động chuẩn máy thi Hội đồng Anh: Đọc đề -> BÍP -> Thu âm -> Tự chuyển câu tiếp theo!
  const startContinuousExam = async () => {
    if (!exercise) return;
    setMicError(null);
    setSubmittedMsg(null);
    cancelledRef.current = false;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
    } catch {
      setMicError("Vui lòng cấp quyền Micro trên trình duyệt để vào phòng thi Speaking giả lập.");
      return;
    }

    chunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      setAudioBlob(blob);
      setAudioPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    };

    recorderRef.current = recorder;
    recorder.start(250);
    // Tạm pause trong lúc máy đọc câu hỏi, chỉ resume đúng sau tiếng BÍP!
    recorder.pause();

    let recordedTotal = 0;

    if (isPart4) {
      // Part 4: Đọc đề -> 60s chuẩn bị -> Tiếng BÍP -> 120s nói liên tục cả 3 câu
      setQIdx(0);
      setStage("reading_prompt");
      await playNeuralSpeech(
        "Part four. You now have one minute to prepare your notes for all three questions on screen.",
        { accent: "UK", gender: "female" }
      );
      if (cancelledRef.current) return;

      setStage("prep_part4");
      for (let s = 60; s > 0; s--) {
        if (cancelledRef.current) return;
        setTimerLeft(s);
        await new Promise((r) => setTimeout(r, 1000));
      }

      await playExamBeep();
      if (cancelledRef.current) return;
      if (recorder.state === "paused") recorder.resume();
      setStage("recording");
      for (let s = 120; s > 0; s--) {
        if (cancelledRef.current) return;
        setTimerLeft(s);
        recordedTotal += 1;
        await new Promise((r) => setTimeout(r, 1000));
      }
    } else {
      // Part 1 / Part 2 / Part 3: Chạy tự động từng câu Q1 -> Q2 -> Q3 không dừng tay
      for (let i = 0; i < questions.length; i++) {
        if (cancelledRef.current) return;
        setQIdx(i);
        setStage("reading_prompt");
        if (recorder.state === "recording") recorder.pause();

        const cleanQ = questions[i].replace(/\(\d+[^)]*\)/g, "").trim();
        await playNeuralSpeech(cleanQ, { accent: "UK", gender: "female" });
        if (cancelledRef.current) return;

        await playExamBeep();
        if (cancelledRef.current) return;

        if (recorder.state === "paused") recorder.resume();
        setStage("recording");
        for (let s = perQuestionSec; s > 0; s--) {
          if (cancelledRef.current) return;
          setTimerLeft(s);
          recordedTotal += 1;
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setTotalRecordedSec(recordedTotal);
    setStage("finished");
  };

  const handleEarlyFinish = () => {
    cancelledRef.current = true;
    stopActiveSpeech();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStage("finished");
  };

  const handleSubmitExamAudio = async () => {
    if (!exercise || !audioBlob || submitting) return;
    setSubmitting(true);
    try {
      const audioBase64 = await blobToDataUrl(audioBlob);
      const res = await api.submitSpeaking({
        exerciseId: exercise.id,
        transcript: `[Bài thi Phòng máy Auto-Beep · ${exercise.part}]`,
        audioBase64,
        mimeType: audioBlob.type || "audio/webm",
        durationSec: Math.max(10, totalRecordedSec),
      });
      setSubmittedMsg(
        `Đã nộp bản thu phòng thi (${res.submissionId}). Mở Gia sư AI hoặc sang chat nhắn: "Chấm bài nói vừa nộp"!`
      );
      onSubmitted();
    } finally {
      setSubmitting(false);
    }
  };

  if (!exercise) return null;

  return (
    <div className="flex h-full min-h-0 flex-col justify-between overflow-hidden bg-[var(--bg-canvas)]">
      {/* Thanh Header chuẩn phần mềm thi máy tính */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone="dark">APTIS SPEAKING · OFFICIAL SIMULATOR</Badge>
          {stage === "ready" ? (
            <Dropdown
              value={exercise.id}
              placeholder="Chọn phần thi Speaking..."
              className="w-64 sm:w-80"
              options={exercises.map((ex) => ({
                value: ex.id,
                label: `${ex.part} — ${ex.title}`,
              }))}
              onChange={setSelectedExId}
            />
          ) : (
            <span className="text-[13px] font-bold text-[var(--ink-primary)]">
              {exercise.part}
            </span>
          )}
        </div>

        <Button
          variant="secondary"
          size="xs"
          onClick={() => {
            cleanup();
            onExit();
          }}
        >
          ← Rời phòng thi
        </Button>
      </div>

      {/* Thân phòng thi sạch tuyệt đối, niêm phong đề trước khi bấm Bắt đầu */}
      <div className="thin-scroll mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-4 overflow-y-auto p-3.5 pb-20 sm:p-5 md:pb-6">
        {/* Ảnh đề thi: CHỈ MỞ KHI ĐÃ BẤM BẮT ĐẦU THI (stage !== "ready") */}
        {stage !== "ready" &&
          exercise.content.visualScenes &&
          exercise.content.visualScenes.length > 0 && (
            <div
              className={`grid gap-3 ${
                exercise.content.visualScenes.length >= 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "mx-auto w-full max-w-xl grid-cols-1"
              }`}
            >
              {exercise.content.visualScenes.map((sc) => (
                <AptisPhotoScene
                  key={sc.id}
                  scene={sc}
                  compact={(exercise.content.visualScenes?.length ?? 0) >= 2}
                  examMode
                />
              ))}
            </div>
          )}

        {/* Khung câu hỏi: Niêm phong lúc Ready & Hỗ trợ Ẩn hoàn toàn chữ câu hỏi khi đang thi */}
        <div className="card-elevated my-auto rounded-2xl p-4 sm:p-6">
          {stage === "ready" ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-5 text-center">
              <div className="text-[13px] font-bold text-[var(--ink-primary)]">
                🔒 Câu hỏi & Hình ảnh đề thi đang được niêm phong
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                Đề thi sẽ không hiển thị trước để chống đọc nháp trước giờ. Hãy chọn chế độ ẩn/hiện chữ bên dưới rồi bấm Bắt đầu.
              </p>

              <div className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideQuestionText(true)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-[12px] font-bold transition ${
                    hideQuestionText
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-2xs"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  🙈 Chế độ Thi Khắt Khe: Ẩn chữ câu hỏi (Chỉ nghe đọc)
                </button>
                <button
                  type="button"
                  onClick={() => setHideQuestionText(false)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-[12px] font-bold transition ${
                    !hideQuestionText
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-2xs"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  👁 Hiện chữ câu hỏi khi máy đọc
                </button>
              </div>
            </div>
          ) : stage !== "finished" && hideQuestionText ? (
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/45 p-5 text-center">
              <div className="font-mono-num text-[11.5px] font-bold text-[var(--accent)] uppercase">
                {isPart4
                  ? "Part 4 · Long Turn (2 Minutes)"
                  : `Question ${qIdx + 1} of ${questions.length} (${perQuestionSec} seconds)`}
              </div>
              <div className="mt-2 text-[15.5px] font-bold text-[var(--ink-primary)]">
                🙈 Chữ câu hỏi đang ẩn — Lắng nghe giọng giám khảo qua tai nghe!
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                Toàn bộ nguyên văn câu hỏi sẽ tự động mở ra sau khi bạn hoàn thành lượt thu âm để đối chiếu.
              </p>
            </div>
          ) : isPart4 ? (
            <div className="space-y-2">
              <div className="text-[11.5px] font-bold text-[var(--ink-muted)] uppercase">
                Answer all three questions below in a single 2-minute response:
              </div>
              {questions.map((q) => (
                <div key={q} className="text-[15px] font-semibold text-[var(--ink-primary)]">
                  {q}
                </div>
              ))}
            </div>
          ) : (
            <div>
              <div className="font-mono-num text-[11.5px] font-bold text-[var(--accent)] uppercase">
                {stage === "finished"
                  ? `Nguyên văn toàn bộ ${questions.length} câu hỏi vừa thi:`
                  : `Question ${qIdx + 1} of ${questions.length} (${perQuestionSec} seconds)`}
              </div>
              {stage === "finished" ? (
                <div className="mt-2 space-y-1.5">
                  {questions.map((q) => (
                    <div
                      key={q}
                      className="rounded-lg bg-[var(--bg-subtle)]/70 px-3 py-1.5 text-[14px] font-semibold text-[var(--ink-primary)]"
                    >
                      {q}
                    </div>
                  ))}
                </div>
              ) : (
                <h2 className="mt-1.5 text-[17px] font-bold text-[var(--ink-primary)] sm:text-[18px]">
                  {questions[qIdx]}
                </h2>
              )}
            </div>
          )}

          {/* Thanh trạng thái Thu âm / Tiếng BÍP chuẩn phòng máy */}
          <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-4 text-center">
            {stage === "ready" && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                  Khi bấm bắt đầu, máy sẽ <strong>tự động đọc câu hỏi → phát tiếng BÍP → tự thu âm {perQuestionSec}s</strong> và chuyển liên hoàn hết cả {isPart4 ? "lượt nói dài 2 phút" : `${questions.length} câu`} giống hệt phòng thi thật.
                </p>
                {micError && (
                  <p className="text-[12.5px] font-semibold text-[var(--danger)]">{micError}</p>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => void startContinuousExam()}
                >
                  ▶ Bắt đầu thi Speaking tự động (Có tiếng Bíp)
                </Button>
              </div>
            )}

            {stage === "reading_prompt" && (
              <div className="py-2 text-[14px] font-semibold text-[var(--accent)]">
                🔊 Giám khảo đang đọc câu hỏi... Hãy chuẩn bị nói ngay sau tiếng BÍP!
              </div>
            )}

            {stage === "prep_part4" && (
              <div className="space-y-1">
                <div className="text-[12px] font-bold text-[var(--gold)] uppercase">
                  Thời gian ghi chú nháp trên giấy (1 phút)
                </div>
                <div className="font-mono-num text-[28px] font-bold text-[var(--ink-primary)]">
                  00:{String(timerLeft).padStart(2, "0")}
                </div>
              </div>
            )}

            {stage === "recording" && (
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-2 text-[12.5px] font-bold text-[var(--danger)] uppercase">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--danger)]" />
                  <span>Đang thu âm · Hãy nói liên tục tới khi hết vạch</span>
                </div>
                <div className="font-mono-num text-[32px] font-bold text-[var(--ink-primary)]">
                  {Math.floor(timerLeft / 60)}:{String(timerLeft % 60).padStart(2, "0")}
                </div>
                <div className="mx-auto h-2.5 max-w-md overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full bg-[var(--danger)] transition-all duration-1000"
                    style={{
                      width: `${Math.round((timerLeft / perQuestionSec) * 100)}%`,
                    }}
                  />
                </div>
                <div className="pt-1">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={handleEarlyFinish}
                  >
                    Kết thúc sớm phần thi này
                  </Button>
                </div>
              </div>
            )}

            {stage === "finished" && (
              <div className="space-y-3">
                <div className="text-[14px] font-bold text-[var(--success)]">
                  ✓ Đã hoàn tất thu âm liên hoàn phần thi!
                </div>
                {audioPreviewUrl && (
                  <audio controls src={audioPreviewUrl} className="mx-auto h-9 w-full max-w-md" />
                )}
                {submittedMsg ? (
                  <p className="text-[12.5px] font-semibold text-[var(--accent)]">{submittedMsg}</p>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => setStage("ready")}
                    >
                      Thi lại lượt khác
                    </Button>
                    <Button
                      variant="success"
                      size="md"
                      disabled={submitting || !audioBlob}
                      onClick={() => void handleSubmitExamAudio()}
                    >
                      {submitting ? "Đang nộp..." : "Nộp bài thi cho Antigravity chấm (0–50)"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
