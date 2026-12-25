-- ============================================================================
-- ALPHA EDUCATION — NINH BÌNH BONDING 2026
-- Sử dụng chung hệ thống tài khoản & phân quyền Supabase của Alpha Academy:
--   - public.profiles (role: 'admin' | 'manager' | 'teacher' | 'parent')
--   - public.is_staff() -> admin, manager, teacher
--   - public.is_admin() -> admin (BTC quản trị điểm, mở khóa nhiệm vụ, sửa ô ảnh)
--
-- Cách chạy:
--   1. Mở Supabase Dashboard (rrszakviamgduqkxhckd) -> SQL Editor -> New query
--   2. Copy toàn bộ file này dán vào -> bấm Run
--   (An toàn chạy nhiều lần, không ảnh hưởng dữ liệu Portal / Training / BTVN)
-- ============================================================================

-- 1. Bảng Cấu hình sự kiện (single row key = 'ninh_binh_2026')
create table if not exists public.bonding_event_config (
  event_key text primary key default 'ninh_binh_2026',
  title text not null default 'Alpha Education Bonding — Ninh Bình 2026',
  date_range text not null default '25–27/12/2026',
  gala_time timestamptz not null default '2026-12-26T19:00:00+07:00',
  zalo_group_url text not null default 'https://zalo.me/g/alpha-ninh-binh-2026',
  budget_note text not null default 'Dưới 1.000.000 VNĐ (quà vui, trà sữa, đặc sản Ninh Bình, giải tinh thần)',
  updated_at timestamptz not null default now()
);

alter table public.bonding_event_config enable row level security;

drop policy if exists "Staff read bonding config" on public.bonding_event_config;
create policy "Staff read bonding config"
  on public.bonding_event_config for select
  using (public.is_staff());

drop policy if exists "Admins manage bonding config" on public.bonding_event_config;
create policy "Admins manage bonding config"
  on public.bonding_event_config for all
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Bảng Đội chơi & Điểm tích lũy
create table if not exists public.bonding_teams (
  id text primary key,
  name text not null,
  color_hex text not null default '#2D4F3E',
  score integer not null default 0,
  members jsonb not null default '[]'::jsonb,
  sort_order integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.bonding_teams enable row level security;

drop policy if exists "Staff read bonding teams" on public.bonding_teams;
create policy "Staff read bonding teams"
  on public.bonding_teams for select
  using (public.is_staff());

drop policy if exists "Admins manage bonding teams" on public.bonding_teams;
create policy "Admins manage bonding teams"
  on public.bonding_teams for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Bảng Lưới 9 ô ảnh vị trí (Photo Scavenger Hunt — giữ nguyên cấu trúc Ô số 8)
create table if not exists public.bonding_photo_spots (
  id integer primary key check (id between 1 and 9),
  title text not null,
  subtitle text not null default '',
  image_url text not null default '',
  points integer not null default 100,
  hint text not null default '',
  status text not null default 'open' check (status in ('locked', 'open', 'completed')),
  is_special_slot boolean not null default false,
  completed_by_teams jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.bonding_photo_spots enable row level security;

drop policy if exists "Staff read bonding photo spots" on public.bonding_photo_spots;
create policy "Staff read bonding photo spots"
  on public.bonding_photo_spots for select
  using (public.is_staff());

drop policy if exists "Admins manage bonding photo spots" on public.bonding_photo_spots;
create policy "Admins manage bonding photo spots"
  on public.bonding_photo_spots for all
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Bảng Nhiệm vụ ẩn (Secret Missions)
create table if not exists public.bonding_secret_missions (
  id text primary key,
  title text not null,
  description text not null default '',
  points integer not null default 150,
  unlocked boolean not null default false,
  unlock_time text not null default '',
  target_scope text not null default 'Toàn đội',
  sort_order integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.bonding_secret_missions enable row level security;

drop policy if exists "Staff read bonding secret missions" on public.bonding_secret_missions;
create policy "Staff read bonding secret missions"
  on public.bonding_secret_missions for select
  using (public.is_staff());

drop policy if exists "Admins manage bonding secret missions" on public.bonding_secret_missions;
create policy "Admins manage bonding secret missions"
  on public.bonding_secret_missions for all
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Bảng Câu hỏi tương tác /grill-me
create table if not exists public.bonding_grill_prompts (
  id text primary key,
  prompt text not null,
  category text not null default 'general' check (category in ('bus', 'meal', 'gala', 'general')),
  is_active boolean not null default true,
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

alter table public.bonding_grill_prompts enable row level security;

drop policy if exists "Staff read grill prompts" on public.bonding_grill_prompts;
create policy "Staff read grill prompts"
  on public.bonding_grill_prompts for select
  using (public.is_staff());

drop policy if exists "Admins manage grill prompts" on public.bonding_grill_prompts;
create policy "Admins manage grill prompts"
  on public.bonding_grill_prompts for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Bảng Nhật ký Check-in / Nộp bài nhanh của nhân sự (Staff tự gửi check-in cho đội, Admin duyệt)
create table if not exists public.bonding_checkins (
  id uuid primary key default gen_random_uuid(),
  spot_id integer references public.bonding_photo_spots (id) on delete cascade,
  team_id text not null references public.bonding_teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  submitted_by_name text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_bonding_checkins_team on public.bonding_checkins (team_id, created_at desc);

alter table public.bonding_checkins enable row level security;

drop policy if exists "Staff read bonding checkins" on public.bonding_checkins;
create policy "Staff read bonding checkins"
  on public.bonding_checkins for select
  using (public.is_staff());

drop policy if exists "Staff create own bonding checkins" on public.bonding_checkins;
create policy "Staff create own bonding checkins"
  on public.bonding_checkins for insert
  with check (auth.uid() = user_id and public.is_staff());

drop policy if exists "Admins manage bonding checkins" on public.bonding_checkins;
create policy "Admins manage bonding checkins"
  on public.bonding_checkins for all
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Cấp quyền cho role authenticated (RLS kiểm soát chi tiết theo is_staff / is_admin)
grant select, insert, update, delete on table public.bonding_event_config to authenticated;
grant select, insert, update, delete on table public.bonding_teams to authenticated;
grant select, insert, update, delete on table public.bonding_photo_spots to authenticated;
grant select, insert, update, delete on table public.bonding_secret_missions to authenticated;
grant select, insert, update, delete on table public.bonding_grill_prompts to authenticated;
grant select, insert, update, delete on table public.bonding_checkins to authenticated;

-- 8. Dữ liệu khởi tạo mặc định (an toàn chạy lại nhiều lần)
insert into public.bonding_event_config (event_key, title, date_range, gala_time, zalo_group_url, budget_note)
values (
  'ninh_binh_2026',
  'Alpha Education Bonding — Ninh Bình 2026',
  '25–27/12/2026',
  '2026-12-26T19:00:00+07:00',
  'https://zalo.me/g/alpha-ninh-binh-2026',
  'Dưới 1.000.000 VNĐ (quà vui, trà sữa, đặc sản Ninh Bình, giải tinh thần)'
)
on conflict (event_key) do nothing;

insert into public.bonding_photo_spots (id, title, subtitle, image_url, points, hint, status, is_special_slot) values
  (1, 'Ô 1 · Cổng chào Di sản', 'Điểm hẹn đầu hành trình', './images/spot-1.svg', 100, 'Cả đội tạo dáng chữ A (Alpha) thật đều trước cổng chào.', 'open', false),
  (2, 'Ô 2 · Bến thuyền Tràng An', 'Sông nước núi đá vôi', './images/spot-2.svg', 100, 'Chụp ảnh góc nghiêng nghệ thuật có bóng núi phản chiếu mặt nước.', 'open', false),
  (3, 'Ô 3 · Con đường đá cổ', 'Sắc xanh cố đô', './images/spot-3.svg', 100, 'Tái hiện dáng đi "catwalk" đồng bộ của ít nhất 5 thành viên.', 'open', false),
  (4, 'Ô 4 · Góc cầu gỗ ven hồ', 'Ánh sáng chiều dịu nhẹ', './images/spot-4.svg', 100, 'Cả đội xếp theo thứ tự chiều cao tăng dần nhìn về phía núi.', 'open', false),
  (5, 'Ô 5 · Đỉnh Hang Múa', 'Góc nhìn toàn cảnh Tam Cốc', './images/spot-5.svg', 120, 'Ảnh toàn đội giơ cao 1 vật mang màu xanh Alpha trên điểm cao.', 'open', false),
  (6, 'Ô 6 · Quán trà & đặc sản', 'Hương vị Ninh Bình', './images/spot-6.svg', 100, 'Chụp ảnh "review" món đặc sản địa phương với biểu cảm bất ngờ nhất.', 'open', false),
  (7, 'Ô 7 · Khu vườn homestay', 'Không gian nghỉ dưỡng', './images/spot-7.svg', 100, 'Tạo 1 khung hình tạp chí (editorial) với ánh nắng tự nhiên.', 'locked', false),
  (8, 'Ô 8 · Điểm Chốt Đặc Biệt', 'Giữ nguyên theo cấu trúc BTC', './images/spot-8.svg', 150, 'Ô số 8 đặc biệt đã chốt — ảnh toàn đội đủ 100% thành viên + slogan đội.', 'open', true),
  (9, 'Ô 9 · Khoảnh khắc Hoàng hôn', 'Chốt hạ trước đêm Gala', './images/spot-9.svg', 120, 'Chụp silhouette (ngược sáng) hoặc khoảnh khắc cười tự nhiên nhất.', 'locked', false)
on conflict (id) do nothing;

insert into public.bonding_secret_missions (id, title, description, points, unlocked, unlock_time, target_scope, sort_order) values
  ('m1', 'Nhiệm vụ ẩn #1 · Bắt trọn nụ cười chéo cơ sở', 'Chụp 1 bức ảnh candid (chụp lén tự nhiên, dễ thương) có ít nhất 2 thành viên khác cơ sở đang cười rạng rỡ và gửi kèm lời khen lên nhóm Zalo.', 150, true, '25/12 · 14:00', 'Toàn đội', 1),
  ('m2', 'Nhiệm vụ ẩn #2 · Thước phim 15 giây Ninh Bình', 'Quay 1 clip ngắn 15 giây (dọc 9:16) giới thiệu đội theo phong cách nhẹ nhàng, thẩm mỹ — không dùng nhạc ồn ào.', 200, false, '26/12 · 09:00', 'Toàn đội', 2),
  ('m3', 'Nhiệm vụ ẩn #3 · Mật thư đêm Gala', 'Sẽ được mở khóa trước giờ G 2 tiếng để chuẩn bị màn chào sân bất ngờ trên sân khấu Gala 26/12.', 250, false, '26/12 · 17:00', 'Đại diện + Toàn đội', 3)
on conflict (id) do nothing;

insert into public.bonding_grill_prompts (id, prompt, category, sort_order) values
  ('g1', 'Nếu phải chọn 1 người trong đội đi lạc ở Ninh Bình cùng, bạn chọn ai và vì sao?', 'bus', 1),
  ('g2', 'Bí mật "dở khóc dở cười" nhất khi đi làm ở Alpha Education mà ít ai biết?', 'meal', 2),
  ('g3', 'Ai trong đội nhìn có vẻ trầm tính nhất nhưng thực ra là "trùm cuối" văn nghệ?', 'gala', 3),
  ('g4', 'Một câu nói cửa miệng ở cơ sở bạn mà cơ sở khác nghe là nhận ra ngay?', 'bus', 4),
  ('g5', 'Nếu đội mình mở một quán trà sữa ở Ninh Bình, ai làm thu ngân, ai pha chế và ai... uống hết lợi nhuận?', 'meal', 5),
  ('g6', 'Khoảnh khắc nào ở Alpha khiến bạn thấy tự hào hoặc ấm lòng nhất trong năm 2026?', 'gala', 6),
  ('g7', 'Đặt biệt danh 3 chữ thật kêu cho người ngồi ngay bên trái bạn lúc này!', 'bus', 7),
  ('g8', 'Nếu được đổi vai làm công việc của 1 đồng nghiệp khác cơ sở trong 1 ngày, bạn chọn ai?', 'meal', 8)
on conflict (id) do nothing;

insert into public.bonding_teams (id, name, color_hex, score, members, sort_order) values
  ('team-1', 'Đội 1 · Tràng An Xanh', '#2D4F3E', 250, '["Nguyễn Minh Anh (CS1)", "Trần Quốc Bảo (CS2)", "Lê Thu Hà (CS3)", "Phạm Đức Huy (CS1)", "Hoàng Mai Linh (CS2)", "Vũ Ngọc Thảo (CS4)"]'::jsonb, 1),
  ('team-2', 'Đội 2 · Tam Cốc Chill', '#3E6B56', 200, '["Đỗ Gia Khánh (CS1)", "Nguyễn Thảo Vy (CS2)", "Bùi Tuấn Kiệt (CS3)", "Trịnh Lan Phương (CS4)", "Ngô Quang Minh (CS1)", "Đặng Khánh Linh (CS2)"]'::jsonb, 2),
  ('team-3', 'Đội 3 · Hang Múa Peak', '#B46934', 150, '["Phan Hải Đăng (CS2)", "Lý Minh Thư (CS1)", "Dương Anh Tú (CS3)", "Tạ Quỳnh Anh (CS4)", "Võ Hoàng Nam (CS1)", "Chu Bảo Ngọc (CS3)"]'::jsonb, 3),
  ('team-4', 'Đội 4 · Cố Đô Hoa Lư', '#8A6B32', 150, '["Mai Phương Thảo (CS1)", "Lương Văn Đức (CS2)", "Nguyễn Khánh Chi (CS3)", "Trần Nhật Minh (CS4)", "Đinh Thùy Dương (CS2)", "Hà Trung Hiếu (CS1)"]'::jsonb, 4),
  ('team-5', 'Đội 5 · Vân Long Mây', '#4B6B7A', 100, '["Cao Thùy Trang (CS3)", "Nguyễn Hữu Phúc (CS1)", "Lê Bảo Trâm (CS2)", "Phạm Gia Huy (CS4)", "Tô Minh Châu (CS1)", "Bạch Quốc Anh (CS3)"]'::jsonb, 5),
  ('team-6', 'Đội 6 · Cúc Phương Vibe', '#5C6F4E', 100, '["Đoàn Ngọc Diệp (CS2)", "Trần Hoàng Long (CS1)", "Nguyễn Phương Linh (CS4)", "Vũ Thanh Tùng (CS3)", "Kiều Anh Thư (CS1)", "Lâm Gia Bảo (CS2)"]'::jsonb, 6)
on conflict (id) do nothing;
