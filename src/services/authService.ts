import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RawProfileRole, StaffProfile, StaffRole } from '../types/game';

const DEMO_SESSION_KEY = 'alpha_bonding_demo_staff_v1';

/**
 * Tài khoản Admin duy nhất có toàn quyền xem đáp án địa điểm, nhiệm vụ ẩn & quản trị game Bonding.
 */
export const BONDING_ADMIN_EMAIL = 'sangdd.frankie@gmail.com';

/**
 * Phân quyền đồng bộ từ Supabase Alpha Academy (`public.profiles.role`),
 * nhưng chỉ duy nhất `sangdd.frankie@gmail.com` có quyền `admin` trong game Bonding.
 * - `sangdd.frankie@gmail.com` -> 'admin' (Toàn quyền BTC)
 * - Các tài khoản staff khác (`admin` | `manager` | `teacher` trên Alpha Academy) -> 'teacher' (Nhân sự chơi game)
 * - `parent` hoặc chưa cấp quyền -> null (Từ chối truy cập)
 */
export function resolveBondingRole(email: string, profileRole: unknown): StaffRole | null {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === BONDING_ADMIN_EMAIL) {
    return 'admin';
  }
  if (profileRole === 'admin' || profileRole === 'manager' || profileRole === 'teacher') {
    return 'teacher';
  }
  return null;
}

function toRawRole(role: unknown): RawProfileRole {
  if (role === 'admin' || role === 'manager' || role === 'teacher' || role === 'parent') {
    return role;
  }
  return 'parent';
}

export const DEMO_STAFF_PROFILE: StaffProfile = {
  id: 'demo-teacher',
  email: 'teacher@alphaacademyhn.edu.vn',
  fullName: 'Nhân sự Alpha (Xem thử)',
  role: 'teacher',
  rawRole: 'teacher',
};

export async function getCurrentStaff(): Promise<StaffProfile | null> {
  try {
    const demoRaw = localStorage.getItem(DEMO_SESSION_KEY);
    if (demoRaw) {
      const parsed = JSON.parse(demoRaw) as StaffProfile;
      // Bảo vệ: phiên demo không bao giờ được mang quyền admin
      return { ...parsed, role: 'teacher' };
    }
  } catch {
    // ignore storage errors
  }

  if (!isSupabaseConfigured || !supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profileError) throw new Error('Không tải được hồ sơ, hãy thử lại.');

  const resolvedEmail = String(profile?.email || session.user.email || '');
  const staffRole = resolveBondingRole(resolvedEmail, profile?.role);
  if (!staffRole) return null;

  return {
    id: String(profile?.id || session.user.id),
    email: resolvedEmail,
    fullName: String(profile?.full_name || resolvedEmail.split('@')[0] || 'Nhân sự Alpha'),
    role: staffRole,
    rawRole: toRawRole(profile?.role),
  };
}

export async function signInStaff(email: string, password: string): Promise<StaffProfile> {
  const cleanEmail = email.trim();
  const cleanPassword = password.trim();

  if (!cleanEmail || !cleanPassword) {
    throw new Error('Vui lòng nhập đầy đủ Email và Mật khẩu tài khoản Alpha Academy.');
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase. Bạn có thể dùng chế độ Xem thử bên dưới.');
  }

  try {
    localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // ignore
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  });

  if (error) {
    const msg = error.message || '';
    if (/invalid login credentials/i.test(msg)) {
      throw new Error('Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.');
    }
    if (/email not confirmed/i.test(msg)) {
      throw new Error('Email chưa được xác nhận trên Supabase. Vui lòng liên hệ Quản trị viên.');
    }
    throw new Error(`Đăng nhập thất bại: ${msg}`);
  }

  const staff = await getCurrentStaff();
  if (!staff) {
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error(
      'Tài khoản này chưa được cấp quyền Nhân sự (teacher/manager/admin) trên hệ thống Alpha Academy.'
    );
  }

  return staff;
}

export function signInDemoStaff(): StaffProfile {
  try {
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(DEMO_STAFF_PROFILE));
  } catch {
    // ignore
  }
  return DEMO_STAFF_PROFILE;
}

export async function signOutStaff(): Promise<void> {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // ignore
  }
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut({ scope: 'local' });
  }
}
