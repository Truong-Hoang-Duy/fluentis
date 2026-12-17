import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { DualLangText } from "../common/DualLangText";

interface DiagnosticViewProps {
  explainDefaultLang: "en" | "vi";
  gateNotice?: string | null;
  onSubmitted: () => void;
  onEnterRoadmap?: () => void;
}

interface ReadingStep {
  key: "reading";
  titleVi: string;
  passage: string;
  questions: Array<{
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    evidence: string;
    explainEn: string;
    explainVi: string;
  }>;
}

interface GrammarQuestionItem {
  id: string;
  code: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explainEn?: string;
  explainVi?: string;
}

interface GrammarStep {
  key: "grammar";
  titleVi: string;
  items?: GrammarQuestionItem[];
  questions?: GrammarQuestionItem[];
}

interface WritingStep {
  key: "writing";
  titleVi: string;
  promptEn: string;
  promptVi: string;
  minWords: number;
}

interface SpeakingStep {
  key: "speaking";
  titleVi: string;
  promptEn: string;
  promptVi: string;
}

type DiagStep = ReadingStep | GrammarStep | WritingStep | SpeakingStep;

export function DiagnosticView({
  explainDefaultLang,
  gateNotice,
  onSubmitted,
  onEnterRoadmap,
}: DiagnosticViewProps) {
  const [examName, setExamName] = useState("Aptis ESOL");
  const [exerciseId, setExerciseId] = useState<string | undefined>(undefined);
  const [steps, setSteps] = useState<DiagStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>({});
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, number>>({});
  const [writingText, setWritingText] = useState("");
  const [speakingText, setSpeakingText] = useState("");
  const [showReadingCheck, setShowReadingCheck] = useState(false);
  const [showGrammarCheck, setShowGrammarCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [remainingSec, setRemainingSec] = useState(15 * 60);

  useEffect(() => {
    if (submittedId) return;
    const timer = window.setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submittedId]);

  useEffect(() => {
    api.getDiagnostic().then((res) => {
      if (res.exam?.name) setExamName(res.exam.name);
      if (res.exercise?.id) setExerciseId(res.exercise.id);
      const rawSteps = (res.exercise?.content?.steps ?? []) as DiagStep[];
      setSteps(rawSteps);
      if (res.latestSubmission) {
        setSubmittedId(res.latestSubmission.id);
      }
    });
  }, []);

  if (steps.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[13px] text-[var(--ink-muted)]">
        Đang tải bài kiểm tra đầu vào...
      </div>
    );
  }

  const current = steps[stepIndex];
  const wordCount = writingText.trim() ? writingText.trim().split(/\s+/).length : 0;

  const handleSubmitAll = async () => {
    setSubmitting(true);
    try {
      const res = await api.submitDiagnostic({
        exerciseId,
        readingAnswers,
        grammarAnswers,
        writingText,
        speakingText,
        durationSec: Math.round((Date.now() - startedAt) / 1000),
      });
      setSubmittedId(res.submissionId);
      onSubmitted();
    } finally {
      setSubmitting(false);
    }
  };

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 overflow-hidden p-3.5">
      {gateNotice && !submittedId && (
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-2 text-[12px] font-medium text-[var(--ink-primary)]">
          <span>
            <strong className="text-[var(--accent)]">Bước bắt buộc trước Ngày 1:</strong>{" "}
            {gateNotice}
          </span>
          <span className="font-mono-num shrink-0 rounded-md bg-[var(--accent)] px-2 py-0.5 text-[11.5px] font-bold text-white">
            ⏱ {mm}:{ss}
          </span>
        </div>
      )}

      {submittedId && (
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-emerald-500/45 bg-[var(--success-soft)] px-3.5 py-2 text-[12px] text-[var(--success)]">
          <span>
            <strong>Đã mở khóa toàn bộ lộ trình {examName}!</strong> Mã bài nộp:{" "}
            <span className="font-mono-num font-bold">{submittedId}</span> — hãy nhắn vào chat Antigravity:{" "}
            <strong>"Chấm bài đầu vào tôi vừa nộp"</strong> để chốt điểm nền cho ngày mai.
          </span>
          {onEnterRoadmap && (
            <button
              type="button"
              onClick={onEnterRoadmap}
              className="shrink-0 cursor-pointer rounded-lg bg-[var(--success)] px-3 py-1 text-[11.5px] font-semibold text-white"
            >
              Xem Lộ trình Ngày 1 →
            </button>
          )}
        </div>
      )}

      {/* Thanh bước cố định */}
      <div className="flex shrink-0 items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div>
          <h1 className="text-[14px] font-bold text-[var(--ink-primary)]">
            {current.titleVi}
          </h1>
          <p className="text-[11.5px] text-[var(--ink-muted)]">
            Chẩn đoán điểm nền {examName} (15 phút) — cứ làm tự nhiên không tra từ điển để đo đúng năng lực thật.
          </p>
        </div>

        {!gateNotice && !submittedId && (
          <span className="font-mono-num shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-bold text-[var(--ink-primary)]">
            ⏱ {mm}:{ss}
          </span>
        )}
        <div className="flex items-center gap-1.5">
          {steps.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`font-mono-num cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                idx === stepIndex
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {idx + 1}/4
            </button>
          ))}
        </div>
      </div>

      {/* Khung làm bài chính — không cuộn trang */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {current.key === "reading" && (
          <div className="grid h-full grid-cols-12 gap-3">
            <div className="col-span-5 flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Đoạn văn ngắn · Chủ đề VLU
                </div>
                <p className="mt-3 text-[14px] leading-7 text-[var(--ink-primary)]">
                  {current.passage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReadingCheck((v) => !v)}
                className="w-fit cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {showReadingCheck ? "Ẩn đáp án nhanh" : "Kiểm tra nhanh 2 câu"}
              </button>
            </div>

            <div className="col-span-7 grid grid-rows-2 gap-3">
              {current.questions.map((q, qIdx) => {
                const chosen = readingAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
                  >
                    <div className="text-[13px] font-semibold text-[var(--ink-primary)]">
                      Câu {qIdx + 1}: {q.prompt}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const isSelected = chosen === oIdx;
                        const isCorrect = oIdx === q.correctIndex;
                        let style =
                          "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]";
                        if (showReadingCheck && isCorrect) {
                          style = "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-semibold";
                        } else if (showReadingCheck && isSelected && !isCorrect) {
                          style = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                        } else if (isSelected) {
                          style = "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold";
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setReadingAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                            }
                            className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[12px] transition ${style}`}
                          >
                            <span className="font-mono-num mr-1.5 opacity-65">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {showReadingCheck && (
                      <div className="mt-2 border-t border-[var(--border-hairline)] pt-1.5">
                        <DualLangText
                          en={q.explainEn}
                          vi={q.explainVi}
                          defaultLang={explainDefaultLang}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {current.key === "grammar" && (
          <div className="flex h-full min-h-0 flex-col justify-between gap-3 overflow-y-auto">
            <div className="grid flex-1 grid-cols-2 gap-3 lg:grid-cols-4">
              {(current.items ?? current.questions ?? []).map((item, idx) => {
                const chosen = grammarAnswers[item.id];
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                          Câu {idx + 1}
                        </span>
                        <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                          Mã {item.code}
                        </span>
                      </div>
                      <p className="mt-2 text-[12.5px] font-medium text-[var(--ink-secondary)]">
                        {item.prompt}
                      </p>
                      <div className="mt-3 space-y-2">
                        {item.options.map((opt, oIdx) => {
                          const isSelected = chosen === oIdx;
                          const isCorrect = oIdx === item.correctIndex;
                          let style =
                            "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]";
                          if (showGrammarCheck && isCorrect) {
                            style = "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)] font-semibold";
                          } else if (showGrammarCheck && isSelected && !isCorrect) {
                            style = "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]";
                          } else if (isSelected) {
                            style = "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold";
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setGrammarAnswers((prev) => ({ ...prev, [item.id]: oIdx }))
                              }
                              className={`w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-[12.5px] transition ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {showGrammarCheck && (item.explainEn || item.explainVi) && (
                      <div className="mt-3 border-t border-[var(--border-hairline)] pt-2">
                        <DualLangText
                          en={item.explainEn ?? ""}
                          vi={item.explainVi ?? ""}
                          defaultLang={explainDefaultLang}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowGrammarCheck((v) => !v)}
                className="cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {showGrammarCheck ? "Ẩn giải thích" : "Xem kiểm tra ngữ pháp"}
              </button>
            </div>
          </div>
        )}

        {current.key === "writing" && (
          <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Đề viết ngắn (Chẩn đoán A2 → B2)
                </span>
                <p className="mt-2.5 text-[14px] font-medium leading-relaxed text-[var(--ink-primary)]">
                  {current.promptEn}
                </p>
                <p className="mt-3 rounded-lg bg-[var(--bg-subtle)] p-3 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                  {current.promptVi}
                </p>
              </div>
              <div className="text-[12px] text-[var(--ink-muted)]">
                Mục tiêu tối thiểu: <strong className="font-mono-num">{current.minWords} từ</strong> (đừng dùng Google Dịch để Antigravity thấy đúng lỗi thật của bạn).
              </div>
            </div>

            <div className="flex min-h-[220px] flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
              <div className="mb-2 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--ink-primary)]">Bài viết của bạn</span>
                <span
                  className={`font-mono-num font-semibold ${
                    wordCount >= current.minWords
                      ? "text-[var(--success)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  {wordCount} / {current.minWords}+ từ
                </span>
              </div>
              <textarea
                value={writingText}
                onChange={(e) => setWritingText(e.target.value)}
                placeholder="Hi Alex, thanks for asking! On weekends, I usually..."
                className="flex-1 resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-[14px] leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}

        {current.key === "speaking" && (
          <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Speaking · {examName}
                </span>
                <p className="mt-2.5 text-[15px] font-semibold leading-relaxed text-[var(--ink-primary)]">
                  {current.promptEn}
                </p>
                <p className="mt-3 rounded-lg bg-[var(--bg-subtle)] p-3 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                  {current.promptVi}
                </p>
              </div>
              {submittedId && (
                <div className="rounded-lg border border-emerald-500/40 bg-[var(--success-soft)] p-3 text-[12px] text-[var(--success)]">
                  Đã lưu bài nộp (<span className="font-mono-num">{submittedId}</span>). Hãy quay sang chat Antigravity gõ: <strong>"Chấm bài đầu vào tôi vừa nộp"</strong>!
                </div>
              )}
            </div>

            <div className="flex min-h-[220px] flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
              <div className="mb-2 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Câu trả lời Speaking (gõ như cách bạn sẽ nói)
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)]">
                  Thu âm mic trực tiếp sẽ mở ở Phase 5
                </span>
              </div>
              <textarea
                value={speakingText}
                onChange={(e) => setSpeakingText(e.target.value)}
                placeholder="After a busy day, I usually..."
                className="flex-1 resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-[14px] leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Thanh điều hướng dưới cố định */}
      <div className="flex shrink-0 items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          className="cursor-pointer rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
        >
          ← Bước trước
        </button>

        <div className="text-[12px] text-[var(--ink-muted)]">
          Bước <strong className="font-mono-num text-[var(--ink-primary)]">{stepIndex + 1}</strong> /{" "}
          {steps.length}
        </div>

        {stepIndex < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
            className="cursor-pointer rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90"
          >
            Bước tiếp theo →
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitAll}
            className="cursor-pointer rounded-lg bg-[var(--success)] px-4 py-1.5 text-[12.5px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Đang gửi..." : "Nộp bài cho Antigravity chấm"}
          </button>
        )}
      </div>
    </div>
  );
}
