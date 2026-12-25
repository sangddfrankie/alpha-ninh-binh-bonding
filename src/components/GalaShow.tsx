import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, X } from 'lucide-react';
import type { CheckinItem, GameData, PhotoSpot } from '../types/game';

interface GalaShowProps {
  data: GameData;
  onClose: () => void;
  onGrade: (checkin: CheckinItem, approve: boolean, bonusPoints?: number) => Promise<void>;
  onRevert: (checkin: CheckinItem) => Promise<void>;
}

/** Mỗi đội 1 ảnh cho mỗi ô: ưu tiên bài đã chấm đúng, sau đó bài mới nhất chưa bị loại. */
function pickSubmissions(data: GameData, spot: PhotoSpot): Map<string, CheckinItem> {
  const rank = { approved: 2, pending: 1, rejected: 0 };
  const picked = new Map<string, CheckinItem>();
  for (const c of data.checkins) {
    if (c.spotId !== spot.id) continue;
    const current = picked.get(c.teamId);
    // data.checkins xếp mới nhất trước, nên chỉ thay khi trạng thái tốt hơn.
    if (!current || rank[c.status] > rank[current.status]) picked.set(c.teamId, c);
  }
  return picked;
}

/**
 * Màn trình chiếu đêm Gala (máy chiếu 16:9).
 * Phím: → / Space / Enter = tiếp, ← = lùi, F = toàn màn hình, Esc = đóng.
 */
export function GalaShow({ data, onClose, onGrade, onRevert }: GalaShowProps) {
  const spots = data.photoGrid;
  const lastSlide = spots.length + 1; // 0 = mở màn, 1..9 = từng ô, cuối = xếp hạng
  const [slide, setSlide] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [rankShown, setRankShown] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ranking = [...data.teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const spot = slide >= 1 && slide <= spots.length ? spots[slide - 1] : null;
  // Chỉ đếm bài đang hiện trên màn chiếu; bài cũ bị nộp đè không làm lệch thông báo.
  const pendingTotal = spots.reduce(
    (sum, s) =>
      sum + [...pickSubmissions(data, s).values()].filter((c) => c.status === 'pending').length,
    0
  );

  const goTo = useCallback((next: number) => {
    setSlide(next);
    setRevealed(false);
    setRankShown(0);
  }, []);

  const forward = useCallback(() => {
    if (spot && !revealed) setRevealed(true);
    else if (slide === lastSlide) setRankShown((n) => Math.min(n + 1, data.teams.length));
    else goTo(slide + 1);
  }, [spot, revealed, slide, lastSlide, data.teams.length, goTo]);

  const back = useCallback(() => {
    if (slide > 0) goTo(slide - 1);
  }, [slide, goTo]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Đang chọn nút chấm bằng bàn phím thì Enter/Space là bấm nút đó, không chuyển slide.
      const onGradeButton = (e.target as HTMLElement).closest?.('[data-grade]');
      if (onGradeButton && (e.key === 'Enter' || e.key === ' ')) return;
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        forward();
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        back();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        if (zoom) setZoom(null);
        else onClose();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [forward, back, zoom, onClose]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);

  async function grade(item: CheckinItem, approve: boolean, bonus = 0) {
    setBusy(true);
    try {
      await onGrade(item, approve, bonus);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Lỗi khi chấm bài.');
    } finally {
      setBusy(false);
    }
  }

  const submissions = spot ? pickSubmissions(data, spot) : null;
  const navButton =
    'rounded-xl bg-white/10 hover:bg-white/25 p-2.5 cursor-pointer disabled:opacity-30';
  const gradeButton = 'flex-1 rounded-lg py-[0.8vh] font-bold cursor-pointer disabled:opacity-40';

  return (
    <div className="fixed inset-0 z-[70] bg-[#14241D] text-white flex flex-col select-none">
      <div className="flex-1 min-h-0 p-[2.5vh]">
        {slide === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-[3vh]">
            <div className="text-[3vh] font-bold uppercase tracking-[0.3em] text-[#F4DFB6]">
              Gala Night 26/12
            </div>
            <h1 className="text-[8vh] leading-tight font-extrabold">{data.event.title}</h1>
            <p className="text-[3vh] text-white/70">
              {data.checkins.length} ảnh đã nộp · {data.teams.length} đội · {spots.length} tọa độ
              {pendingTotal > 0 && ` · ${pendingTotal} bài chờ chấm`}
            </p>
          </div>
        )}

        {spot && submissions && (
          <div className="h-full grid grid-cols-[2fr_3fr] gap-[2.5vh]">
            <div className="min-h-0 flex flex-col gap-[1.5vh]">
              <div className="text-[3.5vh] font-extrabold text-[#F4DFB6]">
                Tọa độ #{spot.id} · +{spot.points} điểm
              </div>
              <img
                src={spot.imageUrl}
                alt={`Ảnh mẫu ô ${spot.id}`}
                onClick={() => setZoom(spot.imageUrl)}
                className="flex-1 min-h-0 w-full object-contain rounded-2xl bg-black/30 cursor-zoom-in"
              />
              <div className="min-h-[10vh] rounded-2xl bg-white/10 p-[1.5vh] text-center flex items-center justify-center text-[2.8vh] font-bold">
                {revealed ? spot.secretLocation : 'Đây là đâu? 🤔'}
              </div>
            </div>

            <div className="min-h-0 grid grid-cols-3 grid-rows-2 gap-[1.5vh]">
              {data.teams.map((team) => {
                const sub = submissions.get(team.id);
                return (
                  <div
                    key={team.id}
                    className={`min-h-0 flex flex-col rounded-2xl overflow-hidden bg-white/10 border-4 ${
                      sub?.status === 'approved' ? 'border-[#6FCF97]' : 'border-transparent'
                    } ${sub?.status === 'rejected' ? 'opacity-50' : ''}`}
                  >
                    <div
                      className="px-3 py-[0.8vh] text-[1.8vh] leading-tight font-extrabold"
                      style={{ backgroundColor: team.colorHex }}
                    >
                      {team.name}
                    </div>
                    {sub?.photoUrl ? (
                      <img
                        src={sub.photoUrl}
                        alt={`Ảnh của ${team.name}`}
                        onClick={() => setZoom(sub.photoUrl)}
                        className="flex-1 min-h-0 w-full object-contain bg-black/40 cursor-zoom-in"
                      />
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-[2vh] text-white/40">
                        Chưa nộp ảnh
                      </div>
                    )}
                    {sub && (
                      <div className="px-2 py-[0.8vh] text-[1.8vh]">
                        {sub.note && <div className="truncate italic mb-1">“{sub.note}”</div>}
                        {sub.status === 'pending' ? (
                          <div className="flex gap-1.5">
                            <button type="button" disabled={busy} onClick={() => grade(sub, true)} data-grade className={`${gradeButton} bg-[#2F7D55]`}>
                              Đúng
                            </button>
                            <button type="button" disabled={busy} onClick={() => grade(sub, true, 50)} data-grade className={`${gradeButton} bg-[#D98E3A]`}>
                              +50 đẹp
                            </button>
                            <button type="button" disabled={busy} onClick={() => grade(sub, false)} data-grade className={`${gradeButton} bg-[#9E3B1E]`}>
                              Sai
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2 font-bold py-[0.8vh]">
                            {sub.status === 'approved'
                              ? `✓ Đúng · +${spot.points + sub.bonusPoints}đ`
                              : '✕ Chưa đạt'}
                            <button
                              type="button"
                              onClick={() => void onRevert(sub)}
                              className="underline font-semibold text-white/70 cursor-pointer"
                            >
                              Chấm lại
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {slide === lastSlide && (
          <div className="h-full flex flex-col gap-[1.5vh] max-w-5xl mx-auto">
            <h2 className="text-[5.5vh] font-extrabold text-center text-[#F4DFB6]">
              🏆 Bảng xếp hạng chung cuộc
            </h2>
            {pendingTotal > 0 && (
              <p className="text-center text-[2vh] text-[#FFB4A0]">
                Còn {pendingTotal} bài chờ chấm — điểm chưa phải cuối cùng.
              </p>
            )}
            {ranking.map((team, i) => {
              const visible = i >= ranking.length - rankShown;
              const place = 1 + ranking.filter((t) => t.score > team.score).length;
              return (
                <div
                  key={team.id}
                  className={`flex-1 min-h-0 flex items-center gap-4 rounded-2xl px-6 text-[3.5vh] font-extrabold ${
                    visible && place === 1 && team.score > 0 ? 'bg-[#D98E3A]' : 'bg-white/10'
                  }`}
                >
                  <span className="w-[8vh]">
                    {!visible
                      ? '?'
                      : ((team.score > 0 && ['🥇', '🥈', '🥉'][place - 1]) || (team.score > 0 ? `#${place}` : '–'))}
                  </span>
                  <span className="flex-1 truncate">{visible ? team.name : '• • •'}</span>
                  <span className="tabular-nums">{visible ? `${team.score} đ` : ''}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-[2.5vh] pb-[1.5vh] text-xs text-white/60">
        <button type="button" onClick={onClose} className={navButton} aria-label="Đóng trình chiếu">
          <X className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1">
          {Array.from({ length: lastSlide + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              className={`h-8 min-w-8 px-2 rounded-lg font-bold cursor-pointer ${
                i === slide ? 'bg-[#D98E3A] text-white' : 'bg-white/10'
              }`}
            >
              {i === 0 ? '▶' : i === lastSlide ? '🏆' : i}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggleFullscreen} className={navButton} aria-label="Toàn màn hình">
            <Maximize className="w-5 h-5" />
          </button>
          <button type="button" onClick={back} disabled={slide === 0} className={navButton} aria-label="Lùi">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={forward} className={navButton} aria-label="Tiếp">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {zoom && (
        <div
          className="fixed inset-0 z-10 bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setZoom(null)}
        >
          <img src={zoom} alt="Phóng to" className="w-full h-full object-contain" />
        </div>
      )}
    </div>
  );
}
