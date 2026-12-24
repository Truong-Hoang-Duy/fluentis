import { Hono } from "hono";
import { cors } from "hono/cors";
import dashboardRouter from "./routes/dashboard";
import examsRouter from "./routes/exams";
import diagnosticRouter from "./routes/diagnostic";
import exercisesRouter from "./routes/exercises";
import practiceRouter from "./routes/practice";
import listeningRouter from "./routes/listening";
import writingRouter from "./routes/writing";
import speakingRouter from "./routes/speaking";
import reviewRouter from "./routes/review";
import ttsRouter from "./routes/tts";
import agentRouter from "./routes/agent";

export const app = new Hono().basePath("/api");

app.use("*", cors());

app.onError((err, c) => {
  const msg = err instanceof Error ? err.message : String(err);
  if (/ECONNREFUSED|MongoServerSelectionError|MongoNetworkError|ENOTFOUND/i.test(msg)) {
    return c.json(
      {
        error:
          "Chưa kết nối được MongoDB. Hãy bật Docker rồi chạy `docker compose up -d` (cho MongoDB cục bộ) hoặc dán chuỗi MongoDB Atlas vào `MONGODB_URI` trong file `.env`.",
      },
      503
    );
  }
  console.error("API error:", err);
  return c.json({ error: msg || "Lỗi máy chủ nội bộ" }, 500);
});

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "fluentis-aptis-api",
    timestamp: new Date().toISOString(),
  })
);

app.route("/", dashboardRouter);
app.route("/", examsRouter);
app.route("/", diagnosticRouter);
app.route("/", exercisesRouter);
app.route("/", practiceRouter);
app.route("/", listeningRouter);
app.route("/", writingRouter);
app.route("/", speakingRouter);
app.route("/", reviewRouter);
app.route("/", ttsRouter);
app.route("/agent", agentRouter);
