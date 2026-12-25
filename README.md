# Alpha Education — Ninh Bình Bonding 2026

Web app **Mobile-First** cho chương trình Bonding Ninh Bình (25–27/12/2026) của Alpha Education, sử dụng chung hệ thống đăng nhập và phân quyền **Supabase của Alpha Academy** (`public.profiles`, `public.is_staff()`, `public.is_admin()`).

## Tính năng chính
- **Phân quyền đồng bộ Alpha Academy Supabase:**
  - `admin` (BTC): Cộng/trừ điểm đội, duyệt check-in ảnh, đổi trạng thái 9 ô ảnh, mở/khóa nhiệm vụ ẩn, cập nhật link Zalo, xuất `data.json`.
  - `teacher` / `manager` (Nhân sự): Xem 9 ô ảnh, gửi check-in, xem nhiệm vụ ẩn đã mở, chơi `/grill-me`, tra cứu đội & bảng xếp hạng.
  - `parent` hoặc tài khoản chưa cấp quyền: Không được truy cập.
- **Lưới 3x3 Photo Scavenger Hunt:** 9 ô ảnh vị trí (giữ nguyên cấu trúc **Ô số 8 đặc biệt**), modal xem ảnh lớn, gợi ý chụp & nộp qua Zalo.
- **Nhiệm vụ ẩn (Secret Missions):** Thẻ khóa/mở theo khung giờ lịch trình 25–26/12.
- **Góc tương tác `/grill-me`:** Rút câu hỏi ngẫu nhiên theo bối cảnh (Trên xe / Lúc ăn uống / Sân khấu Gala).
- **Bảng xếp hạng & tìm đội trong 3 giây:** Tìm kiếm không dấu theo tên nhân sự hoặc cơ sở (`CS1`, `CS2`...).

## Kích hoạt đồng bộ dữ liệu trên Supabase Alpha Academy
Mở **Supabase Dashboard** (`rrszakviamgduqkxhckd`) → **SQL Editor** → chạy toàn bộ file [`supabase/bonding-game-setup.sql`](./supabase/bonding-game-setup.sql).
*(Nếu chưa chạy SQL, app tự động dùng dữ liệu từ `public/data.json` + localStorage mà không lỗi.)*

## Chạy local
```bash
npm install
npm run dev
```
