import "dotenv/config";
import { serve } from "@hono/node-server";
import { app } from "./app";
import { seedDatabaseIfEmpty } from "./db/seedData";

const port = Number(process.env.API_PORT || 3001);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Fluentis Aptis B2 API (MongoDB) sẵn sàng tại http://127.0.0.1:${info.port}`);
});

seedDatabaseIfEmpty().catch((err) => {
  console.error("Lỗi kết nối MongoDB:", err instanceof Error ? err.message : err);
  console.error(
    "Hướng dẫn nhanh: chạy `docker compose up -d` để bật MongoDB cục bộ, hoặc dán chuỗi MongoDB Atlas vào `MONGODB_URI` trong file `.env`."
  );
});
