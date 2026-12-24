# Hướng Dẫn Deploy Miễn Phí (Vercel + MongoDB Atlas)

Bộ stack **Vite + Hono + MongoDB Atlas (M0 Free)** chạy miễn phí và đồng bộ dữ liệu giữa mọi thiết bị.

---

## Bước 1: Tạo Database MongoDB Atlas (Miễn phí M0)
1. Truy cập https://www.mongodb.com/atlas và tạo Cluster **M0 Free**.
2. Tạo user database và bật **Network Access → Allow Access from Anywhere (`0.0.0.0/0`)**.
3. Chọn **Connect → Drivers (Node.js)** để lấy chuỗi `MONGODB_URI`:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/fluentis?retryWrites=true&w=majority
   ```

---

## Bước 2: Deploy lên Vercel
```bash
pnpm i -g vercel
vercel
```
Khai báo biến môi trường trong **Vercel Dashboard → Settings → Environment Variables**:
- `MONGODB_URI` = chuỗi kết nối từ Bước 1
- `MONGODB_DB_NAME` = `fluentis`

Sau đó deploy production:
```bash
vercel --prod
```
