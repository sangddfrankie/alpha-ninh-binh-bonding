-- Hai lớp bảo vệ ở phía máy chủ (chạy một lần trong SQL Editor, không xoá dữ liệu nào).
-- 1. Mỗi đội chỉ có một bài được chấm ĐÚNG ở mỗi ô, kể cả khi hai máy admin bấm cùng lúc.
create unique index if not exists bonding_checkins_one_approved
  on public.bonding_checkins (team_id, spot_id) where status = 'approved';

-- 2. Ô đã khoá thì máy chủ từ chối bài nộp mới.
drop policy if exists "Staff create own bonding checkins" on public.bonding_checkins;
create policy "Staff create own bonding checkins"
  on public.bonding_checkins for insert
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and bonus_points = 0
    and (public.is_staff() or public.is_bonding_admin())
    and exists (
      select 1 from public.bonding_photo_spots s
      where s.id = spot_id and s.status <> 'locked'
    )
  );
