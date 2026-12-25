# Alpha Education — Ninh Bình Bonding 2026

> Kiểm thử (dùng Supabase giả, không chạm dữ liệu thật): `npm test` (nhiều người cùng nộp/chấm) và `npm run test:e2e` (trình duyệt thật, cần cài Google Chrome).

Web app **Mobile-First** cho chương trình Bonding Ninh Bình (25–27/12/2026) của Alpha Education, sử dụng chung hệ thống đăng nhập và phân quyền **Supabase của Alpha Academy** (`public.profiles`, `public.is_staff()`, `public.is_admin()`).

## Tính năng chính
- **Phân quyền đồng bộ Alpha Academy Supabase:**
  - Admin BTC (`sangdd.frankie@gmail.com`): chấm ảnh tại Gala, cộng/trừ điểm đội, đổi trạng thái 9 ô, xuất `data.json`.
  - `admin` / `manager` / `teacher` (Nhân sự): giải mã 9 tọa độ, nộp ảnh đội, xem bảng xếp hạng.
  - `parent` hoặc tài khoản chưa cấp quyền: không được truy cập.
- **Lưới 3x3 Photo Scavenger Hunt:** ảnh được nén trên máy rồi tải thẳng lên Supabase Storage.
- **Bảng xếp hạng & tìm đội:** tìm không dấu theo tên hoặc tổ.

## Kích hoạt đồng bộ dữ liệu trên Supabase Alpha Academy
Mở **Supabase Dashboard** (`rrszakviamgduqkxhckd`) → **SQL Editor** → chạy toàn bộ file [`supabase/bonding-game-setup.sql`](./supabase/bonding-game-setup.sql).
*(Chế độ xem thử dùng `public/data.json` + localStorage, không gửi gì lên máy chủ. Đăng nhập thật mà không tải được dữ liệu thì app báo lỗi và cho thử lại.)*

## Chạy local
```bash
npm install
npm run dev
```
