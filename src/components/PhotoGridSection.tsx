import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Lock,
  Send,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { PhotoSpot, PhotoSpotStatus, StaffProfile, Team } from '../types/game';

interface PhotoGridSectionProps {
  spots: PhotoSpot[];
  teams: Team[];
  zaloGroupUrl: string;
  user: StaffProfile;
  onSubmitCheckin: (spotId: number, teamId: string, note: string) => Promise<void>;
  onAdminChangeStatus: (spotId: number, status: PhotoSpotStatus) => Promise<void>;
}

const STATUS_META: Record<PhotoSpotStatus, { label: string; badgeClass: string }> = {
  locked: { label: 'Chưa mở', badgeClass: 'bg-black/60 text-white/90' },
  open: { label: 'Đang mở', badgeClass: 'bg-[#2D4F3E]/90 text-white' },
  completed: { label: 'Hoàn thành', badgeClass: 'bg-[#C88A3B] text-white' },
};

export function PhotoGridSection({
  spots,
  teams,
  zaloGroupUrl,
  user,
  onSubmitCheckin,
  onAdminChangeStatus,
}: PhotoGridSectionProps) {
  const [selectedSpotId, setSelectedSpotId] = useState<number | null>(null);
  const [teamId, setTeamId] = useState<string>(teams[0]?.id || 'team-1');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const selectedSpot = spots.find((s) => s.id === selectedSpotId) || null;
  const openCount = spots.filter((s) => s.status !== 'locked').length;

  async function handleCheckin() {
    if (!selectedSpot) return;
    setSubmitting(true);
    setFeedback('');
    try {
      await onSubmitCheckin(selectedSpot.id, teamId, note);
      setNote('');
      setFeedback('Đã gửi check-in! Nhớ gửi ảnh thật vào nhóm Zalo để BTC cộng điểm nhé.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Có lỗi khi gửi check-in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="photo-grid" className="scroll-mt-20">
      <div className="flex items-end justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
            Photo Scavenger Hunt
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#2D4F3E]" />
            Lưới 9 Ô Ảnh Vị Trí
          </h2>
        </div>
        <span className="text-xs font-semibold text-[#4E6459] bg-[#ECE7DC] px-2.5 py-1 rounded-full">
          {openCount}/9 đang mở
        </span>
      </div>

      <p className="text-xs text-[#5E6E66] mb-3.5">
        Nhấn từng ô để xem ảnh mẫu, gợi ý chụp và gửi check-in cho đội.{' '}
        <span className="font-semibold text-[#9C611F]">★ Ô số 8 là ô đặc biệt giữ nguyên cấu trúc BTC.</span>
      </p>

      {/* 3x3 Balanced Grid */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {spots.map((spot) => {
          const isSpecial8 = spot.id === 8 || spot.isSpecialSlot;
          const isLocked = spot.status === 'locked';
          const meta = STATUS_META[spot.status];

          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => {
                setSelectedSpotId(spot.id);
                setFeedback('');
              }}
              className={`group relative aspect-square rounded-2xl overflow-hidden text-left shadow-sm transition active:scale-[0.97] cursor-pointer ${
                isSpecial8
                  ? 'ring-2 ring-[#D98E3A] ring-offset-2 ring-offset-[#FAF8F4]'
                  : 'border border-[#E2DBD0]'
              }`}
            >
              <img
                src={spot.imageUrl}
                alt={spot.title}
                loading="lazy"
                className={`w-full h-full object-cover transition duration-300 group-hover:scale-105 ${
                  isLocked ? 'grayscale opacity-70' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

              {/* Top badges */}
              <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-extrabold ${
                    isSpecial8 ? 'bg-[#D98E3A] text-white' : 'bg-white/90 text-[#1E3329]'
                  }`}
                >
                  {isSpecial8 && <Star className="w-2.5 h-2.5 fill-current" />}#{spot.id}
                </span>

                <span className={`px-1.5 py-0.5 rounded-lg text-[9px] font-semibold ${meta.badgeClass}`}>
                  {isLocked ? (
                    <Lock className="w-2.5 h-2.5 inline" />
                  ) : spot.status === 'completed' ? (
                    <CheckCircle2 className="w-2.5 h-2.5 inline" />
                  ) : (
                    `+${spot.points}`
                  )}
                </span>
              </div>

              {/* Bottom title */}
              <div className="absolute bottom-1.5 left-1.5 right-1.5">
                <div className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2">
                  {spot.title.replace(/^Ô\s*\d+\s*·\s*/i, '')}
                </div>
                {spot.completedByTeams.length > 0 && (
                  <div className="text-[9px] text-[#F4DFB6] font-medium mt-0.5">
                    {spot.completedByTeams.length} đội đã xong
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Spot Detail Modal */}
      {selectedSpot && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedSpotId(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Large preview image */}
            <div className="relative aspect-[4/3] bg-[#1E3329] shrink-0">
              <img
                src={selectedSpot.imageUrl}
                alt={selectedSpot.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedSpotId(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full bg-[#D98E3A] text-white text-xs font-bold shadow">
                  +{selectedSpot.points} điểm
                </span>
                {(selectedSpot.id === 8 || selectedSpot.isSpecialSlot) && (
                  <span className="px-2.5 py-1 rounded-full bg-white text-[#8A5A19] text-xs font-bold shadow flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Ô số 8 · Giữ nguyên
                  </span>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#1E3329]">{selectedSpot.title}</h3>
                {selectedSpot.subtitle && (
                  <p className="text-xs text-[#6B7A72] mt-0.5">{selectedSpot.subtitle}</p>
                )}
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-[#E8E2D7] p-3.5 text-sm text-[#2A3C34]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B46934] mb-1">
                  Gợi ý chụp ảnh
                </div>
                {selectedSpot.status === 'locked' && user.role !== 'admin' ? (
                  <p className="text-xs text-[#6E7D75] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Ô ảnh này sẽ được BTC mở khóa trong chặng tiếp theo!
                  </p>
                ) : (
                  <p className="leading-relaxed">{selectedSpot.hint}</p>
                )}
              </div>

              {/* Completed teams */}
              {selectedSpot.completedByTeams.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-[#5E6E66] mb-1.5">
                    Các đội đã hoàn thành:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSpot.completedByTeams.map((tid) => {
                      const t = teams.find((x) => x.id === tid);
                      return (
                        <span
                          key={tid}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EAF2EE] text-[#2D4F3E]"
                        >
                          ✓ {t ? t.name : tid}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Admin quick status controls */}
              {user.role === 'admin' && (
                <div className="rounded-2xl bg-[#FDF6EA] border border-[#EDD8B6] p-3">
                  <div className="text-[11px] font-bold text-[#8A5A19] mb-2">
                    BTC Admin · Đổi trạng thái ô #{selectedSpot.id}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['locked', 'open', 'completed'] as PhotoSpotStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onAdminChangeStatus(selectedSpot.id, st)}
                        className={`py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          selectedSpot.status === st
                            ? 'bg-[#2D4F3E] text-white'
                            : 'bg-white text-[#4A5A52] border border-[#E2DBD0]'
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Staff check-in form + Zalo submit */}
              {selectedSpot.status !== 'locked' && (
                <div className="space-y-2.5 pt-1 border-t border-[#EFEAE0]">
                  <div className="text-xs font-bold text-[#1E3329]">Gửi check-in cho đội</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={teamId}
                      onChange={(e) => setTeamId(e.target.value)}
                      className="rounded-xl border border-[#DDD6C9] bg-[#FCFBF8] px-3 py-2 text-xs font-medium text-[#1F2D27]"
                    >
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Ghi chú ngắn (tùy chọn)..."
                      className="rounded-xl border border-[#DDD6C9] bg-[#FCFBF8] px-3 py-2 text-xs text-[#1F2D27]"
                    />
                  </div>

                  {feedback && (
                    <div className="text-xs text-[#2D4F3E] bg-[#EAF2EE] rounded-xl px-3 py-2">
                      {feedback}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCheckin}
                      className="rounded-xl bg-[#2D4F3E] hover:bg-[#233E30] disabled:opacity-60 text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submitting ? 'Đang gửi...' : 'Báo hoàn thành'}
                    </button>
                    <a
                      href={zaloGroupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[#D98E3A] hover:bg-[#C67E2D] text-white font-semibold text-xs py-2.5 px-3 flex items-center justify-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Nộp ảnh qua Zalo
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
