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

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "vstep-90-api",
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
