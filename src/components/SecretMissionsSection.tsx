import { useState } from 'react';
import { Clock, Lock, Sparkles, Unlock } from 'lucide-react';
import type { SecretMission, StaffProfile } from '../types/game';

interface SecretMissionsSectionProps {
  missions: SecretMission[];
  user: StaffProfile;
  onAdminToggleUnlock: (missionId: string, unlocked: boolean) => Promise<void>;
}

export function SecretMissionsSection({
  missions,
  user,
  onAdminToggleUnlock,
}: SecretMissionsSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    missions.find((m) => m.unlocked)?.id || null
  );

  return (
    <section id="secret-missions" className="scroll-mt-20">
      <div className="flex items-end justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
            Secret Missions
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#C88A3B]" />
            Nhiệm Vụ Ẩn Theo Lịch Trình
          </h2>
        </div>
        <span className="text-xs font-semibold text-[#4E6459] bg-[#ECE7DC] px-2.5 py-1 rounded-full">
          {missions.filter((m) => m.unlocked).length}/{missions.length} đã mở
        </span>
      </div>

      <div className="space-y-3">
        {missions.map((mission) => {
          const isOpen = expandedId === mission.id;
          const canRead = mission.unlocked || user.role === 'admin';

          return (
            <div
              key={mission.id}
              className={`rounded-2xl border transition overflow-hidden ${
                mission.unlocked
                  ? 'bg-white border-[#DDE5DF] shadow-xs'
                  : 'bg-[#F4F1EA] border-[#E4DDD0]'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : mission.id)}
                className="w-full p-4 text-left flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      mission.unlocked
                        ? 'bg-[#2D4F3E] text-white'
                        : 'bg-[#E3DCD0] text-[#7D7568]'
                    }`}
                  >
                    {mission.unlocked ? (
                      <Unlock className="w-4 h-4" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          mission.unlocked
                            ? 'bg-[#EAF2EE] text-[#2D4F3E]'
                            : 'bg-[#E6DFD3] text-[#6E6659]'
                        }`}
                      >
                        {mission.unlocked ? '🔓 Đã mở' : '🔒 Sắp mở'}
                      </span>
                      {mission.unlockTime && (
                        <span className="text-[10px] font-medium text-[#6B7A72] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {mission.unlockTime}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#1E3329] leading-snug">
                      {mission.title}
                    </h3>
                  </div>
                </div>

                <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#FDF3E3] text-[#9C611F] text-xs font-extrabold">
                  +{mission.points}đ
                </span>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-0 border-t border-[#F0ECE3]">
                  <div className="pt-3 text-sm text-[#31443B] leading-relaxed">
                    {canRead ? (
                      <>
                        {!mission.unlocked && (
                          <div className="text-[11px] font-semibold text-[#9C611F] mb-1.5">
                            (Chỉ Admin xem trước — Nhân sự đang thấy trạng thái khóa)
                          </div>
                        )}
                        <p>{mission.description}</p>
                        <div className="mt-2.5 text-xs text-[#6B7A72]">
                          Đối tượng áp dụng:{' '}
                          <strong className="text-[#2D4F3E]">{mission.targetScope}</strong>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[#6E7D75] italic">
                        Nhiệm vụ này sẽ tự động bật mí vào khung giờ <strong>{mission.unlockTime}</strong>. Hãy giữ sức để bứt phá nhé!
                      </p>
                    )}
                  </div>

                  {user.role === 'admin' && (
                    <div className="mt-3 pt-3 border-t border-[#EFEAE0] flex justify-end">
                      <button
                        type="button"
                        onClick={() => onAdminToggleUnlock(mission.id, !mission.unlocked)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          mission.unlocked
                            ? 'bg-[#EFEAE0] text-[#5C5447] hover:bg-[#E5DEC9]'
                            : 'bg-[#2D4F3E] text-white hover:bg-[#223D2F]'
                        }`}
                      >
                        {mission.unlocked ? 'Khóa lại (BTC)' : 'Mở khóa ngay (BTC)'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
