import { Hono } from "hono";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { db } from "../db/client";
import { exercises } from "../db/schema";
import { seedDatabaseIfEmpty } from "../db/seedData";

const router = new Hono();

const VOICE_MAP: Record<string, { female: string; male: string }> = {
  US: { female: "en-US-AriaNeural", male: "en-US-AndrewNeural" },
  UK: { female: "en-GB-SoniaNeural", male: "en-GB-RyanNeural" },
  AU: { female: "en-AU-NatashaNeural", male: "en-AU-WilliamNeural" },
};

// Bộ nhớ cache nhẹ trong RAM + disk cache local (Vercel dùng /tmp)
const memoryCache = new Map<string, Uint8Array>();
const CACHE_DIR =
  process.env.VERCEL === "1"
    ? "/tmp/vstep-tts-cache"
    : path.resolve(process.cwd(), "data", "audio-cache");

function ensureCacheDir() {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch {
    /* ignore */
  }
}

export function resolveVoice(accent?: string | null, gender?: string | null): string {
  const acc = (accent || "US").toUpperCase();
  const group = VOICE_MAP[acc] ?? VOICE_MAP.US;
  return gender === "male" ? group.male : group.female;
}

export async function synthesizeMp3Buffer(
  text: string,
  voiceName: string,
  rate = "0%"
): Promise<Uint8Array> {
  const hash = crypto
    .createHash("sha1")
    .update(`${voiceName}:${rate}:${text}`)
    .digest("hex");

  const memHit = memoryCache.get(hash);
  if (memHit) return memHit;

  ensureCacheDir();
  const diskPath = path.join(CACHE_DIR, `${hash}.mp3`);
  try {
    if (fs.existsSync(diskPath)) {
      const data = new Uint8Array(fs.readFileSync(diskPath));
      memoryCache.set(hash, data);
      return data;
    }
  } catch {
    /* ignore */
  }

  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    const bytes = new Uint8Array(buf);

    if (memoryCache.size > 120) {
      const firstKey = memoryCache.keys().next().value;
      if (firstKey) memoryCache.delete(firstKey);
    }
    memoryCache.set(hash, bytes);

    try {
      fs.writeFileSync(diskPath, buf);
    } catch {
      /* ignore */
    }
    return bytes;
  } finally {
    tts.close();
  }
}

function concatUint8Arrays(arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.byteLength;
  }
  return out;
}

// 1. Sinh giọng Neural cho bất kỳ từ/cụm/câu nào (dùng cho Vocab Flashcards, Reading, Shadowing)
router.get("/tts", async (c) => {
  const text = (c.req.query("text") || "").trim();
  if (!text || text.length > 1200) {
    return c.json({ error: "Text không hợp lệ (1–1200 ký tự)" }, 400);
  }

  const accent = c.req.query("accent") || "US";
  const gender = c.req.query("gender") || "female";
  const rate = c.req.query("rate") || "0%";
  const voice = resolveVoice(accent, gender);

  try {
    const mp3 = await synthesizeMp3Buffer(text, voice, rate);
    return new Response(Buffer.from(mp3), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    return c.json(
      { error: "Không thể tạo giọng đọc Neural TTS", detail: String(err) },
      502
    );
  }
});

// 2. Sinh audio cả bài Listening (kể cả hội thoại đa giọng US/UK/AU) HOẶC đúng 1 câu (?segment=idx)
router.get("/tts/exercise/:id", async (c) => {
  await seedDatabaseIfEmpty();
  const id = c.req.param("id");
  const segQuery = c.req.query("segment");
  const rate = c.req.query("rate") || "0%";

  const [ex] = await db.select().from(exercises).where(eq(exercises.id, id));
  if (!ex) {
    return c.json({ error: "Không tìm thấy bài Listening" }, 404);
  }

  let content: {
    segments?: Array<{
      speaker?: string;
      accent?: string;
      gender?: string;
      textEn: string;
    }>;
  } = {};
  try {
    content = JSON.parse(ex.contentJson);
  } catch {
    return c.json({ error: "Dữ liệu bài Listening lỗi JSON" }, 500);
  }

  const segments = content.segments ?? [];
  if (segments.length === 0) {
    return c.json({ error: "Bài Listening chưa có segments" }, 400);
  }

  try {
    // Phát riêng 1 câu (dùng cho Sentence Replay & Nghe chép Dictation)
    if (segQuery !== undefined) {
      const idx = Number(segQuery);
      const seg = segments[idx];
      if (!seg) return c.json({ error: "Không tìm thấy đoạn thoại" }, 404);
      const voice = resolveVoice(seg.accent ?? ex.accent, seg.gender);
      const mp3 = await synthesizeMp3Buffer(seg.textEn, voice, rate);
      return new Response(Buffer.from(mp3), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    // Ghép toàn bộ các lượt thoại đa giọng thành 1 file MP3 liền mạch (cùng chuẩn 24kHz 48kbps mono)
    const parts: Uint8Array[] = [];
    for (const seg of segments) {
      const voice = resolveVoice(seg.accent ?? ex.accent, seg.gender);
      const chunk = await synthesizeMp3Buffer(seg.textEn, voice, rate);
      parts.push(chunk);
    }

    const fullMp3 = concatUint8Arrays(parts);
    return new Response(Buffer.from(fullMp3), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    return c.json(
      { error: "Lỗi tổng hợp audio Listening", detail: String(err) },
      502
    );
  }
});

export default router;
