import "dotenv/config";
import { closeMongoClient } from "../server/db/client";
import { seedDatabaseIfEmpty } from "../server/db/seedData";

async function main() {
  const force = process.argv.includes("--force");
  const result = await seedDatabaseIfEmpty(force);
  console.log(
    result.seeded
      ? "Đã khởi tạo dữ liệu Aptis ESOL B2 trên MongoDB (kèm gói bài Tuần 1) thành công."
      : "Đã đồng bộ kho bài Aptis ESOL B2 trên MongoDB thành công (giữ nguyên tiến độ đã học)."
  );
  await closeMongoClient();
  process.exit(0);
}

main().catch(async (err) => {
  console.error("Lỗi kết nối/seed MongoDB:", err);
  await closeMongoClient().catch(() => {});
  process.exit(1);
});
