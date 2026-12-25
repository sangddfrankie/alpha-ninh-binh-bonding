import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Flame,
  Gift,
  Leaf,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AdminDrawer } from './components/AdminDrawer';
import { CountdownBanner } from './components/CountdownBanner';
import { GrillMeSection } from './components/GrillMeSection';
import { LeaderboardSection } from './components/LeaderboardSection';
import { LoginScreen } from './components/LoginScreen';
import { PhotoGridSection } from './components/PhotoGridSection';
import { SecretMissionsSection } from './components/SecretMissionsSection';
import { getCurrentStaff, signOutStaff } from './services/authService';
import {
  approveCheckin,
  loadGameData,
  submitSpotCheckin,
  toggleMissionUnlock,
  updatePhotoSpotStatus,
  updateTeamScore,
  updateZaloUrl,
} from './services/gameRepository';
import type { CheckinItem, GameData, PhotoSpotStatus, StaffProfile } from './types/game';

const RULES = [
  {
    icon: '👥',
    title: 'Ghép đội theo phòng',
    desc: '6 đội ghép nguyên phòng — tìm tên hoặc số phòng của bạn trong 3 giây.',
  },
  {
    icon: '📸',
    title: 'Tự chụp & tải ảnh lên web',
    desc: 'Chọn ô ảnh, giải mã tọa độ và tải thẳng ảnh đội lên — web tự nén siêu nhẹ.',
  },
  {
    icon: '🔐',
    title: 'Mở nhiệm vụ ẩn',
    desc: 'Bất ngờ mở khóa theo khung giờ 25–26/12 để bứt tốc điểm đội.',
  },
  {
    icon: '✨',
    title: 'Tổng kết Gala 26/12',
    desc: 'Chốt điểm & trao quà vui, trà sữa, đặc sản Ninh Bình tại đêm Gala.',
  },
];

export default function App() {
  const [user, setUser] = useState<StaffProfile | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [gameData, setGameData] = useState<GameData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('photo-grid');

  useEffect(() => {
    let active = true;
    getCurrentStaff()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setIsDemo(Boolean(profile?.id.startsWith('demo-')));
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchAll = useCallback(async (demoFlag: boolean) => {
    setLoadingData(true);
    try {
      const data = await loadGameData(demoFlag);
      setGameData(data);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchAll(isDemo);
    }
  }, [user, isDemo, fetchAll]);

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
      <div className="min-h-dvh bg-[#FAF8F4] flex items-center justify-center text-sm text-[#4E6459]">
        Đang tải dữ liệu Ninh Bình Bonding 2026...
      </div>
    );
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
              className="w-8 h-8 rounded-xl border border-[#E2DBD0] bg-white text-[#4E6057] hover:text-[#2D4F3E] flex items-center justify-center cursor-pointer"
              title="Làm mới điểm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="relative px-2.5 h-8 rounded-xl bg-[#FDF3E3] border border-[#E6CFA8] text-[#8A5A19] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>BTC</span>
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
              className="w-8 h-8 rounded-xl border border-[#E2DBD0] bg-white text-[#6E7D75] hover:text-[#9E3B1E] flex items-center justify-center cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-8">
        {/* Hero & Countdown */}
        <CountdownBanner event={gameData.event} onJumpTo={handleJumpTo} />

        {/* Short Rules Grid (4 concise cards) */}
        <section>
          <div className="grid grid-cols-2 gap-2.5">
            {RULES.map((rule) => (
              <div
                key={rule.title}
                className="rounded-2xl bg-white border border-[#E8E2D7] p-3.5 shadow-2xs"
              >
                <div className="text-lg mb-1">{rule.icon}</div>
                <div className="text-xs font-extrabold text-[#1E3329]">{rule.title}</div>
                <p className="text-[11px] text-[#5E6E66] mt-0.5 leading-snug">{rule.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3x3 Photo Scavenger Hunt Grid */}
        <PhotoGridSection
          spots={gameData.photoGrid}
          teams={gameData.teams}
          checkins={gameData.checkins}
          dataSource={gameData.source}
          user={user}
          onSubmitCheckin={async (spotId, teamId, photoUrl, note) => {
            const next = await submitSpotCheckin(gameData, user, spotId, teamId, photoUrl, note);
            setGameData(next);
          }}
          onAdminChangeStatus={async (spotId: number, status: PhotoSpotStatus) => {
            const next = await updatePhotoSpotStatus(gameData, spotId, status);
            setGameData(next);
          }}
        />

        {/* Secret Missions */}
        <SecretMissionsSection
          missions={gameData.secretMissions}
          user={user}
          onAdminToggleUnlock={async (missionId, unlocked) => {
            const next = await toggleMissionUnlock(gameData, missionId, unlocked);
            setGameData(next);
          }}
        />

        {/* /grill-me Interactive Corner */}
        <GrillMeSection prompts={gameData.grillMePrompts} />

        {/* Leaderboard & Teams */}
        <LeaderboardSection
          teams={gameData.teams}
          lateArrivals={gameData.lateArrivals}
          user={user}
          onAdminUpdateScore={async (teamId, delta) => {
            const next = await updateTeamScore(gameData, teamId, delta);
            setGameData(next);
          }}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
          Alpha Education · Ninh Bình Bonding 2026 · Đồng bộ phân quyền Supabase Alpha Academy
        </footer>
      </main>

      {/* Bottom Sticky Mobile Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E0D5] safe-bottom">
        <div className="max-w-2xl mx-auto grid grid-cols-5 px-1 pt-1.5">
          {[
            { id: 'photo-grid', label: '9 Ô Ảnh', icon: Camera },
            { id: 'secret-missions', label: 'Ẩn Số', icon: Sparkles },
            { id: 'grill-me', label: 'Grill Me', icon: Flame },
            { id: 'leaderboard', label: 'Xếp Hạng', icon: Trophy },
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
                <span className="text-[10px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Admin BTC Drawer */}
      <AdminDrawer
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        data={gameData}
        onApproveCheckin={async (checkin: CheckinItem, approve: boolean, bonusPoints = 0) => {
          const next = await approveCheckin(gameData, checkin, approve, bonusPoints);
          setGameData(next);
        }}
        onUpdateZaloUrl={async (url: string) => {
          const next = await updateZaloUrl(gameData, url);
          setGameData(next);
        }}
        onReload={() => fetchAll(isDemo)}
      />
    </div>
  );
}
