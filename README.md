<p align="left">
  <img src="./public/fluentis-logo.svg" alt="Fluentis — English Exam & Fluency Studio" height="72" />
</p>

# Fluentis — English Exam & Fluency Studio (Aptis ESOL · IELTS · VSTEP · TOEIC)

**Fluentis** (*Fluent + Polaris*) là nền tảng tự học phản xạ tiếng Anh và luyện thi đa chứng chỉ (**Aptis ESOL B2**, **VSTEP B2**, **IELTS Academic** và mở rộng không giới hạn sang TOEIC, PTE, Aptis Advanced C1...). Toàn bộ từ vựng, cụm nâng cấp B2, thống kê lỗi `G01–G11` và kho thẻ lặp lại ngắt quãng `ts-fsrs` được **kế thừa chung 100% giữa mọi kỳ thi**, kết hợp trực tiếp với **Antigravity** để tạo đề & chấm bài (**\$0 chi phí AI API**).

- Xem cẩm nang phương pháp & lộ trình 120 phút/ngày tại: **[HUONG_DAN_HOC_APTIS_B2.md](./HUONG_DAN_HOC_APTIS_B2.md)** (hoặc mở trực tiếp trên web tại `http://localhost:5173/huong-dan`)

---

## Tính năng chính

- **Giao diện cố định khung `100dvh` không cuộn trang**:
  - Theme mặc định **Warm Ivory Light** dịu mắt (có nút chuyển nhanh **Dark Mode**).
  - Tối ưu cho màn hình nhỏ như MacBook Air M1: thu gọn/ẩn menu trái (`[`), ẩn/mở Góc Gia Sư (`]`), chế độ **Tập trung (`F`)** chiếm 100% màn hình, và **kéo giãn độ rộng** trực tiếp bằng chuột ở mép 2 thanh bên.
- **Lịch học 3 buổi/ngày theo 3 cường độ** (`🔥 120p` · `⚡ 90p` · `🌱 Ngày bận 45p`) — chi tiết từng bước ở [HUONG_DAN_HOC_APTIS_B2.md](./HUONG_DAN_HOC_APTIS_B2.md):
  - **Sáng**: *Từ mới hôm nay* (10–15 từ B1–B2/ngày từ kho gói từ, gõ lại + FSRS) → Core (ngày lẻ: trắc nghiệm Grammar A/B/C hoặc nối từ 5-chọn-10) → Listening **mỗi ngày** (ngày lẻ luyện tập + chép chính tả, ngày chẵn chế độ thi 2 lượt).
  - **Chiều**: ngày lẻ Reading + Writing Part 1–3; ngày chẵn Writing Part 4 (2 email) + **viết lại bài đã chấm theo nhận xét**.
  - **Tối**: Speaking có **tiếng bíp, không thời gian chuẩn bị** cho Part 1–3 (Part 4: 60s) + Shadowing → quét sạch thẻ FSRS.
  - Video & tranh điểm chạm: **tuỳ chọn** (không còn trong lịch hằng ngày).
- **Ngày học tự chuyển theo lịch** (Ngày 1 = ngày bắt đầu lộ trình). Bấm `‹ ›` chỉ giữ tới hết hôm đó.
- **Không học thuộc đáp án**: mỗi màn tự mở **bài chưa làm** trước (bài gắn đúng ngày → bài cũ chưa làm → …); hết bài mới thì báo rõ. Màn Hôm nay có thẻ **Kho bài còn mới** + nút copy yêu cầu Antigravity **tạo bài cho 7 ngày tới**.
- **Số liệu trung thực**:
  - Phút học = **thời gian thao tác thật** (đồng hồ học tự dừng khi không thao tác quá 5 phút), không cộng theo số bước đã bấm.
  - Điểm ước tính chỉ cập nhật từ **lần làm đầu** của bài mới, trong điều kiện giống phòng thi (Listening chế độ thi; bài nhiều câu có trọng số cao hơn). Làm lại bài cũ chỉ để ôn.
  - Lỗi ngữ pháp **tự đánh dấu đã khắc phục** khi thẻ sửa lỗi nhớ vững ≥ 14 ngày (chấm "Quên" sẽ mở lại).
  - Chuỗi ngày học là chuỗi **liên tiếp** thật; Overdrive = vượt mục tiêu phút của cường độ đang chọn.
- **Writing**: kiểm tra **giọng văn Part 4** ngay khi gõ (viết tắt, "Hi", câu ra lệnh trong email trang trọng…), mã lỗi **G11 – Register**, chế độ **Viết lại theo nhận xét**.
- **Phòng thi chuẩn**: Core lấy bộ câu chưa làm; kết quả Core/Reading/Listening **được lưu thành lịch sử**; đề đã gặp không tính điểm; ô **nhập điểm đề thi thử chính thức** (British Council) để đo điểm nền thật.
- **Reading / Listening / Speaking**: ẩn dịch khi làm bài, highlight dẫn chứng sau khi nộp, giọng Neural UK/AU/US (`msedge-tts`), nghe 2 lượt, chép chính tả bắt lỗi âm đuôi, lịch sử thu âm & Shadowing B2.
- **Giải thích song ngữ thông minh**: Mặc định hiện bản **Tiếng Anh ngắn gọn** trước để luyện đọc, bấm **`Dịch sang VI`** khi cần xem chi tiết Tiếng Việt.
- **Sao lưu 1-click**: Tải file JSON toàn bộ tiến độ, lỗi sai và thẻ FSRS trực tiếp từ Dashboard.

---

## Công nghệ sử dụng

- **Frontend**: Vite 6, React 19, TypeScript, Tailwind CSS v4
- **Backend API**: Hono (`@hono/node-server` cho local, `hono/vercel` cho Serverless)
- **Database & ORM**: LibSQL / Turso (`@libsql/client`) + Drizzle ORM (local dùng file SQLite `./data/vstep.db`)
- **Spaced Repetition**: `ts-fsrs`
- **Text-to-Speech (TTS)**: `msedge-tts` (Edge Neural Voices US / UK / AU kèm cache RAM + disk)
- **Antigravity Bridge**: CLI `scripts/vstep.ts` + Workspace Skill `.agents/skills/vstep-coach/SKILL.md`

---

## Yêu cầu môi trường

- **Node.js** `>= 20` (đã kiểm tra trên `v24.18.0`)
- **pnpm** `>= 10` (hoặc npm)

---

## Hướng dẫn cài đặt & chạy ở máy cá nhân (Local)

### 1. Cài dependencies & tạo file cấu hình `.env`
```bash
cp .env.example .env
pnpm install
```

Mặc định `.env.example` đã cấu hình sẵn SQLite local tại `file:./data/vstep.db` và cổng API `3001`, không cần cài thêm database ngoài.

### 2. Khởi tạo dữ liệu mẫu VLU (Ngày 1–90, bài Đầu vào & đề mẫu 4 kỹ năng)
```bash
pnpm db:seed
```
*(Nếu muốn cập nhật lại các đề mẫu seed mà không xóa tiến độ đã học: `pnpm db:seed -- --force`)*

### 3. Chạy ứng dụng (Web + API song song)
```bash
pnpm dev
```
- Giao diện Web (Vite): `http://localhost:5173`
- API Server (Hono): `http://127.0.0.1:3001` (được Vite proxy sẵn qua `/api/*`)

### 4. Kiểm tra build Production
```bash
pnpm build
```

---

## Luồng làm việc cùng Antigravity

Trong khi mở dự án này ở Antigravity:
1. Mở web `http://localhost:5173`, làm bài **Đầu vào (15p)** hoặc nộp bài **Viết luận / Nói (Tối)**.
2. Quay sang khung chat Antigravity và nhắn tự nhiên:
   - `"Chấm bài đầu vào tôi vừa nộp"` hoặc `"Chấm bài vừa nộp"`
   - **Mỗi Chủ nhật**: bấm **`Copy yêu cầu tạo bài 7 ngày`** ở màn Hôm nay rồi dán vào chat (Antigravity tạo bài nghe/đọc/viết/nói, bộ Core và gói từ mới, gắn `dayNumber`).
   - Hoặc bấm nút **`Copy hỏi Antigravity`** ở Góc Gia Sư rồi `Cmd+V` vào chat.
3. Các lệnh CLI đồng bộ mà Antigravity sử dụng (có thể chạy tay để kiểm tra):
   ```bash
   pnpm vstep status                      # Kỳ thi đang active, ngày học, lỗi G01-G11, kho bài còn mới (contentStock)
   pnpm vstep exams                       # Xem tất cả kỳ thi trên Màn hình Tổng (Exam Hub)
   pnpm vstep switch-exam aptis           # Chuyển nhanh kỳ thi đang ôn (aptis | vstep | ielts | ...)
   pnpm vstep pending                     # Xem chi tiết bài nộp chờ chấm (kèm thang điểm kỳ thi)
   pnpm vstep push-exercise <file.json>   # Đẩy đề mới vào kỳ thi đang học
   pnpm vstep push-grade <file.json>      # Đẩy điểm chấm + CEFR + Diff + thẻ FSRS chung về web
   pnpm vstep add-review <file.json>      # Thêm 1 thẻ vào Kho Luyện Lại FSRS chung
   ```

---

## Phím tắt nhanh trên Web

| Phím | Tác dụng |
| :--- | :--- |
| `[` | Thu gọn / ẩn / mở thanh Menu trái |
| `]` | Ẩn / mở Góc Gia Sư Antigravity bên phải |
| `F` | Bật / thoát chế độ Tập trung (ẩn cả 2 thanh bên) |
| `R` | Làm mới đồng bộ dữ liệu từ server |
| `Space` | Lật thẻ Từ vựng / Thẻ Ôn lại · Phát/dừng băng Listening |
| `1` – `4` | Chọn đáp án trắc nghiệm (Reading/Listening) · Chấm độ nhớ FSRS |
| `←` / `→` | Chuyển câu hỏi trước / sau |

---

## Cấu trúc thư mục chính

```text
├── .agents/skills/vstep-coach/SKILL.md   # Quy trình gia sư VSTEP.90 cho Antigravity
├── api/index.ts                          # Entry point Vercel Serverless cho Hono API
├── scripts/
│   ├── seed.ts                           # Nạp dữ liệu mẫu VLU
│   ├── vstep.ts                          # CLI cầu nối Antigravity ↔ Web API
│   └── generate-dialogue.ts              # CLI xuất MP3 hội thoại đa giọng
├── server/
│   ├── app.ts                            # Khai báo Hono app & mount các route /api/*
│   ├── index.ts                          # Local Node server (:3001)
│   ├── db/                               # Drizzle schema, client LibSQL, init/migration, seedData,
│   │                                     # aptisContentPacks (gói 100 từ + 2 bộ Core), contentHelpers (bài chưa làm, kho từ)
│   └── routes/                           # dashboard, diagnostic, practice, listening, writing, speaking, review, tts, agent
├── src/
│   ├── App.tsx                           # AppShell, lịch học 3 buổi, đồng hồ học thật
│   ├── components/                       # dashboard, diagnostic, layout, practice, exam, common
│   └── lib/                              # api, audio, grammar G01-G11, exercisePicker, studyClock,
│                                         # registerCheck, coreGrammarBank, writingTemplates
└── DEPLOY.md                             # Hướng dẫn deploy miễn phí 0đ lên Vercel + Turso Cloud
```

---

## Deploy Online Miễn Phí (Laptop & Desktop dùng chung)

Xem hướng dẫn chi tiết 3 bước tại [DEPLOY.md](./DEPLOY.md) để deploy lên **Vercel Hobby + Turso Cloud (Free, bật là chạy ngay không ngủ đông)**.
