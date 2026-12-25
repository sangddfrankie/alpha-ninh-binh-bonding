import { useState } from 'react';
import {
  Check,
  Database,
  Download,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { resetLocalOverride } from '../services/gameRepository';
import type { CheckinItem, GameData } from '../types/game';

interface AdminDrawerProps {
  open: boolean;
  onClose: () => void;
  data: GameData;
  onApproveCheckin: (checkin: CheckinItem, approve: boolean) => Promise<void>;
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
  const [zaloInput, setZaloInput] = useState(data.event.zaloGroupUrl);
  const [savingZalo, setSavingZalo] = useState(false);
  const [toast, setToast] = useState('');

  if (!open) return null;

  const pendingCheckins = data.checkins.filter((c) => c.status === 'pending');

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
        className="w-full max-w-md bg-[#FAF8F4] h-dvh overflow-y-auto p-5 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6E0D5] pb-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#9C611F] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Quyền Admin BTC (Alpha Academy)
            </div>
            <h2 className="text-lg font-extrabold text-[#1E3329]">Bảng Điều Khiển BTC</h2>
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
                ? 'Đang đồng bộ trực tiếp Supabase Alpha Academy'
                : 'Đang dùng dữ liệu local (data.json)'}
            </div>
            <p className="mt-0.5 opacity-90">
              {data.source === 'supabase'
                ? 'Mọi thay đổi điểm, nhiệm vụ & duyệt check-in được lưu realtime cho toàn bộ nhân sự.'
                : 'Chạy file supabase/bonding-game-setup.sql trên Supabase SQL Editor để đồng bộ đa thiết bị.'}
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl bg-[#2D4F3E] text-white text-xs px-3.5 py-2.5 font-medium">
            {toast}
          </div>
        )}

        {/* Pending Check-ins */}
        <div className="bg-white rounded-2xl border border-[#E6E0D5] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#1E3329]">
              Check-in chờ duyệt ({pendingCheckins.length})
            </h3>
          </div>

          {pendingCheckins.length === 0 ? (
            <p className="text-xs text-[#6E7D75]">Chưa có yêu cầu check-in mới nào.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingCheckins.map((item) => {
                const team = data.teams.find((t) => t.id === item.teamId);
                const spot = data.photoGrid.find((s) => s.id === item.spotId);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#FAF8F4] border border-[#EAE3D7] p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E3329]">{team?.name || item.teamId}</span>
                      <span className="font-bold text-[#B46934]">
                        Ô #{item.spotId} (+{spot?.points || 100}đ)
                      </span>
                    </div>
                    <div className="text-[#5E6E66]">
                      Người gửi: <strong>{item.submittedByName}</strong>
                      {item.note && <> · “{item.note}”</>}
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onApproveCheckin(item, true)}
                        className="rounded-lg bg-[#2D4F3E] text-white py-1.5 font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Duyệt & Cộng điểm
                      </button>
                      <button
                        type="button"
                        onClick={() => onApproveCheckin(item, false)}
                        className="rounded-lg bg-[#F5E8E4] text-[#9E3B1E] py-1.5 font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Từ chối
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Zalo Group Link */}
        <div className="bg-white rounded-2xl border border-[#E6E0D5] p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-[#1E3329]">Link Nhóm Zalo Nộp Ảnh</h3>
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
    </div>
  );
}
