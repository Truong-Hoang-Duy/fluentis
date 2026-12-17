import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Đồng hồ học — đo THỜI GIAN HỌC THẬT thay cho việc cộng phút theo kế hoạch.
 * Chỉ đếm khi: (1) đang ở màn học (enabled), (2) tab trình duyệt đang hiển thị,
 * (3) có thao tác (chuột, bàn phím, cuộn, gõ…) trong 5 phút gần nhất.
 * Cứ đủ 60 giây là gửi +1 phút lên PATCH /api/daily/:day của đúng ngày học đó.
 */

const IDLE_LIMIT_MS = 5 * 60 * 1000;
const TICK_MS = 15 * 1000;
const STORAGE_KEY = "fluentis_study_clock_v1";

interface PendingClock {
  key: string; // `${examId}:${day}`
  examId: string;
  day: number;
  seconds: number;
}

function loadPending(): PendingClock | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingClock;
    if (typeof parsed?.key !== "string" || typeof parsed.seconds !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function savePending(p: PendingClock | null) {
  try {
    if (!p) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* bỏ qua lỗi localStorage */
  }
}

async function sendMinutes(examId: string, day: number, minutes: number, keepalive = false) {
  if (minutes <= 0) return;
  await fetch(`/api/daily/${day}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ examId, addMinutes: Math.min(180, minutes) }),
    keepalive,
  });
}

export function useStudyClock(opts: {
  examId: string | null;
  day: number | null;
  enabled: boolean;
}): {
  /** Số giây học thật đã đếm trong phiên mở app này */
  sessionSeconds: number;
  /** true nếu đang đếm (đang học, có thao tác) */
  counting: boolean;
} {
  const { examId, day, enabled } = opts;
  const lastActivityRef = useRef(Date.now());
  const pendingRef = useRef<PendingClock | null>(
    typeof window !== "undefined" ? loadPending() : null
  );
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [counting, setCounting] = useState(false);

  // Ghi nhận thao tác của người học
  useEffect(() => {
    const mark = () => {
      lastActivityRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
      "input",
      "scroll",
    ];
    events.forEach((ev) => window.addEventListener(ev, mark, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", mark);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, mark, { capture: true }));
      document.removeEventListener("visibilitychange", mark);
    };
  }, []);

  const flush = useCallback(async (keepalive = false) => {
    const p = pendingRef.current;
    if (!p) return;
    const minutes = Math.floor(p.seconds / 60);
    if (minutes <= 0) return;
    p.seconds -= minutes * 60;
    savePending(p);
    try {
      await sendMinutes(p.examId, p.day, minutes, keepalive);
    } catch {
      // Gửi lỗi → trả lại số giây để lần sau gửi tiếp, không mất phút học
      p.seconds += minutes * 60;
      savePending(p);
    }
  }, []);

  // Đổi ngày học / kỳ thi → gửi nốt phút của ngày cũ rồi bắt đầu đếm cho ngày mới
  useEffect(() => {
    if (!examId || !day) return;
    const key = `${examId}:${day}`;
    const current = pendingRef.current;
    if (current && current.key !== key) {
      const minutes = Math.floor(current.seconds / 60);
      if (minutes > 0) void sendMinutes(current.examId, current.day, minutes).catch(() => {});
      pendingRef.current = null;
    }
    if (!pendingRef.current) {
      pendingRef.current = { key, examId, day, seconds: 0 };
      savePending(pendingRef.current);
    }
  }, [examId, day]);

  // Nhịp đếm 15 giây
  useEffect(() => {
    if (!examId || !day) return;
    const id = window.setInterval(() => {
      const visible = document.visibilityState === "visible";
      const active = Date.now() - lastActivityRef.current < IDLE_LIMIT_MS;
      const isCounting = enabled && visible && active;
      setCounting(isCounting);
      if (!isCounting || !pendingRef.current) return;
      pendingRef.current.seconds += TICK_MS / 1000;
      savePending(pendingRef.current);
      setSessionSeconds((s) => s + TICK_MS / 1000);
      if (pendingRef.current.seconds >= 60) void flush();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [examId, day, enabled, flush]);

  // Rời trang / ẩn tab → gửi ngay phần phút đã đủ (keepalive để không mất khi đóng tab)
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush(true);
    };
    const onPageHide = () => void flush(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [flush]);

  return { sessionSeconds, counting };
}
