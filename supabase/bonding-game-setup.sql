-- ============================================================================
-- ALPHA EDUCATION — NINH BÌNH BONDING 2026
-- Dùng chung tài khoản nhân sự Supabase Alpha Academy (`public.profiles`, `public.is_staff()`),
-- nhưng KHÓA RIÊNG quyền Admin Bonding chỉ cho duy nhất: sangddfrankie@gmail.com
--
-- Cách chạy:
--   1. Mở Supabase Dashboard (rrszakviamgduqkxhckd) -> SQL Editor -> New query
--   2. Copy toàn bộ file này dán vào -> bấm Run
--   (An toàn chạy lại nhiều lần, không ảnh hưởng dữ liệu Portal / Training / BTVN)
-- ============================================================================

-- 0. Hàm kiểm tra Admin duy nhất của game Bonding (KHÔNG ảnh hưởng public.is_admin() của hệ thống khác)
create or replace function public.is_bonding_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'sangddfrankie@gmail.com';
$$;

-- 1. Bảng Cấu hình sự kiện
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
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Admins manage bonding config" on public.bonding_event_config;
create policy "Admins manage bonding config"
  on public.bonding_event_config for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

-- 2. Bảng Đội chơi & Điểm tích lũy (6 đội thật trộn chéo phòng & tổ — 34 nhân sự đi đủ ngày 26)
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
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Admins manage bonding teams" on public.bonding_teams;
create policy "Admins manage bonding teams"
  on public.bonding_teams for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

-- 3. Bảng Lưới 9 ô ảnh vị trí (giữ nguyên cấu trúc Ô số 8, ẩn tên địa điểm thật cho người chơi)
create table if not exists public.bonding_photo_spots (
  id integer primary key check (id between 1 and 9),
  title text not null,
  subtitle text not null default '',
  secret_location text not null default '',
  image_url text not null default '',
  points integer not null default 100,
  hint text not null default '',
  decoder_game jsonb,
  status text not null default 'open' check (status in ('locked', 'open', 'completed')),
  is_special_slot boolean not null default false,
  completed_by_teams jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.bonding_photo_spots add column if not exists secret_location text not null default '';
alter table public.bonding_photo_spots add column if not exists decoder_game jsonb;

alter table public.bonding_photo_spots enable row level security;

drop policy if exists "Staff read bonding photo spots" on public.bonding_photo_spots;
create policy "Staff read bonding photo spots"
  on public.bonding_photo_spots for select
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Admins manage bonding photo spots" on public.bonding_photo_spots;
create policy "Admins manage bonding photo spots"
  on public.bonding_photo_spots for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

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
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Admins manage bonding secret missions" on public.bonding_secret_missions;
create policy "Admins manage bonding secret missions"
  on public.bonding_secret_missions for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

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
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Admins manage grill prompts" on public.bonding_grill_prompts;
create policy "Admins manage grill prompts"
  on public.bonding_grill_prompts for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

-- 6. Bảng Nhật ký Nộp ảnh & Chấm điểm Gala
create table if not exists public.bonding_checkins (
  id uuid primary key default gen_random_uuid(),
  spot_id integer references public.bonding_photo_spots (id) on delete cascade,
  team_id text not null references public.bonding_teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  submitted_by_name text not null default '',
  photo_url text not null default '',
  note text not null default '',
  bonus_points integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.bonding_checkins add column if not exists photo_url text not null default '';
alter table public.bonding_checkins add column if not exists bonus_points integer not null default 0;

create index if not exists idx_bonding_checkins_team on public.bonding_checkins (team_id, created_at desc);

alter table public.bonding_checkins enable row level security;

drop policy if exists "Staff read bonding checkins" on public.bonding_checkins;
create policy "Staff read bonding checkins"
  on public.bonding_checkins for select
  using (public.is_staff() or public.is_bonding_admin());

drop policy if exists "Staff create own bonding checkins" on public.bonding_checkins;
create policy "Staff create own bonding checkins"
  on public.bonding_checkins for insert
  with check (auth.uid() = user_id and (public.is_staff() or public.is_bonding_admin()));

drop policy if exists "Admins manage bonding checkins" on public.bonding_checkins;
create policy "Admins manage bonding checkins"
  on public.bonding_checkins for all
  using (public.is_bonding_admin())
  with check (public.is_bonding_admin());

-- 6b. Supabase Storage Bucket cho ảnh nhân sự tự tải lên (tự động nén ~150KB/ảnh)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bonding-photos',
  'bonding-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880;

drop policy if exists "Staff upload bonding photos" on storage.objects;
create policy "Staff upload bonding photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'bonding-photos'
    and (public.is_staff() or public.is_bonding_admin())
  );

drop policy if exists "Public view bonding photos" on storage.objects;
create policy "Public view bonding photos"
  on storage.objects for select
  using (bucket_id = 'bonding-photos');

drop policy if exists "Admin delete bonding photos" on storage.objects;
create policy "Admin delete bonding photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'bonding-photos'
    and public.is_bonding_admin()
  );

-- 7. Cấp quyền cho role authenticated
grant select, insert, update, delete on table public.bonding_event_config to authenticated;
grant select, insert, update, delete on table public.bonding_teams to authenticated;
grant select, insert, update, delete on table public.bonding_photo_spots to authenticated;
grant select, insert, update, delete on table public.bonding_secret_missions to authenticated;
grant select, insert, update, delete on table public.bonding_grill_prompts to authenticated;
grant select, insert, update, delete on table public.bonding_checkins to authenticated;

-- 8. Dữ liệu khởi tạo thực tế từ bảng Chia phòng & Lịch trình Ninh Bình 25–27/12/2026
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

insert into public.bonding_teams (id, name, color_hex, score, members, sort_order) values
  ('team-1', 'Đội 1 · Phòng C101 + C103', '#2D4F3E', 0, '["Nguyễn Lê Mai Phương (C101 · TA NTL)", "Vũ Thị Vân Dung (C101 · TA NTL)", "Nguyễn Thị Vui (C103 · TA ML)", "Hoàng Thị Phương Thảo (C103 · TA ML)", "Lưu Thị Vân Anh (C103 · TA ML)"]'::jsonb, 1),
  ('team-2', 'Đội 2 · Phòng C102 + C201', '#3E6B56', 0, '["Đào Nhật Ánh (C102 · TA ML)", "Hồ Cẩm Tú (C102 · TA ML)", "Nguyễn Phương Thảo (C102 · TA ML)", "Đặng Ngọc Dũng (C201 · Toán ML)", "Trần Như Đức (C201 · TA ML)"]'::jsonb, 2),
  ('team-3', 'Đội 3 · Phòng C104 + C202', '#B46934', 0, '["Lê Ánh Duyên (C104 · TA ML)", "Nguyễn Thị Thúy Quỳnh (C104 · TA ML)", "Nguyễn Việt Quang (C202 · TA NTL)", "Nguyễn Hải Triều (C202 · TA NTL)", "Trần Nhật Thành (C202 · TA NTL)"]'::jsonb, 3),
  ('team-4', 'Đội 4 · Phòng C203 + A201', '#8A6B32', 0, '["Hoàng Thanh Thúy (C203 · Toán ML)", "Nguyễn Ngọc Tú Anh (C203 · Toán ML)", "Lê Thanh Thủy (C203 · Toán ML)", "Dương Thu Hương (A201 · TA ML)", "Bùi Lan Hương (A201 · TA ML)", "Hoàng Thị Như Quỳnh (A201 · TA ML)"]'::jsonb, 4),
  ('team-5', 'Đội 5 · Phòng C204 + A202', '#4B6B7A', 0, '["Hoàng Nguyên Hạnh (C204 · TA NTL)", "Lê Hoàng Khánh Ngọc (C204 · TA NTL)", "Nguyễn Bích Hạnh (C204 · TA NTL)", "Phạm Thị Ái Nhân (A202 · Toán ML)", "Đàm Thị Thùy Giang (A202 · TA ML)", "Lê Quỳnh Anh (A202 · TA ML)"]'::jsonb, 5),
  ('team-6', 'Đội 6 · Phòng C301 + A203 + B201', '#5C6F4E', 0, '["Đàm Thị Ngọc Anh (C301 · TA ML)", "Hoàng Thị Hằng Ngân (C301 · Toán ML)", "Nguyễn Thị Thanh Bình (A203 · TA ML)", "Trần Khánh Linh (A203 · TA ML)", "Nguyễn Thị Hải Anh (B201 · TA ML)", "Nguyễn Thị Thiên Trang (B201 · TA ML)"]'::jsonb, 6)
on conflict (id) do update set
  name = excluded.name,
  members = excluded.members,
  sort_order = excluded.sort_order;
