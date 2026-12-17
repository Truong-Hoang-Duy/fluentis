import { seedDatabaseIfEmpty } from "../server/db/seedData";

async function main() {
  const force = process.argv.includes("--force");
  const result = await seedDatabaseIfEmpty(force);
  console.log(result.seeded ? "Đã khởi tạo dữ liệu VSTEP.90 thành công." : "Dữ liệu đã tồn tại (dùng --force để ghi thêm).");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
