# Hướng Dẫn Deploy Miễn Phí & Bật Là Chạy Ngay (Vercel + Turso Cloud)

Bộ stack **Vite + Hono + Turso (LibSQL)** chạy **0 đồng/tháng**, bật trình duyệt lên là vào học ngay lập tức (`< 300ms`), **không ngủ đông / spin-down 50 giây như Render Free** và đồng bộ dữ liệu tự động giữa Laptop và Desktop.

---

## Bước 1: Tạo Database Turso Cloud (Miễn phí 5 GB, không ngủ đông)
Cài Turso CLI và tạo DB 1 lần duy nhất:

```bash
brew install tursodatabase/tap/turso
turso auth login
turso db create vstep90
turso db show vstep90 --url
turso db tokens create vstep90
```

Bạn sẽ nhận được 2 giá trị:
- `TURSO_DATABASE_URL` (dạng `libsql://vstep90-...turso.io`)
- `TURSO_AUTH_TOKEN`

---

## Bước 2: Deploy lên Vercel (1 lệnh duy nhất)
```bash
pnpm i -g vercel
vercel
```
Sau khi tạo project xong, khai báo 3 biến môi trường trên Vercel Dashboard (`Settings → Environment Variables`) hoặc CLI:
- `TURSO_DATABASE_URL` = URL từ Bước 1
- `TURSO_AUTH_TOKEN` = Token từ Bước 1
- `AGENT_SECRET` = Chuỗi bí mật bất kỳ (ví dụ `vstep-my-secret-2027`)

Sau đó deploy bản Production:
```bash
vercel --prod
```

---

## Bước 3: Trỏ Antigravity CLI sang Web Production
Cập nhật 2 dòng trong file `.env` ở máy bạn:
```env
VSTEP_API_URL=https://<ten-app-cua-ban>.vercel.app
AGENT_SECRET=vstep-my-secret-2027
```

Từ đó về sau, dù bạn học trên Desktop hay Laptop, chỉ cần vào phiên chat Antigravity gõ **`"Chấm bài vừa nộp"`** hoặc **`"Tạo đề ngày mới"`** là mọi dữ liệu, giọng đọc Neural và điểm số đều đồng bộ thẳng lên web cloud!
