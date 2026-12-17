import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { resolveVoice, synthesizeMp3Buffer } from "../server/routes/tts";

/**
 * CLI tạo sẵn file MP3 hội thoại đa giọng (US / UK / AU) cho Antigravity nếu cần xuất file tĩnh.
 * Cách chạy: pnpm tsx scripts/generate-dialogue.ts <script.json> <output.mp3>
 */
async function main() {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.log("Cách dùng: pnpm tsx scripts/generate-dialogue.ts <segments.json> <output.mp3>");
    process.exit(1);
  }

  const segments = JSON.parse(fs.readFileSync(inputPath, "utf8")) as Array<{
    accent?: string;
    gender?: string;
    textEn: string;
  }>;

  const buffers: Buffer[] = [];
  for (const seg of segments) {
    const voice = resolveVoice(seg.accent, seg.gender);
    const bytes = await synthesizeMp3Buffer(seg.textEn, voice);
    buffers.push(Buffer.from(bytes));
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, Buffer.concat(buffers));
  console.log(`Đã xuất file audio đa giọng: ${outputPath} (${buffers.length} đoạn)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
