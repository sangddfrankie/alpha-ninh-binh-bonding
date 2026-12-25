import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RawProfileRole, StaffProfile, StaffRole } from '../types/game';

const DEMO_SESSION_KEY = 'alpha_bonding_demo_staff_v1';

/**
 * Phân quyền đồng bộ hoàn toàn với Alpha Academy Supabase (`public.profiles.role`):
 * - `admin` -> Toàn quyền BTC (chấm điểm, mở khóa nhiệm vụ, sửa ô ảnh, duyệt check-in)
 * - `manager` | `teacher` -> Quyền Nhân sự tham gia game
 * - `parent` hoặc khác -> Không phải nhân sự, từ chối truy cập
 */
export function toStaffRole(role: unknown): StaffRole | null {
  if (role === 'admin') return 'admin';
  if (role === 'teacher' || role === 'manager') return 'teacher';
  return null;
}

function toRawRole(role: unknown): RawProfileRole {
  if (role === 'admin' || role === 'manager' || role === 'teacher' || role === 'parent') {
    return role;
  }
  return 'parent';
}

export const DEMO_ACCOUNTS: Record<StaffRole, StaffProfile> = {
  teacher: {
    id: 'demo-teacher',
    email: 'teacher@alphaacademyhn.edu.vn',
    fullName: 'Nhân sự Alpha (Xem thử)',
    role: 'teacher',
    rawRole: 'teacher',
  },
  admin: {
    id: 'demo-admin',
    email: 'admin@alphaacademyhn.edu.vn',
    fullName: 'BTC Admin Alpha (Xem thử)',
    role: 'admin',
    rawRole: 'admin',
  },
};

export async function getCurrentStaff(): Promise<StaffProfile | null> {
  try {
    const demoRaw = localStorage.getItem(DEMO_SESSION_KEY);
    if (demoRaw) {
      return JSON.parse(demoRaw) as StaffProfile;
    }
  } catch {
    // ignore storage errors
  }

  if (!isSupabaseConfigured || !supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', session.user.id)
    .maybeSingle();

  const staffRole = toStaffRole(profile?.role);
  if (!staffRole) return null;

  return {
    id: String(profile?.id || session.user.id),
    email: String(profile?.email || session.user.email || ''),
    fullName: String(profile?.full_name || session.user.email?.split('@')[0] || 'Nhân sự Alpha'),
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

  // Clear demo session if any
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

export function signInDemo(role: StaffRole): StaffProfile {
  const profile = DEMO_ACCOUNTS[role];
  try {
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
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
