/**
 * Kiểm tra giọng văn (register) cho Aptis Writing Part 4:
 *  - 4.1 email cho bạn (informal): tự nhiên, có viết tắt, không khuôn sáo trang trọng.
 *  - 4.2 email cho quản lý (formal): không viết tắt, không "Hi", không câu ra lệnh, có mở/kết trang trọng.
 * Đây là kiểm tra theo mẫu (heuristic) để nhắc nhanh khi đang viết — không thay cho việc chấm bài.
 */

export type RegisterTarget = "formal" | "informal";

export interface RegisterIssue {
  id: string;
  severity: "warn" | "tip";
  messageVi: string;
  found?: string[];
}

interface PartLike {
  id: string;
  label: string;
  register?: RegisterTarget;
}

/** Suy ra giọng văn bắt buộc của một phần đề (ưu tiên trường `register` nếu đề có). */
export function detectPartRegister(part: PartLike): RegisterTarget | null {
  if (part.register) return part.register;
  const id = part.id.toLowerCase();
  const label = part.label.toLowerCase();
  if (id.includes("informal") || label.includes("thân mật") || label.includes("informal")) {
    return "informal";
  }
  if (id.includes("formal") || label.includes("trang trọng") || label.includes("formal")) {
    return "formal";
  }
  return null;
}

const CONTRACTION_RE =
  /\b(?:I|you|we|they|he|she|it|that|there|what|who|let)['’](?:m|re|s|ve|d|ll)\b|\b[a-z]+n['’]t\b/gi;
const INFORMAL_WORDS_RE =
  /\b(gonna|wanna|gotta|kinda|yeah|yep|nope|ok|okay|guys|stuff|awesome|cool|btw|lol|cheers|thanks|hey)\b/gi;
const COMMAND_RE =
  /(^|[.!?]\s+|\n\s*)(you can|you should|you must|you need to|you have to|please change|change|give me)\b[^.!?\n]*/gi;
const FORMAL_CLOSING_RE = /(yours faithfully|yours sincerely|kind regards|best regards|regards,)/i;
const TOO_FORMAL_RE =
  /(dear sir or madam|yours faithfully|yours sincerely|i am writing to|i am writing with regard|with regard to|i would be grateful|i look forward to hearing from you)/gi;

function uniq(list: string[]): string[] {
  return Array.from(new Set(list.map((s) => s.trim()).filter(Boolean)));
}

export function checkRegister(text: string, target: RegisterTarget): RegisterIssue[] {
  const clean = text.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  if (words < 8) return [];

  const issues: RegisterIssue[] = [];
  const contractions = uniq(clean.match(CONTRACTION_RE) ?? []);

  if (target === "formal") {
    if (/^\s*(hi|hey|hello)\b/i.test(clean)) {
      issues.push({
        id: "formal-greeting",
        severity: "warn",
        messageVi:
          "Mở đầu thư cho quản lý bằng 'Dear Sir or Madam,' hoặc 'Dear Mr/Ms + họ,' — không dùng 'Hi/Hello'.",
      });
    } else if (!/^\s*dear\b/i.test(clean)) {
      issues.push({
        id: "formal-no-dear",
        severity: "tip",
        messageVi: "Thư trang trọng nên bắt đầu bằng 'Dear Sir or Madam,' / 'Dear Club Manager,'.",
      });
    }

    if (contractions.length > 0) {
      issues.push({
        id: "formal-contractions",
        severity: "warn",
        messageVi:
          "Thư trang trọng KHÔNG viết tắt: I'm → I am, don't → do not, can't → cannot, it's → it is.",
        found: contractions.slice(0, 6),
      });
    }

    const informalWords = uniq(clean.match(INFORMAL_WORDS_RE) ?? []);
    if (informalWords.length > 0) {
      issues.push({
        id: "formal-informal-words",
        severity: "warn",
        messageVi:
          "Có từ quá thân mật cho thư gửi quản lý (thanks → thank you, ok → acceptable / fine...).",
        found: informalWords.slice(0, 6),
      });
    }

    const commands = uniq(
      Array.from(clean.matchAll(COMMAND_RE)).map((m) => m[0].replace(/^[.!?\s]+/, ""))
    );
    if (commands.length > 0) {
      issues.push({
        id: "formal-commands",
        severity: "warn",
        messageVi:
          "Tránh câu ra lệnh với quản lý. Dùng: 'Would it be possible to…?', 'I would be grateful if you could…', 'Could you possibly…?'.",
        found: commands.slice(0, 3).map((s) => (s.length > 60 ? `${s.slice(0, 57)}…` : s)),
      });
    }

    const exclamations = (clean.match(/!/g) ?? []).length;
    if (exclamations > 0) {
      issues.push({
        id: "formal-exclamation",
        severity: "tip",
        messageVi: "Hạn chế dấu chấm than '!' trong thư trang trọng.",
      });
    }

    if (words >= 60 && !FORMAL_CLOSING_RE.test(clean)) {
      issues.push({
        id: "formal-closing",
        severity: "tip",
        messageVi:
          "Kết thư bằng 'Yours faithfully,' (nếu mở bằng Dear Sir or Madam) hoặc 'Yours sincerely,' (nếu có tên người nhận).",
      });
    }
  } else {
    const tooFormal = uniq(clean.match(TOO_FORMAL_RE) ?? []);
    if (tooFormal.length > 0) {
      issues.push({
        id: "informal-too-formal",
        severity: "warn",
        messageVi:
          "Thư cho bạn thân đang quá trang trọng. Viết tự nhiên: 'Hi Alex,', 'Guess what?', 'Can't wait to…', 'See you soon!'.",
        found: tooFormal.slice(0, 4),
      });
    }
    if (/^\s*dear\b/i.test(clean)) {
      issues.push({
        id: "informal-dear",
        severity: "tip",
        messageVi: "Thư cho bạn nên mở bằng 'Hi + tên,' thay vì 'Dear…'.",
      });
    }
    if (contractions.length === 0 && words >= 20) {
      issues.push({
        id: "informal-no-contractions",
        severity: "tip",
        messageVi: "Dùng vài từ viết tắt (I'm, can't, let's, it's) để giọng văn thân mật, tự nhiên hơn.",
      });
    }
  }

  return issues;
}
