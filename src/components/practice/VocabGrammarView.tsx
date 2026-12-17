import { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  type GrammarDrillItem,
  type PoolWordRecord,
  type VocabCardItem,
  type VocabMatchingSet,
} from "../../lib/api";
import type { CoreGrammarMcqItem } from "../../lib/coreGrammarBank";
import { todayLocalStr } from "../../lib/examUtils";
import { pickNextExercise } from "../../lib/exercisePicker";
import type { GrammarCode } from "../../types/vstep";
import type { PracticeFocus, StudyIntensity } from "../layout/GuidedSessionBar";
import { SegmentedControl } from "../ui/Primitives";
import { VocabFlashcardStage } from "./VocabFlashcardStage";
import { VocabSpeedQuizStage } from "./VocabSpeedQuizStage";
import { AptisVocabMatchingStage } from "./AptisVocabMatchingStage";
import { CoreGrammarMcqStage } from "./CoreGrammarMcqStage";
import { GrammarClinicStage } from "./GrammarClinicStage";

interface VocabGrammarViewProps {
  initialCategory?: "vocab" | "grammar";
  focus?: PracticeFocus | null;
  currentDay: number;
  intensity: StudyIntensity;
  explainDefaultLang: "en" | "vi";
  onInspectGrammar: (code: GrammarCode) => void;
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

type SubFormat =
  | "vocab_new"
  | "vocab_matching"
  | "vocab_quiz"
  | "grammar_abc"
  | "grammar_clinic";

/** Số từ mới mỗi ngày theo cường độ học (khuyến nghị 10–15 từ/ngày) */
const DAILY_NEW_WORDS: Record<StudyIntensity, number> = {
  intensive: 12,
  standard: 10,
  lite: 6,
};

function formatFromFocus(
  focus: PracticeFocus | null | undefined,
  category: "vocab" | "grammar"
): SubFormat {
  switch (focus) {
    case "vocab_new":
      return "vocab_new";
    case "vocab_matching":
      return "vocab_matching";
    case "vocab_quiz":
      return "vocab_quiz";
    case "grammar_mcq":
      return "grammar_abc";
    case "grammar_clinic":
      return "grammar_clinic";
    default:
      return category === "grammar" ? "grammar_abc" : "vocab_new";
  }
}

type VocabExercise = Awaited<ReturnType<typeof api.getVocabGrammar>>["vocabExercises"][number];
type GrammarExercise = Awaited<ReturnType<typeof api.getVocabGrammar>>["grammarExercises"][number];

export function VocabGrammarView({
  initialCategory = "vocab",
  focus,
  currentDay,
  intensity,
  explainDefaultLang,
  onInspectGrammar,
  onProgressUpdated,
  onContextChange,
}: VocabGrammarViewProps) {
  const [format, setFormat] = useState<SubFormat>(() =>
    formatFromFocus(focus, initialCategory)
  );
  const [loading, setLoading] = useState(true);
  const [vocabExercises, setVocabExercises] = useState<VocabExercise[]>([]);
  const [grammarExercises, setGrammarExercises] = useState<GrammarExercise[]>([]);
  const [newBatch, setNewBatch] = useState<PoolWordRecord[]>([]);
  const [recentWords, setRecentWords] = useState<PoolWordRecord[]>([]);
  const [freshWordsTotal, setFreshWordsTotal] = useState(0);
  const [learnedToday, setLearnedToday] = useState(0);
  const [batchKey, setBatchKey] = useState(0);
  const [batchDone, setBatchDone] = useState(false);

  const dailyQuota = DAILY_NEW_WORDS[intensity];

  useEffect(() => {
    setFormat(formatFromFocus(focus, initialCategory));
  }, [focus, initialCategory]);

  const loadAll = useCallback(async () => {
    const [vg, nw] = await Promise.all([api.getVocabGrammar(), api.getNewWords(dailyQuota)]);
    setVocabExercises(vg.vocabExercises);
    setGrammarExercises(vg.grammarExercises);

    const today = todayLocalStr();
    const learnedTodayCount = nw.recent.filter(
      (w) => w.learnedAt && todayLocalStr(new Date(w.learnedAt)) === today
    ).length;
    setLearnedToday(learnedTodayCount);
    setRecentWords(nw.recent);
    setFreshWordsTotal(nw.freshTotal);
    setNewBatch(nw.batch.slice(0, Math.max(0, dailyQuota - learnedTodayCount)));
    setBatchKey((k) => k + 1);
    setBatchDone(false);
  }, [dailyQuota]);

  useEffect(() => {
    setLoading(true);
    loadAll().finally(() => setLoading(false));
  }, [loadAll]);

  // ---------- Chọn bộ nối từ CHƯA làm (theo thứ tự gói cũ trước) ----------
  const matchingPick = useMemo(() => {
    const withSets = vocabExercises.filter(
      (e) => (e.content.matchingSets ?? []).length > 0
    );
    for (const ex of withSets) {
      const sets = ex.content.matchingSets ?? [];
      const attempted = ex.attemptedSetTitles ?? [];
      const freshIdx = sets.findIndex((s) => !attempted.includes(s.taskTitle));
      if (freshIdx >= 0) return { ex, setIdx: freshIdx, isFresh: true };
    }
    const fallback = withSets[0];
    return fallback ? { ex: fallback, setIdx: 0, isFresh: false } : null;
  }, [vocabExercises]);

  const freshMatchingSets = useMemo(
    () =>
      vocabExercises.reduce((sum, ex) => {
        const attempted = ex.attemptedSetTitles ?? [];
        return (
          sum + (ex.content.matchingSets ?? []).filter((s) => !attempted.includes(s.taskTitle)).length
        );
      }, 0),
    [vocabExercises]
  );

  // ---------- Trắc nghiệm tốc độ: ôn các từ vừa học 7 ngày qua ----------
  const quizCards: VocabCardItem[] = useMemo(() => {
    if (recentWords.length >= 4) return recentWords.slice(0, 30);
    // Chưa học đủ từ mới → dùng thẻ có sẵn trong các bài từ vựng
    return vocabExercises.flatMap((e) => e.content.cards ?? []).slice(0, 30);
  }, [recentWords, vocabExercises]);

  // ---------- Ngữ pháp: bộ trắc nghiệm & bài sửa lỗi CHƯA làm ----------
  const mcqPick = useMemo(() => {
    const sets = grammarExercises.filter((e) => (e.content.mcqItems ?? []).length > 0);
    return pickNextExercise(sets, currentDay);
  }, [grammarExercises, currentDay]);

  const clinicPick = useMemo(() => {
    const sets = grammarExercises.filter((e) => (e.content.drills ?? []).length > 0);
    return pickNextExercise(sets, currentDay);
  }, [grammarExercises, currentDay]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center py-12 text-[13px] text-[var(--ink-muted)]">
        Đang tải bài luyện...
      </div>
    );
  }

  const formatButtons: Array<{ id: SubFormat; label: string; show: boolean }> =
    initialCategory === "grammar"
      ? [
          { id: "grammar_abc", label: "Core Grammar A/B/C", show: true },
          {
            id: "grammar_clinic",
            label: "Bắt từ sai & Viết lại câu",
            show: Boolean(clinicPick.item),
          },
        ]
      : [
          {
            id: "vocab_new",
            label: `Từ mới hôm nay (${Math.min(learnedToday, dailyQuota)}/${dailyQuota})`,
            show: true,
          },
          {
            id: "vocab_matching",
            label: `Nối từ Core (còn ${freshMatchingSets} bộ mới)`,
            show: Boolean(matchingPick),
          },
          {
            id: "vocab_quiz",
            label: "Trắc nghiệm tốc độ (từ 7 ngày qua)",
            show: quizCards.length > 0,
          },
        ];

  const mcqItems = (mcqPick.item?.content.mcqItems ?? []) as CoreGrammarMcqItem[];
  const clinicDrills = (clinicPick.item?.content.drills ?? []) as GrammarDrillItem[];
  const matchingSets = (matchingPick?.ex.content.matchingSets ?? []) as VocabMatchingSet[];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          size="sm"
          value={format}
          onChange={setFormat}
          items={formatButtons
            .filter((b) => b.show)
            .map((b) => ({ id: b.id, label: b.label }))}
        />
      </div>

      <div className="min-h-0 flex-1 lg:overflow-hidden">
        {format === "vocab_new" &&
          (newBatch.length > 0 && !batchDone ? (
            <VocabFlashcardStage
              key={`new-${batchKey}`}
              exerciseTitle={`Từ mới hôm nay · còn ${freshWordsTotal} từ chưa học trong kho`}
              cards={newBatch}
              explainDefaultLang={explainDefaultLang}
              onProgressUpdated={onProgressUpdated}
              onContextChange={onContextChange}
              defaultCopyTarget={1}
              onBatchComplete={() => {
                setBatchDone(true);
                void loadAll();
              }}
            />
          ) : (
            <div className="card-elevated mx-auto flex h-full max-w-2xl flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center">
              {freshWordsTotal === 0 && learnedToday < dailyQuota ? (
                <>
                  <div className="rounded-full bg-[var(--gold-soft)] px-3 py-1 text-[12px] font-bold text-[var(--gold)]">
                    Kho từ mới đã hết
                  </div>
                  <p className="max-w-md text-[13px] text-[var(--ink-secondary)]">
                    Bạn đã học hết các gói từ hiện có. Nhờ Antigravity tạo gói 80–100 từ B1–B2 mới
                    (content.wordList) — nút "Copy yêu cầu tạo bài 7 ngày" ở màn Hôm nay đã có sẵn yêu
                    cầu này.
                  </p>
                </>
              ) : (
                <>
                  <div className="rounded-full bg-[var(--success-soft)] px-3 py-1 text-[12px] font-bold text-[var(--success)]">
                    Đã học đủ {Math.min(learnedToday, dailyQuota)}/{dailyQuota} từ mới hôm nay
                  </div>
                  <p className="max-w-md text-[13px] text-[var(--ink-secondary)]">
                    Từ vừa học sẽ quay lại trong Kho ôn FSRS đúng lúc sắp quên. Học dồn quá nhiều từ
                    một ngày khiến lượng thẻ ôn những ngày sau tăng vọt — hãy giữ nhịp đều.
                  </p>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Còn {freshWordsTotal} từ chưa học trong kho.
                  </p>
                </>
              )}
            </div>
          ))}

        {format === "vocab_matching" && matchingPick && (
          <div className="flex h-full min-h-0 flex-col gap-2">
            {!matchingPick.isFresh && (
              <div className="shrink-0 rounded-lg bg-[var(--gold-soft)] px-3 py-1.5 text-[11.5px] text-[var(--gold)]">
                Đã hết bộ nối từ mới — đang mở lại bộ cũ (chỉ để ôn, không tính vào điểm ước tính).
                Nhờ Antigravity tạo thêm bộ matchingSets mới.
              </div>
            )}
            <div className="min-h-0 flex-1">
              <AptisVocabMatchingStage
                key={`${matchingPick.ex.id}-${matchingPick.setIdx}`}
                exerciseId={matchingPick.ex.id}
                sets={matchingSets}
                initialSetIdx={matchingPick.setIdx}
                attemptedSetTitles={matchingPick.ex.attemptedSetTitles ?? []}
                explainDefaultLang={explainDefaultLang}
                onProgressUpdated={() => {
                  onProgressUpdated();
                  void loadAll();
                }}
                onContextChange={onContextChange}
              />
            </div>
          </div>
        )}

        {format === "vocab_quiz" && (
          <VocabSpeedQuizStage
            key={`quiz-${batchKey}`}
            cards={quizCards}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
          />
        )}

        {format === "grammar_abc" && (
          <CoreGrammarMcqStage
            key={mcqPick.item?.id ?? "builtin"}
            items={mcqItems}
            exerciseId={mcqPick.item?.id}
            setTitle={mcqPick.item?.title}
            isFreshSet={mcqPick.item ? mcqPick.isFresh : true}
            explainDefaultLang={explainDefaultLang}
            onInspectGrammar={onInspectGrammar}
            onProgressUpdated={onProgressUpdated}
          />
        )}

        {format === "grammar_clinic" && clinicPick.item && (
          <div className="flex h-full min-h-0 flex-col gap-2">
            {!clinicPick.isFresh && (
              <div className="shrink-0 rounded-lg bg-[var(--gold-soft)] px-3 py-1.5 text-[11.5px] text-[var(--gold)]">
                Đã hết bài sửa lỗi mới — đang mở lại bài cũ để ôn.
              </div>
            )}
            <div className="min-h-0 flex-1">
              <GrammarClinicStage
                key={clinicPick.item.id}
                exerciseId={clinicPick.item.id}
                exerciseTitle={clinicPick.item.title}
                drills={clinicDrills}
                explainDefaultLang={explainDefaultLang}
                onInspectGrammar={onInspectGrammar}
                onProgressUpdated={onProgressUpdated}
                onContextChange={onContextChange}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
