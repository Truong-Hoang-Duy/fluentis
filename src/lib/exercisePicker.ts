export interface PickableExercise {
  id: string;
  dayNumber: number | null;
  createdAt: string;
  attemptCount?: number;
  lastAttemptAt?: string | null;
}

export interface PickResult<T> {
  item: T | null;
  /** false = đã hết bài mới, đang mở lại bài cũ (giao diện nên cảnh báo) */
  isFresh: boolean;
  /** Số bài chưa làm còn lại trong danh sách */
  freshCount: number;
}

const byAge = <T extends PickableExercise>(a: T, b: T) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/**
 * Chọn bài mặc định để mở — ưu tiên bài CHƯA làm, không mở lại bài cũ khi còn bài mới:
 *  1) bài chưa làm gắn đúng ngày học hôm nay
 *  2) bài chưa làm của các ngày trước hoặc không gắn ngày (bài cũ hơn trước)
 *  3) bài chưa làm của các ngày sau
 *  4) hết bài mới → bài làm lâu nhất rồi (để ôn lại), kèm isFresh = false
 */
export function pickNextExercise<T extends PickableExercise>(
  items: T[],
  currentDay: number
): PickResult<T> {
  const fresh = items.filter((i) => (i.attemptCount ?? 0) === 0);

  const forToday = fresh.filter((i) => i.dayNumber === currentDay).sort(byAge);
  if (forToday.length > 0) {
    return { item: forToday[0], isFresh: true, freshCount: fresh.length };
  }

  const earlier = fresh
    .filter((i) => i.dayNumber === null || i.dayNumber < currentDay)
    .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || byAge(a, b));
  if (earlier.length > 0) {
    return { item: earlier[0], isFresh: true, freshCount: fresh.length };
  }

  const later = fresh
    .filter((i) => i.dayNumber !== null && i.dayNumber > currentDay)
    .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || byAge(a, b));
  if (later.length > 0) {
    return { item: later[0], isFresh: true, freshCount: fresh.length };
  }

  const oldestPractised = [...items].sort((a, b) =>
    (a.lastAttemptAt ?? "").localeCompare(b.lastAttemptAt ?? "")
  );
  return { item: oldestPractised[0] ?? null, isFresh: false, freshCount: 0 };
}

/** Lời nhắc dùng chung khi đã hết bài mới của một kỹ năng. */
export function staleContentNoticeVi(skillLabelVi: string): string {
  return `Đã hết ${skillLabelVi} mới — đang mở lại bài cũ (chỉ để ôn, không tính vào điểm ước tính). Hãy nhờ Antigravity tạo bài cho 7 ngày tới.`;
}
