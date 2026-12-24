# Fluentis — Tự Học Aptis ESOL General B2 (MongoDB · Chấm Bài Trong Chat)

Ứng dụng tự học **Aptis ESOL General mục tiêu B2 (Hội đồng Anh)** theo nhịp **từ 30 phút/ngày** (`30p` / `60p` / `90p`), lưu dữ liệu bằng **MongoDB** và chấm Writing / Speaking trực tiếp ngay trong phiên chat Gemini (không cần API key ngoài).

---

## Bắt đầu nhanh trong 3 bước

### 1. Kết nối MongoDB
- **Cách 1 — MongoDB cục bộ (Docker):**
  ```bash
  docker compose up -d
  ```
- **Cách 2 — MongoDB Atlas (miễn phí):**
  Mở file `.env` và dán chuỗi kết nối vào dòng `MONGODB_URI=mongodb+srv://...`

### 2. Nạp kho bài Aptis B2 & chạy web
```bash
pnpm install
pnpm db:seed
pnpm dev
```
Mở trình duyệt tại **`http://localhost:5173`**.

### 3. Tự học hằng ngày & Chấm bài
1. Vào màn **`Hôm nay`** → chọn quỹ thời gian (`30p` / `60p` / `90p`) → bấm **`Bắt đầu học ngay`**.
2. Khi làm **Viết** hoặc **Nói**, làm xong bấm nút **`Chấm bài`** (bài sẽ lưu vào MongoDB).
3. Quay lại phiên chat Gemini này và nhắn **`"Chấm bài vừa nộp"`** — mình sẽ đọc bài từ MongoDB, chấm chuẩn British Council Aptis B2 (0–50 + CEFR), chỉ lỗi `G01–G11`, viết bài mẫu B2 rồi **lưu thẳng kết quả về web**.

Xem hướng dẫn chiến thuật thi Aptis B2 tại [HUONG_DAN_HOC_APTIS_B2.md](./HUONG_DAN_HOC_APTIS_B2.md).

---

## Lệnh hữu ích

```bash
docker compose up -d   # Bật MongoDB cục bộ (cổng 27017)
pnpm db:seed           # Nạp / đồng bộ 43 bài Aptis B2 lên MongoDB
pnpm dev               # Chạy đồng thời Web (5173) và API (3001)
pnpm build             # Kiểm tra TypeScript và build production
```
