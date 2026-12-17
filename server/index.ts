import "dotenv/config";
import { serve } from "@hono/node-server";
import { app } from "./app";
import { seedDatabaseIfEmpty } from "./db/seedData";

const port = Number(process.env.API_PORT || 3001);

seedDatabaseIfEmpty()
  .then(() => {
    serve({ fetch: app.fetch, port }, (info) => {
      console.log(`VSTEP.90 API sẵn sàng tại http://127.0.0.1:${info.port}`);
    });
  })
  .catch((err) => {
    console.error("Lỗi khởi tạo DB:", err);
    process.exit(1);
  });
