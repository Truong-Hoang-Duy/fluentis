import type { GrammarCode } from "../../types/vstep";
import type {
  PracticeFocus,
  PracticeSkillTab,
  StudyIntensity,
} from "../layout/GuidedSessionBar";
import { SegmentedControl } from "../ui/Primitives";
import { ContextualReviewStage } from "./ContextualReviewStage";
import { VocabGrammarView } from "./VocabGrammarView";
import { ListeningView } from "./ListeningView";
import { ReadingView } from "./ReadingView";
import { WritingView } from "./WritingView";
import { SpeakingView } from "./SpeakingView";
import { VideoImmersionView } from "./VideoImmersionView";

interface PracticeHubViewProps {
  activeSkill: PracticeSkillTab;
  focus: PracticeFocus | null;
  preferredReviewExId?: string | null;
  currentDay: number;
  intensity: StudyIntensity;
  explainDefaultLang: "en" | "vi";
  onSelectSkill: (skill: PracticeSkillTab) => void;
  onInspectGrammar: (code: GrammarCode) => void;
  onProgressUpdated: () => void;
  onContextChange: (title: string, prompt: string) => void;
}

const SKILL_PILLS: Array<{ id: PracticeSkillTab; label: string }> = [
  { id: "contextual_review", label: "Ôn bài cũ & Từ" },
  { id: "grammar", label: "Ngữ pháp" },
  { id: "vocab", label: "Từ vựng" },
  { id: "reading", label: "Đọc" },
  { id: "listening", label: "Nghe" },
  { id: "writing", label: "Viết" },
  { id: "speaking", label: "Nói" },
];

export function PracticeHubView({
  activeSkill,
  focus,
  preferredReviewExId,
  currentDay,
  intensity,
  explainDefaultLang,
  onSelectSkill,
  onInspectGrammar,
  onProgressUpdated,
  onContextChange,
}: PracticeHubViewProps) {
  return (
    <div className="mx-auto flex h-full min-h-0 max-w-6xl flex-col overflow-y-auto px-3 pt-3 pb-16 sm:px-5 md:pb-3 lg:overflow-hidden">
      <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          items={SKILL_PILLS}
          value={activeSkill === "video" ? "vocab" : activeSkill}
          onChange={onSelectSkill}
        />

        <span className="hidden text-[11.5px] font-medium text-[var(--ink-muted)] md:inline">
          Tự động mở bài mới chưa làm · Ngày {currentDay}
        </span>
      </div>

      <div className="min-h-0 flex-1 lg:overflow-hidden">
        {activeSkill === "contextual_review" && (
          <ContextualReviewStage
            preferredExerciseId={preferredReviewExId}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
            onStartDailyPractice={(sk) => onSelectSkill(sk ?? "grammar")}
          />
        )}

        {activeSkill === "video" && (
          <VideoImmersionView
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}

        {(activeSkill === "vocab" || activeSkill === "grammar") && (
          <VocabGrammarView
            initialCategory={activeSkill}
            focus={focus}
            currentDay={currentDay}
            intensity={intensity}
            explainDefaultLang={explainDefaultLang}
            onInspectGrammar={onInspectGrammar}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}

        {activeSkill === "listening" && (
          <ListeningView
            focus={focus}
            currentDay={currentDay}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}

        {activeSkill === "reading" && (
          <ReadingView
            currentDay={currentDay}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}

        {activeSkill === "writing" && (
          <WritingView
            focus={focus}
            currentDay={currentDay}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}

        {activeSkill === "speaking" && (
          <SpeakingView
            focus={focus}
            currentDay={currentDay}
            explainDefaultLang={explainDefaultLang}
            onProgressUpdated={onProgressUpdated}
            onContextChange={onContextChange}
          />
        )}
      </div>
    </div>
  );
}
