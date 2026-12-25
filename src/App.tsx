import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Gift,
  MonitorPlay,
  Leaf,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { AdminDrawer } from './components/AdminDrawer';
import { GalaShow } from './components/GalaShow';
import { CountdownBanner } from './components/CountdownBanner';
import { LeaderboardSection } from './components/LeaderboardSection';
import { LoginScreen } from './components/LoginScreen';
import { PhotoGridSection } from './components/PhotoGridSection';
import { getCurrentStaff, signOutStaff } from './services/authService';
import {
  approveCheckin,
  loadGameData,
  revertCheckin,
  submitSpotCheckin,
  updatePhotoSpotStatus,
  updateTeamScore,
} from './services/gameRepository';
import { supabase } from './lib/supabase';
import type { CheckinItem, GameData, PhotoSpotStatus, StaffProfile } from './types/game';

const RULES = [
  {
    icon: '👥',
    title: 'Ghép đội theo phòng',
    desc: '6 đội ghép nguyên phòng — tìm tên hoặc số phòng của bạn trong 3 giây.',
  },
  {
    icon: '📸',
    title: 'Giải mã & tải ảnh lên web',
    desc: 'Quan sát 9 ảnh bí ẩn, tự tìm vị trí chụp và tải trực tiếp ảnh đội lên web.',
  },
  {
    icon: '✨',
    title: 'Chấm điểm & trao giải Gala',
    desc: 'Tối 26/12 Admin chiếu ảnh đối chiếu, chốt điểm & trao quà ngay trên sân khấu.',
  },
];

export default function App() {
  const [user, setUser] = useState<StaffProfile | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [gameData, setGameData] = useState<GameData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const fetchSeq = useRef(0);
  const [activeNav, setActiveNav] = useState('photo-grid');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    getCurrentStaff()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setIsDemo(Boolean(profile?.id.startsWith('demo-')));
      })
      .catch(() => {
        if (active) setSessionError('Mạng yếu, chưa kiểm tra được phiên đăng nhập.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchAll = useCallback(async (demoFlag: boolean) => {
    const seq = ++fetchSeq.current;
    setLoadingData(true);
    setLoadError('');
    try {
      const data = await loadGameData(demoFlag);
      // Bỏ kết quả cũ về muộn để không ghi đè số liệu mới.
      if (seq === fetchSeq.current) setGameData(data);
    } catch (err) {
      if (seq === fetchSeq.current) {
        setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu.');
      }
    } finally {
      if (seq === fetchSeq.current) setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchAll(isDemo);
    }
  }, [user, isDemo, fetchAll]);

  // Tự cập nhật bài nộp & điểm: mỗi 30 giây và khi mở lại điện thoại.
  useEffect(() => {
    if (!user || isDemo) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void fetchAll(false);
    };
    const id = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user, isDemo, fetchAll]);

  // Phiên hết hạn thì quay về màn đăng nhập thay vì nộp ảnh bị lỗi khó hiểu.
  useEffect(() => {
    if (!supabase || isDemo) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setGameData(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [isDemo]);

  // Thanh điều hướng dưới sáng đúng mục đang xem khi vuốt tay.
  const hasData = gameData !== null;
  useEffect(() => {
    if (!hasData) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActiveNav(entry.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    for (const id of ['photo-grid', 'leaderboard', 'prizes']) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [hasData]);

  function handleJumpTo(id: string) {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function handleSignOut() {
    await signOutStaff();
    setUser(null);
    setGameData(null);
    setAdminOpen(false);
  }

  if (authLoading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] flex items-center justify-center text-sm text-[#4E6459]">
        Đang kiểm tra phiên đăng nhập Alpha Academy...
      </div>
    );
  }

  if (sessionError && !user) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-[#4E6459]">
        {sessionError}
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-[#2D4F3E] text-white font-semibold px-4 py-2 cursor-pointer"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSuccess={(profile, demoFlag) => {
          setUser(profile);
          setIsDemo(demoFlag);
        }}
      />
    );
  }

  if (!gameData) {
    return (
      <div className="min-h-dvh bg-[#FAF8F4] flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-[#4E6459]">
        {loadError || 'Đang tải dữ liệu Ninh Bình Bonding 2026...'}
        {loadError && (
          <button
            type="button"
            onClick={() => void fetchAll(isDemo)}
            className="rounded-xl bg-[#2D4F3E] text-white font-semibold px-4 py-2 cursor-pointer"
          >
            Thử lại
          </button>
        )}
      </div>
    );
  }

  /** Thao tác admin: báo lỗi rõ ràng và luôn tải lại số liệu mới nhất từ máy chủ. */
  async function runAdminAction(action: () => Promise<GameData>) {
    try {
      setGameData(await action());
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Thao tác không thành công.');
    } finally {
      await fetchAll(isDemo);
    }
  }

  async function handleGrade(checkin: CheckinItem, approve: boolean, bonusPoints = 0) {
    if (!gameData) return;
    // Lỗi được nơi gọi hiển thị; luôn tải lại để thấy số liệu mới nhất.
    try {
      setGameData(await approveCheckin(gameData, checkin, approve, bonusPoints));
    } finally {
      await fetchAll(isDemo);
    }
  }

  async function handleRevert(checkin: CheckinItem) {
    if (!gameData) return;
    const team = gameData.teams.find((t) => t.id === checkin.teamId)?.name || checkin.teamId;
    const question = `Chấm lại bài của ${team} ở ô #${checkin.spotId}? Điểm đã cộng cho bài này sẽ bị trừ.`;
    if (!window.confirm(question)) return;
    await runAdminAction(() => revertCheckin(gameData, checkin));
  }

  const pendingCount = gameData.checkins.filter((c) => c.status === 'pending').length;

  return (
    <div className="min-h-dvh bg-[#FAF8F4] text-[#1F2D27] pb-24">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/90 backdrop-blur-md border-b border-[#E9E3D8]">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#2D4F3E] text-white flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#1E3329] truncate">
                Alpha Ninh Bình 2026
              </div>
              <div className="text-[10px] text-[#66766E] truncate">
                {user.fullName} · {user.role === 'admin' ? 'Admin BTC' : 'Nhân sự'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchAll(isDemo)}
              disabled={loadingData}
              className="w-9 h-9 rounded-xl border border-[#E2DBD0] bg-white text-[#4E6057] hover:text-[#2D4F3E] flex items-center justify-center cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowOpen(true)}
                className="hidden sm:flex px-2.5 h-9 rounded-xl bg-[#2D4F3E] text-white text-xs font-bold items-center gap-1 cursor-pointer"
                title="Trình chiếu đêm Gala"
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                <span>Trình chiếu</span>
              </button>
            )}

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="relative px-2.5 h-9 rounded-xl bg-[#FDF3E3] border border-[#E6CFA8] text-[#8A5A19] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Chấm Gala</span>
                {pendingCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#D97736] text-white text-[10px]">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-9 h-9 rounded-xl border border-[#E2DBD0] bg-white text-[#6E7D75] hover:text-[#9E3B1E] flex items-center justify-center cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-8">
        {(loadError || gameData.source === 'local') && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FDF2EE] border border-[#F2C7B8] px-3.5 py-2.5 text-xs font-semibold text-[#9E3B1E]"
          >
            {loadError || 'Chế độ xem thử: ảnh và điểm chỉ lưu trên máy này, BTC không nhận được.'}
          </div>
        )}

        {/* Hero & Countdown */}
        <CountdownBanner event={gameData.event} onJumpTo={handleJumpTo} />

        {/* Short Rules Grid (3 concise cards) */}
        <section>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {RULES.map((rule) => (
              <div
                key={rule.title}
                className="rounded-2xl bg-white border border-[#E8E2D7] p-3.5 shadow-2xs flex sm:block items-start gap-3"
              >
                <div className="text-xl sm:mb-1 shrink-0">{rule.icon}</div>
                <div>
                  <div className="text-xs font-extrabold text-[#1E3329]">{rule.title}</div>
                  <p className="text-[11px] text-[#5E6E66] mt-0.5 leading-snug">{rule.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3x3 Mystery Photo Scavenger Hunt Grid */}
        <PhotoGridSection
          spots={gameData.photoGrid}
          teams={gameData.teams}
          checkins={gameData.checkins}
          dataSource={gameData.source}
          user={user}
          onSubmitCheckin={async (spotId, teamId, photoUrl, note) => {
            const next = await submitSpotCheckin(gameData, user, spotId, teamId, photoUrl, note);
            // Ghép bài mới vào dữ liệu hiện tại (có thể đã được làm mới trong lúc tải ảnh).
            const added = next.checkins[0];
            setGameData((current) =>
              current && next.source === 'supabase'
                ? { ...current, checkins: [added, ...current.checkins.filter((c) => c.id !== added.id)] }
                : next
            );
          }}
          onAdminChangeStatus={(spotId: number, status: PhotoSpotStatus) =>
            runAdminAction(() => updatePhotoSpotStatus(gameData, spotId, status))
          }
        />

        {/* Leaderboard & Teams */}
        <LeaderboardSection
          teams={gameData.teams}
          lateArrivals={gameData.lateArrivals}
          user={user}
          onAdminUpdateScore={(teamId, delta) =>
            runAdminAction(() => updateTeamScore(gameData, teamId, delta))
          }
        />

        {/* Prizes (< 1,000,000 VND) */}
        <section id="prizes" className="scroll-mt-20">
          <div className="mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
              Gala Awards
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#C88A3B]" />
              Cơ Cấu Giải Thưởng
            </h2>
            <p className="text-xs text-[#5E6E66] mt-0.5">{gameData.event.budgetNote}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {gameData.prizes.map((prize) => (
              <div
                key={prize.id}
                className="rounded-2xl bg-white border border-[#E8E2D7] p-4 shadow-2xs"
              >
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FDF3E3] text-[#9C611F] mb-1.5">
                  {prize.badge}
                </span>
                <h3 className="text-sm font-extrabold text-[#1E3329]">{prize.name}</h3>
                <p className="text-xs text-[#5E6E66] mt-1 leading-relaxed">{prize.reward}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="pt-2 pb-4 text-center text-[11px] text-[#7D8C84]">
          Alpha Education · Ninh Bình Bonding 2026 · Tự vận hành qua Supabase Alpha Academy
        </footer>
      </main>

      {/* Bottom Sticky Mobile Navigation (3 clean tabs) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E0D5] safe-bottom">
        <div className="max-w-2xl mx-auto grid grid-cols-3 px-2 pt-1.5">
          {[
            { id: 'photo-grid', label: '9 Ô Ảnh Bí Ẩn', icon: Camera },
            { id: 'leaderboard', label: 'Đội & Xếp Hạng', icon: Trophy },
            { id: 'prizes', label: 'Giải Thưởng', icon: Gift },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJumpTo(item.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl transition cursor-pointer ${
                  active ? 'text-[#2D4F3E] font-bold' : 'text-[#73827A] font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 mb-0.5 ${active ? 'scale-110' : ''}`} />
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Admin BTC Gala Review Drawer */}
      <AdminDrawer
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        data={gameData}
        onApproveCheckin={handleGrade}
        onRevertCheckin={handleRevert}
        onReload={() => fetchAll(isDemo)}
      />

      {showOpen && user.role === 'admin' && (
        <GalaShow
          data={gameData}
          onClose={() => setShowOpen(false)}
          onGrade={handleGrade}
          onRevert={handleRevert}
        />
      )}
    </div>
  );
}
