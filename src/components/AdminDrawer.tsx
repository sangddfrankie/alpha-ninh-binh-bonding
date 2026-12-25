import { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Download,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { resetLocalOverride } from '../services/gameRepository';
import type { CheckinItem, GameData } from '../types/game';

interface AdminDrawerProps {
  open: boolean;
  onClose: () => void;
  data: GameData;
  onApproveCheckin: (
    checkin: CheckinItem,
    approve: boolean,
    bonusPoints?: number
  ) => Promise<void>;
  onUpdateZaloUrl: (url: string) => Promise<void>;
  onReload: () => Promise<void>;
}

export function AdminDrawer({
  open,
  onClose,
  data,
  onApproveCheckin,
  onUpdateZaloUrl,
  onReload,
}: AdminDrawerProps) {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'all'>('pending');
  const [spotFilter, setSpotFilter] = useState<number | 'all'>('all');
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [zaloInput, setZaloInput] = useState(data.event.zaloGroupUrl);
  const [savingZalo, setSavingZalo] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const filteredCheckins = useMemo(() => {
    return data.checkins.filter((c) => {
      if (statusFilter === 'pending' && c.status !== 'pending') return false;
      if (spotFilter !== 'all' && c.spotId !== spotFilter) return false;
      return true;
    });
  }, [data.checkins, statusFilter, spotFilter]);

  if (!open) return null;

  const pendingCount = data.checkins.filter((c) => c.status === 'pending').length;

  async function handleGrade(item: CheckinItem, approve: boolean, bonus = 0) {
    setBusyId(item.id);
    setToast('');
    try {
      await onApproveCheckin(item, approve, bonus);
      setToast(
        approve
          ? `Đã chấm ĐÚNG cho bài nộp${bonus > 0 ? ` (+${bonus}đ thưởng thẩm mỹ)` : ''}!`
          : 'Đã đánh dấu chưa đạt.'
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Lỗi khi chấm bài.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveZalo() {
    setSavingZalo(true);
    setToast('');
    try {
      await onUpdateZaloUrl(zaloInput);
      setToast('Đã lưu link nhóm Zalo mới.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Lỗi khi lưu link Zalo.');
    } finally {
      setSavingZalo(false);
    }
  }

  function handleExportJson() {
    const { checkins: _c, source: _s, ...exportPayload } = data;
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleResetDemo() {
    resetLocalOverride();
    await onReload();
    setToast('Đã khôi phục dữ liệu mặc định từ data.json.');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FAF8F4] h-dvh overflow-y-auto p-5 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6E0D5] pb-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#9C611F] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin BTC · sangddfrankie@gmail.com
            </div>
            <h2 className="text-lg font-extrabold text-[#1E3329]">Chấm Đáp Án Đêm Gala</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-[#E6E0D5] flex items-center justify-center text-[#4E6057] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Data source indicator */}
        <div
          className={`rounded-2xl p-3.5 border text-xs flex items-start gap-2.5 ${
            data.source === 'supabase'
              ? 'bg-[#EAF2EE] border-[#C5DDD0] text-[#1E3F30]'
              : 'bg-[#FDF6EA] border-[#EAD5B3] text-[#7D531B]'
          }`}
        >
          <Database className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              {data.source === 'supabase'
                ? 'Đang tự vận hành realtime qua Supabase + Storage'
                : 'Đang dùng chế độ local (chưa chạy SQL Supabase)'}
            </div>
            <p className="mt-0.5 opacity-90">
              {data.source === 'supabase'
                ? 'Các đội tự tải ảnh ban ngày — tối Gala bạn chỉ cần so sánh ảnh mẫu vs ảnh đội và bấm chấm!'
                : 'Chạy file supabase/bonding-game-setup.sql trên Supabase để lưu ảnh & bài nộp từ mọi điện thoại.'}
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl bg-[#2D4F3E] text-white text-xs px-3.5 py-2.5 font-medium">
            {toast}
          </div>
        )}

        {/* Gala Photo Grading Console */}
        <div className="bg-white rounded-2xl border border-[#E6E0D5] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1E3329]">
              Duyệt ảnh các đội ({pendingCount} chờ chấm)
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  statusFilter === 'pending'
                    ? 'bg-[#2D4F3E] text-white'
                    : 'bg-[#F3EFE6] text-[#5A6A62]'
                }`}
              >
                Chờ chấm ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-[#2D4F3E] text-white'
                    : 'bg-[#F3EFE6] text-[#5A6A62]'
                }`}
              >
                Tất cả ({data.checkins.length})
              </button>
            </div>
          </div>

          {/* Spot filter pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSpotFilter('all')}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                spotFilter === 'all'
                  ? 'bg-[#D98E3A] text-white'
                  : 'bg-[#FAF8F4] border border-[#E5DDD0] text-[#5E6E66]'
              }`}
            >
              Tất cả 9 ô
            </button>
            {data.photoGrid.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSpotFilter(s.id)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  spotFilter === s.id
                    ? 'bg-[#D98E3A] text-white'
                    : 'bg-[#FAF8F4] border border-[#E5DDD0] text-[#5E6E66]'
                }`}
              >
                Ô #{s.id}
              </button>
            ))}
          </div>

          {filteredCheckins.length === 0 ? (
            <p className="text-xs text-[#6E7D75] py-4 text-center">
              Không có bài nộp nào trong bộ lọc này.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredCheckins.map((item) => {
                const team = data.teams.find((t) => t.id === item.teamId);
                const spot = data.photoGrid.find((s) => s.id === item.spotId);
                const isBusy = busyId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#FAF8F4] border border-[#EAE3D7] p-3 text-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-[#1E3329]">
                          {team?.name || item.teamId}
                        </div>
                        <div className="text-[11px] text-[#5E6E66]">
                          Nộp bởi <strong>{item.submittedByName}</strong>
                          {item.note && <> · “{item.note}”</>}
                        </div>
                      </div>
                      <span className="shrink-0 font-extrabold text-[#B46934]">
                        Ô #{item.spotId} (+{spot?.points || 100}đ)
                      </span>
                    </div>

                    {spot && (
                      <div className="text-[11px] font-semibold text-[#2D4F3E] bg-[#EAF2EE] rounded-lg px-2.5 py-1">
                        Đáp án: {spot.secretLocation}
                      </div>
                    )}

                    {/* Side-by-side comparison: Target vs Submitted */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <div className="text-[10px] font-semibold text-[#6E7D75]">Ảnh mẫu Ô #{item.spotId}</div>
                        {spot && (
                          <img
                            src={spot.imageUrl}
                            alt="Ảnh mẫu"
                            onClick={() => setZoomPhotoUrl(spot.imageUrl)}
                            className="w-full aspect-square object-cover rounded-xl border border-[#E2DBD0] cursor-zoom-in"
                          />
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] font-semibold text-[#6E7D75]">Ảnh đội nộp (bấm phóng to)</div>
                        {item.photoUrl ? (
                          <img
                            src={item.photoUrl}
                            alt="Ảnh đội nộp"
                            onClick={() => setZoomPhotoUrl(item.photoUrl)}
                            className="w-full aspect-square object-cover rounded-xl border border-[#D98E3A] cursor-zoom-in"
                          />
                        ) : (
                          <div className="w-full aspect-square rounded-xl border border-dashed border-[#D6CEC0] flex items-center justify-center text-[10px] text-[#8E9B94]">
                            Không có ảnh
                          </div>
                        )}
                      </div>
                    </div>

                    {item.status === 'pending' ? (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleGrade(item, true, 0)}
                          className="rounded-xl bg-[#2D4F3E] hover:bg-[#223D2F] text-white py-2 font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Đúng
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleGrade(item, true, 50)}
                          className="rounded-xl bg-[#D98E3A] hover:bg-[#C27B2B] text-white py-2 font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Đẹp +50đ
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleGrade(item, false, 0)}
                          className="rounded-xl bg-[#F5E8E4] hover:bg-[#EDD6CE] text-[#9E3B1E] py-2 font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Sai
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`rounded-xl px-3 py-1.5 text-center font-bold ${
                          item.status === 'approved'
                            ? 'bg-[#EAF2EE] text-[#2D4F3E]'
                            : 'bg-[#FDF2EE] text-[#9E3B1E]'
                        }`}
                      >
                        {item.status === 'approved'
                          ? `✓ Đã chấm ĐÚNG${item.bonusPoints > 0 ? ` (+${item.bonusPoints}đ thưởng)` : ''}`
                          : '✕ Đã đánh dấu chưa đạt'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Zalo Group Link */}
        <div className="bg-white rounded-2xl border border-[#E6E0D5] p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-[#1E3329]">Link Nhóm Zalo (Dự phòng)</h3>
          <input
            type="url"
            value={zaloInput}
            onChange={(e) => setZaloInput(e.target.value)}
            placeholder="https://zalo.me/g/..."
            className="w-full rounded-xl border border-[#DDD6C9] bg-[#FCFBF8] px-3 py-2 text-xs text-[#1F2D27]"
          />
          <button
            type="button"
            disabled={savingZalo}
            onClick={handleSaveZalo}
            className="w-full rounded-xl bg-[#2D4F3E] hover:bg-[#223D2F] text-white py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {savingZalo ? 'Đang lưu...' : 'Cập nhật link Zalo'}
          </button>
        </div>

        {/* Export / Reset */}
        <div className="bg-white rounded-2xl border border-[#E6E0D5] p-4 space-y-2">
          <h3 className="text-sm font-bold text-[#1E3329]">Công cụ dữ liệu</h3>
          <button
            type="button"
            onClick={handleExportJson}
            className="w-full rounded-xl border border-[#D8D1C4] bg-[#FAF8F4] hover:bg-[#F2EDE3] py-2 text-xs font-semibold text-[#2D4F3E] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Tải xuống data.json hiện tại
          </button>
          {data.source === 'local' && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full rounded-xl border border-[#F0D5CC] bg-[#FDF4F1] hover:bg-[#FBE7E0] py-2 text-xs font-semibold text-[#9E3B1E] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại dữ liệu Demo mặc định
            </button>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox for projecting on Gala screen */}
      {zoomPhotoUrl && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomPhotoUrl(null)}
        >
          <img
            src={zoomPhotoUrl}
            alt="Phóng to ảnh Gala"
            className="max-w-full max-h-[90dvh] rounded-2xl object-contain shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setZoomPhotoUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
}
