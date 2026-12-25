import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Leaf, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { signInDemo, signInStaff } from '../services/authService';
import type { StaffProfile, StaffRole } from '../types/game';

interface LoginScreenProps {
  onSuccess: (profile: StaffProfile, isDemo: boolean) => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const profile = await signInStaff(email, password);
      onSuccess(profile, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập không thành công.');
    } finally {
      setLoading(false);
    }
  }

  function handleDemo(role: StaffRole) {
    const profile = signInDemo(role);
    onSuccess(profile, true);
  }

  return (
    <div className="min-h-dvh bg-[#FAF8F4] flex flex-col justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle Ninh Bình limestone & mist backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full bg-[#2D4F3E]/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#C88A3B]/15 blur-3xl"
      />

      <div className="w-full max-w-md mx-auto relative z-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2D4F3E]/10 text-[#2D4F3E] text-xs font-semibold tracking-wide mb-3">
            <Leaf className="w-3.5 h-3.5" />
            ALPHA EDUCATION · NINH BÌNH 2026
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E3329] tracking-tight">
            Ninh Bình Bonding Game
          </h1>
          <p className="text-sm text-[#5A6B62] mt-1.5">
            Đăng nhập bằng tài khoản nhân sự <strong className="text-[#2D4F3E]">Alpha Academy</strong>
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-[#E6E0D5] p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="block text-xs font-semibold text-[#3C4F46] mb-1.5">
                Email nhân sự Alpha Academy
              </label>
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten.ban@alphaacademyhn.edu.vn"
                className="w-full rounded-2xl border border-[#DDD6C9] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F2D27] placeholder:text-[#98A39D] focus:outline-none focus:ring-2 focus:ring-[#2D4F3E]/30 focus:border-[#2D4F3E]"
              />
            </div>

            <div>
              <label htmlFor="staff-password" className="block text-xs font-semibold text-[#3C4F46] mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu Supabase Alpha"
                  className="w-full rounded-2xl border border-[#DDD6C9] bg-[#FCFBF8] px-4 py-3 pr-11 text-sm text-[#1F2D27] placeholder:text-[#98A39D] focus:outline-none focus:ring-2 focus:ring-[#2D4F3E]/30 focus:border-[#2D4F3E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#6E7D75] hover:text-[#2D4F3E]"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FDF2EE] border border-[#F2C7B8] px-3.5 py-2.5 text-xs text-[#9E3B1E]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !isSupabaseConfigured}
              className="w-full rounded-2xl bg-[#2D4F3E] hover:bg-[#233E30] active:scale-[0.99] disabled:opacity-60 text-white font-semibold py-3.5 text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {loading ? 'Đang xác thực...' : 'Đăng nhập bằng tài khoản Alpha'}
            </button>
          </form>

          {/* Role mapping info */}
          <div className="mt-5 pt-4 border-t border-[#EFEAE0] text-xs text-[#5E6E66] space-y-1.5">
            <p className="font-semibold text-[#2D4F3E] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Phân quyền tự động từ Supabase Alpha Academy:
            </p>
            <ul className="space-y-1 pl-5 list-disc">
              <li>
                <strong>Admin (BTC):</strong> Chấm điểm đội, duyệt check-in, mở khóa nhiệm vụ ẩn & cấu hình game.
              </li>
              <li>
                <strong>Giáo viên / Quản lý:</strong> Xem 9 ô ảnh, gửi check-in, săn nhiệm vụ ẩn & chơi{' '}
                <code className="text-[11px] bg-[#F3EFE6] px-1 rounded">/grill-me</code>.
              </li>
            </ul>
          </div>
        </div>

        {/* Demo preview mode */}
        <div className="mt-4 bg-white/80 backdrop-blur rounded-2xl border border-[#E6E0D5] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7A5B2E] mb-2.5">
            <Sparkles className="w-3.5 h-3.5" />
            Xem nhanh giao diện (Chế độ Demo không cần mật khẩu)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleDemo('teacher')}
              className="rounded-xl border border-[#D8D1C4] bg-[#FAF8F4] hover:bg-[#F2EDE3] px-3 py-2.5 text-xs font-semibold text-[#2D4F3E] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Vai Nhân sự
            </button>
            <button
              type="button"
              onClick={() => handleDemo('admin')}
              className="rounded-xl border border-[#E2C9A2] bg-[#FDF6EA] hover:bg-[#F8EAD2] px-3 py-2.5 text-xs font-semibold text-[#8A5A19] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Vai Admin BTC
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
