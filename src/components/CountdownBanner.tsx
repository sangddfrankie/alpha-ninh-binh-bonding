import { useEffect, useState } from 'react';
import { Camera, ExternalLink, Mountain, Sparkles, Trophy } from 'lucide-react';
import type { EventConfig } from '../types/game';

interface CountdownBannerProps {
  event: EventConfig;
  onJumpTo: (sectionId: string) => void;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
}

function calcTimeLeft(targetIso: string): TimeLeft {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isLive: false };
}

export function CountdownBanner({ event, onJumpTo }: CountdownBannerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => calcTimeLeft(event.galaTime));

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(calcTimeLeft(event.galaTime));
    }, 1000);
    return () => window.clearInterval(id);
  }, [event.galaTime]);

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#213D30] via-[#2D4F3E] to-[#3D6A54] text-white p-5 sm:p-7 shadow-md">
      {/* Decorative limestone silhouettes */}
      <svg
        aria-hidden
        viewBox="0 0 400 120"
        className="pointer-events-none absolute bottom-0 right-0 w-72 sm:w-96 opacity-15"
      >
        <path
          d="M0 120 Q55 35 120 82 T250 50 T400 72 L400 120 Z"
          fill="#F4E3C1"
        />
      </svg>

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-[11px] font-semibold tracking-wide text-[#F4E6C8] mb-3">
          <Mountain className="w-3.5 h-3.5" />
          {event.dateRange} · NINH BÌNH
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
          {event.title}
        </h1>
        <p className="text-xs sm:text-sm text-white/80 mt-1.5 max-w-xl">
          Chụp ảnh đẹp · Kết nối chéo cơ sở · Tích điểm đội xuyên suốt hành trình đến đêm Gala 26/12.
        </p>

        {/* Countdown */}
        <div className="mt-5 rounded-2xl bg-black/20 backdrop-blur-sm border border-white/10 p-3.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#F4DFB6] font-semibold mb-2">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Đếm ngược đến Gala 26/12 (19:00)
            </span>
            {timeLeft.isLive && (
              <span className="px-2 py-0.5 rounded-full bg-[#D97736] text-white text-[10px]">
                ĐANG DIỄN RA
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: 'Ngày', value: pad(timeLeft.days) },
              { label: 'Giờ', value: pad(timeLeft.hours) },
              { label: 'Phút', value: pad(timeLeft.minutes) },
              { label: 'Giây', value: pad(timeLeft.seconds) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 py-2 px-1">
                <div className="text-xl sm:text-2xl font-extrabold tabular-nums leading-none">
                  {item.value}
                </div>
                <div className="text-[10px] text-white/75 mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick actions */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onJumpTo('photo-grid')}
            className="rounded-xl bg-[#D98E3A] hover:bg-[#C67E2D] active:scale-[0.98] text-white font-semibold text-xs py-2.5 px-2 flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span>9 ô ảnh</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpTo('leaderboard')}
            className="rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.98] text-white font-semibold text-xs py-2.5 px-2 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>Xếp hạng</span>
          </button>
          <a
            href={event.zaloGroupUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-white text-[#213D30] hover:bg-[#F5F1E8] active:scale-[0.98] font-semibold text-xs py-2.5 px-2 flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>Nhóm Zalo</span>
          </a>
        </div>
      </div>
    </section>
  );
}
