import "dotenv/config";
import fs from "node:fs";

const API_URL = (process.env.VSTEP_API_URL || "http://127.0.0.1:3001").replace(/\/$/, "");
const SECRET = process.env.AGENT_SECRET || "vstep-local-secret-change-in-prod";

async function callApi(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-agent-secret": SECRET,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    console.error(`HTTP ${res.status}:`, text);
    process.exit(1);
  }
  return JSON.parse(text);
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);

  if (!cmd || cmd === "help") {
    console.log(`ExamHub Multi-Exam Antigravity CLI Bridge (Aptis ESOL · VSTEP · IELTS · Custom)
Lệnh:
  pnpm vstep status                     Xem kỳ thi đang active, ngày học, số bài chờ chấm, kho bài còn mới (contentStock)
  pnpm vstep exams                      Liệt kê tất cả các kỳ thi trong Exam Hub
  pnpm vstep switch-exam <examId>       Chuyển kỳ thi đang active (vd: aptis, vstep, ielts...)
  pnpm vstep pending                    Lấy bài chờ chấm (kèm examId, scaleMax, targetLabel)
  pnpm vstep push-exercise <file.json>  Đẩy đề mới vào kỳ thi đang active (hoặc truyền examId trong JSON)
  pnpm vstep push-grade <file.json>     Đẩy kết quả chấm (score theo thang kỳ thi + lỗi G01-G11 + FSRS)
  pnpm vstep add-review <file.json>     Thêm 1 thẻ vào Kho Luyện Lại FSRS dùng chung`);
    return;
  }

  if (cmd === "status") {
    const data = await callApi("/api/agent/status");
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (cmd === "exams") {
    const data = await callApi("/api/exams");
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (cmd === "switch-exam") {
    if (!arg) {
      console.error("Thiếu examId (vd: pnpm vstep switch-exam aptis)");
      process.exit(1);
    }
    const data = await callApi("/api/exams/select", "POST", { examId: arg });
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (cmd === "pending") {
    const data = await callApi("/api/agent/submissions/pending");
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (cmd === "push-exercise" || cmd === "push-grade" || cmd === "add-review") {
    if (!arg) {
      console.error(`Thiếu đường dẫn file JSON cho lệnh ${cmd}`);
      process.exit(1);
    }
    const payload = JSON.parse(fs.readFileSync(arg, "utf8"));
    const endpoint =
      cmd === "push-exercise"
        ? "/api/agent/exercises"
        : cmd === "push-grade"
          ? "/api/agent/grade"
          : "/api/agent/review-items";
    const data = await callApi(endpoint, "POST", payload);
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  console.error(`Không nhận diện được lệnh: ${cmd}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
