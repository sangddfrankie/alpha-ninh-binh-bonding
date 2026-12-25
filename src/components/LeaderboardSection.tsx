import { useMemo, useState } from 'react';
import { Award, Clock, Minus, Plus, Search, ShieldCheck, Trophy, Users, X } from 'lucide-react';
import type { LateArrivalMember, StaffProfile, Team } from '../types/game';

interface LeaderboardSectionProps {
  teams: Team[];
  lateArrivals: LateArrivalMember[];
  user: StaffProfile;
  onAdminUpdateScore: (teamId: string, delta: number) => Promise<void>;
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function LeaderboardSection({
  teams,
  lateArrivals,
  user,
  onAdminUpdateScore,
}: LeaderboardSectionProps) {
  const [query, setQuery] = useState('');
  const [busyTeamId, setBusyTeamId] = useState<string | null>(null);

  const sortedTeams = useMemo(
    () => [...teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    [teams]
  );

  const normQuery = normalizeVietnamese(query.trim());

  const matchedTeams = useMemo(() => {
    if (!normQuery) return sortedTeams;
    return sortedTeams.filter(
      (team) =>
        normalizeVietnamese(team.name).includes(normQuery) ||
        team.members.some((m) => normalizeVietnamese(m).includes(normQuery))
    );
  }, [sortedTeams, normQuery]);

  const matchedLateArrivals = useMemo(() => {
    if (!normQuery) return lateArrivals;
    return lateArrivals.filter(
      (m) =>
        normalizeVietnamese(m.name).includes(normQuery) ||
        normalizeVietnamese(m.department).includes(normQuery)
    );
  }, [lateArrivals, normQuery]);

  async function handleScore(teamId: string, delta: number) {
    setBusyTeamId(teamId);
    try {
      await onAdminUpdateScore(teamId, delta);
    } finally {
      setBusyTeamId(null);
    }
  }

  return (
    <section id="leaderboard" className="scroll-mt-20">
      <div className="flex items-end justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
            Teams & Leaderboard
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#C88A3B]" />
            Bảng Xếp Hạng & Danh Sách Đội
          </h2>
        </div>
        <span className="text-xs font-semibold text-[#4E6459] bg-[#ECE7DC] px-2.5 py-1 rounded-full">
          {teams.length} đội · {teams.reduce((sum, t) => sum + t.members.length, 0)} thành viên
        </span>
      </div>

      {/* 3-second Quick Search */}
      <div className="relative mb-4">
        <Search className="w-4 h-4 text-[#6E7D75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm tên bạn hoặc tổ (vd: Nhật Ánh, TA NTL, Toán ML)..."
          className="w-full rounded-2xl border border-[#DFD8CC] bg-white pl-10 pr-10 py-3 text-sm text-[#1F2D27] placeholder:text-[#8E9B94] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#2D4F3E]/25 focus:border-[#2D4F3E]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7B8A82] hover:text-[#1E3329] cursor-pointer"
            aria-label="Xóa tìm kiếm"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Top 3 Compact Podium (when not searching) */}
      {!normQuery && sortedTeams.length >= 3 && sortedTeams[0].score > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[1, 0, 2].map((rankIdx) => {
            const team = sortedTeams[rankIdx];
            const isFirst = rankIdx === 0;
            const medal = rankIdx === 0 ? '🥇' : rankIdx === 1 ? '🥈' : '🥉';
            return (
              <div
                key={team.id}
                className={`rounded-2xl p-3 text-center border flex flex-col justify-between ${
                  isFirst
                    ? 'bg-gradient-to-b from-[#FDF5E4] to-white border-[#E4C38A] shadow-sm -mt-1.5'
                    : 'bg-white border-[#E8E2D7] mt-1.5'
                }`}
              >
                <div className="text-xl leading-none mb-1">{medal}</div>
                <div className="text-xs font-bold text-[#1E3329] line-clamp-2 leading-tight">
                  {team.name}
                </div>
                <div className="mt-2 text-sm font-extrabold text-[#2D4F3E] tabular-nums">
                  {team.score} <span className="text-[10px] font-semibold text-[#6E7D75]">đ</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Teams List */}
      <div className="space-y-3">
        {matchedTeams.length === 0 && matchedLateArrivals.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E8E2D7] p-6 text-center text-sm text-[#6E7D75]">
            Không tìm thấy nhân sự hoặc đội nào khớp với “{query}”.
          </div>
        ) : (
          matchedTeams.map((team) => {
            const rank = sortedTeams.findIndex((t) => t.id === team.id) + 1;
            return (
              <div
                key={team.id}
                className="rounded-2xl bg-white border border-[#E6E0D5] p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: team.colorHex || '#2D4F3E' }}
                    >
                      #{rank}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#1E3329] truncate">{team.name}</h3>
                      <div className="text-[11px] text-[#6B7A72] flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {team.members.length} thành viên · Ghép theo phòng
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-[#2D4F3E] tabular-nums leading-none">
                        {team.score}
                      </div>
                      <div className="text-[10px] text-[#6E7D75] font-medium">điểm</div>
                    </div>

                    {user.role === 'admin' && (
                      <div className="flex items-center gap-1 pl-2 border-l border-[#EFEAE0]">
                        <button
                          type="button"
                          disabled={busyTeamId === team.id}
                          onClick={() => handleScore(team.id, -50)}
                          className="w-7 h-7 rounded-lg bg-[#F5EFE6] hover:bg-[#EAE1D2] text-[#7A5B2E] flex items-center justify-center cursor-pointer disabled:opacity-50"
                          title="-50 điểm"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyTeamId === team.id}
                          onClick={() => handleScore(team.id, 50)}
                          className="w-7 h-7 rounded-lg bg-[#2D4F3E] hover:bg-[#223D2F] text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                          title="+50 điểm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Members with department tags */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {team.members.map((member) => {
                    const isMatch = normQuery && normalizeVietnamese(member).includes(normQuery);
                    return (
                      <span
                        key={member}
                        className={`text-[11px] px-2.5 py-1 rounded-full transition ${
                          isMatch
                            ? 'bg-[#D98E3A] text-white font-bold shadow-xs'
                            : 'bg-[#F5F2EB] text-[#394A42] font-medium'
                        }`}
                      >
                        {member}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Late Arrivals (Excluded from daytime scavenger hunt, joining Gala!) */}
      {matchedLateArrivals.length > 0 && (
        <div className="mt-4 rounded-2xl bg-[#F5F1E9] border border-[#E5DDD0] p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-extrabold text-[#4E4639] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#B46934]" />
              Thành viên lên sau (Không tham gia săn ảnh ban ngày · Hội ngộ đêm Gala)
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#6B5F4E]">
              {matchedLateArrivals.length} người
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {matchedLateArrivals.map((m) => {
              const label = `${m.name} (${m.department})`;
              const isMatch = normQuery && normalizeVietnamese(label).includes(normQuery);
              return (
                <span
                  key={m.name}
                  className={`text-[11px] px-2.5 py-1 rounded-full ${
                    isMatch
                      ? 'bg-[#D98E3A] text-white font-bold'
                      : 'bg-white/90 text-[#4E5A54] border border-[#E5DDD0]'
                  }`}
                >
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* BTC Admin note */}
      <div className="mt-3 rounded-2xl bg-white/70 border border-[#E8E2D7] px-3.5 py-2.5 text-[11px] text-[#5E6E66] flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2D4F3E]" />
          <strong>Trọng tài & Quản trị BTC:</strong> Đặng Đình Sáng (Toán ML)
        </span>
        {user.role === 'admin' && (
          <span className="text-[#9C611F] font-semibold flex items-center gap-1">
            <Award className="w-3 h-3" /> Chế độ Admin
          </span>
        )}
      </div>
    </section>
  );
}
