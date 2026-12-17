import { and, asc, eq, ne } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "./client";
import { exercises, reviewItems, submissions } from "./schema";

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface AttemptInfo {
  count: number;
  lastAt: string | null;
}

/** Khóa riêng cho từng bộ nối từ (1 bài vocab có thể chứa nhiều bộ Matching). */
export function matchingSetAttemptKey(exerciseId: string, taskTitle: string): string {
  return `${exerciseId}::${taskTitle}`;
}

/**
 * exerciseId → số lần đã làm + lần gần nhất.
 * Bài đã gặp trong Phòng thi (mock) cũng tính là "đã làm" qua `sourceExerciseIds`,
 * để bài đó không còn được coi là bài mới khi luyện tập.
 */
export async function getAttemptMap(): Promise<Map<string, AttemptInfo>> {
  const rows = await db
    .select({
      exerciseId: submissions.exerciseId,
      createdAt: submissions.createdAt,
      userAnswerJson: submissions.userAnswerJson,
    })
    .from(submissions);

  const map = new Map<string, AttemptInfo>();
  const bump = (id: string, at: string) => {
    const prev = map.get(id);
    if (!prev) {
      map.set(id, { count: 1, lastAt: at });
      return;
    }
    prev.count += 1;
    if (!prev.lastAt || at > prev.lastAt) prev.lastAt = at;
  };

  for (const r of rows) {
    bump(r.exerciseId, r.createdAt);
    const ans = safeJson<{
      mode?: string;
      taskTitle?: unknown;
      sourceExerciseIds?: unknown;
    }>(r.userAnswerJson, {});
    if (ans.mode === "vocab_matching" && typeof ans.taskTitle === "string") {
      bump(matchingSetAttemptKey(r.exerciseId, ans.taskTitle), r.createdAt);
    }
    if (ans.mode === "mock" && Array.isArray(ans.sourceExerciseIds)) {
      for (const sid of ans.sourceExerciseIds) {
        if (typeof sid === "string") bump(sid, r.createdAt);
      }
    }
  }
  return map;
}

export function attemptOf(map: Map<string, AttemptInfo>, id: string): AttemptInfo {
  return map.get(id) ?? { count: 0, lastAt: null };
}

// ---------------------------------------------------------------------------
// Kho từ mới (Từ mới hôm nay)
// ---------------------------------------------------------------------------

export interface PoolWord {
  id: string;
  kind: "word" | "phrase";
  term: string;
  pos: string;
  phonetic: string;
  a2Equivalent: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  tipEn: string;
  tipVi: string;
  sourceExerciseId: string;
}

/** Phải khớp đúng định dạng cardKey mà VocabFlashcardStage gửi lên /practice/fsrs-rate. */
export function vocabCardKey(cardId: string, term: string): string {
  return `vocab:${cardId}:${term}`;
}

export function fsrsIdForCardKey(cardKey: string): string {
  return `fsrs-${crypto.createHash("sha1").update(cardKey).digest("hex").slice(0, 12)}`;
}

interface CompactWordEntry {
  id: string;
  term: string;
  pos?: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi?: string;
  a2Equivalent?: string;
  collocation?: string;
  phonetic?: string;
}

function normalizeCompactWord(w: CompactWordEntry, sourceExerciseId: string): PoolWord {
  const isPhrase = w.term.trim().includes(" ");
  return {
    id: w.id,
    kind: isPhrase ? "phrase" : "word",
    term: w.term.trim(),
    pos: w.pos ?? (isPhrase ? "phrase" : "word"),
    phonetic: w.phonetic ?? "",
    a2Equivalent: w.a2Equivalent ?? "",
    meaningVi: w.meaningVi,
    exampleEn: w.exampleEn,
    exampleVi: w.exampleVi ?? "",
    tipEn: w.collocation
      ? `Common pattern: ${w.collocation}`
      : "Say one true sentence about your own life with this word.",
    tipVi: w.collocation
      ? `Cụm hay đi kèm: ${w.collocation}`
      : "Tự đặt 1 câu thật về bản thân với từ này để nhớ lâu hơn.",
    sourceExerciseId,
  };
}

/**
 * Gom mọi thẻ từ (content.cards) và danh sách từ gọn (content.wordList) của kỳ thi,
 * theo thứ tự bài được tạo (gói cũ học trước), rồi tách thành từ CHƯA học và ĐÃ học.
 * "Đã học" = đã có thẻ FSRS tương ứng (được tạo khi chấm thẻ ở bước Từ mới hôm nay).
 */
export async function getVocabPool(examId: string): Promise<{
  fresh: PoolWord[];
  learned: Array<PoolWord & { learnedAt: string }>;
}> {
  const rows = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.skill, "vocab"), eq(exercises.examId, examId)))
    .orderBy(asc(exercises.createdAt), asc(exercises.id));

  const reviewRows = await db
    .select({ id: reviewItems.id, createdAt: reviewItems.createdAt })
    .from(reviewItems);
  const learnedAt = new Map(reviewRows.map((r) => [r.id, r.createdAt]));

  const fresh: PoolWord[] = [];
  const learned: Array<PoolWord & { learnedAt: string }> = [];
  const seenTerms = new Set<string>();

  for (const ex of rows) {
    const content = safeJson<{
      cards?: Array<Omit<PoolWord, "sourceExerciseId">>;
      wordList?: CompactWordEntry[];
    }>(ex.contentJson, {});

    const words: PoolWord[] = [
      ...(content.cards ?? []).map((c) => ({ ...c, sourceExerciseId: ex.id })),
      ...(content.wordList ?? []).map((w) => normalizeCompactWord(w, ex.id)),
    ];

    for (const w of words) {
      if (!w?.id || !w.term) continue;
      const termKey = w.term.trim().toLowerCase();
      if (seenTerms.has(termKey)) continue; // trùng từ giữa các gói → chỉ học 1 lần
      seenTerms.add(termKey);

      const fsrsId = fsrsIdForCardKey(vocabCardKey(w.id, w.term));
      const at = learnedAt.get(fsrsId);
      if (at) learned.push({ ...w, learnedAt: at });
      else fresh.push(w);
    }
  }

  return { fresh, learned };
}

// ---------------------------------------------------------------------------
// Kho bài còn mới theo kỹ năng
// ---------------------------------------------------------------------------

export interface ContentStockItem {
  skill: "vocab" | "grammar" | "listening" | "reading" | "writing" | "speaking";
  labelVi: string;
  total: number;
  fresh: number;
}

export async function computeContentStock(
  examId: string,
  attemptMap: Map<string, AttemptInfo>
): Promise<{ items: ContentStockItem[]; newWords: number }> {
  const rows = await db
    .select()
    .from(exercises)
    .where(and(eq(exercises.examId, examId), ne(exercises.slot, "diagnostic")));

  const counter: Record<ContentStockItem["skill"], { total: number; fresh: number }> = {
    vocab: { total: 0, fresh: 0 },
    grammar: { total: 0, fresh: 0 },
    listening: { total: 0, fresh: 0 },
    reading: { total: 0, fresh: 0 },
    writing: { total: 0, fresh: 0 },
    speaking: { total: 0, fresh: 0 },
  };

  for (const ex of rows) {
    const skill = ex.skill as ContentStockItem["skill"];
    if (!(skill in counter)) continue;

    if (skill === "vocab") {
      // Với từ vựng, "bài" = từng bộ nối từ Matching (kho từ mới đếm riêng ở newWords)
      const content = safeJson<{ matchingSets?: Array<{ taskTitle: string }> }>(
        ex.contentJson,
        {}
      );
      for (const set of content.matchingSets ?? []) {
        counter.vocab.total += 1;
        if (attemptOf(attemptMap, matchingSetAttemptKey(ex.id, set.taskTitle)).count === 0) {
          counter.vocab.fresh += 1;
        }
      }
      continue;
    }

    counter[skill].total += 1;
    if (attemptOf(attemptMap, ex.id).count === 0) counter[skill].fresh += 1;
  }

  const labels: Record<ContentStockItem["skill"], string> = {
    vocab: "Bộ nối từ Core",
    grammar: "Bộ ngữ pháp Core",
    listening: "Bài nghe",
    reading: "Bài đọc",
    writing: "Đề viết",
    speaking: "Đề nói",
  };

  const pool = await getVocabPool(examId);

  return {
    items: (Object.keys(counter) as ContentStockItem["skill"][]).map((skill) => ({
      skill,
      labelVi: labels[skill],
      total: counter[skill].total,
      fresh: counter[skill].fresh,
    })),
    newWords: pool.fresh.length,
  };
}
