import { useMemo, useState } from 'react';
import { Flame, List, Shuffle } from 'lucide-react';
import type { GrillCategory, GrillPrompt } from '../types/game';

interface GrillMeSectionProps {
  prompts: GrillPrompt[];
}

const CATEGORY_LABELS: Record<'all' | GrillCategory, string> = {
  all: 'Tất cả',
  bus: 'Trên xe',
  meal: 'Lúc ăn uống',
  gala: 'Sân khấu Gala',
  general: 'Vui nhẹ',
};

export function GrillMeSection({ prompts }: GrillMeSectionProps) {
  const [category, setCategory] = useState<'all' | GrillCategory>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [showList, setShowList] = useState(false);

  const filtered = useMemo(
    () => (category === 'all' ? prompts : prompts.filter((p) => p.category === category)),
    [prompts, category]
  );

  const activePrompt = filtered[currentIndex % Math.max(1, filtered.length)] || prompts[0];

  function handleRandom() {
    if (filtered.length <= 1) return;
    setIsSpinning(true);
    window.setTimeout(() => {
      let next = Math.floor(Math.random() * filtered.length);
      if (next === currentIndex % filtered.length) {
        next = (next + 1) % filtered.length;
      }
      setCurrentIndex(next);
      setIsSpinning(false);
    }, 220);
  }

  return (
    <section id="grill-me" className="scroll-mt-20">
      <div className="flex items-end justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
            Interactive Corner
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#D97736]" />
            Góc Tương Tác <code className="text-base bg-[#F1ECE2] px-2 py-0.5 rounded-lg">/grill-me</code>
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowList((v) => !v)}
          className="text-xs font-semibold text-[#2D4F3E] bg-[#EAF2EE] hover:bg-[#DCE9E2] px-2.5 py-1.5 rounded-full inline-flex items-center gap-1 transition cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
          {showList ? 'Ẩn danh sách' : 'Xem tất cả'}
        </button>
      </div>

      {/* Category filter pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2">
        {(['all', 'bus', 'meal', 'gala'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              setCurrentIndex(0);
            }}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              category === cat
                ? 'bg-[#2D4F3E] text-white'
                : 'bg-white border border-[#E3DCD0] text-[#4E6057] hover:bg-[#F5F1E8]'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Main Prompt Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#FFFDF9] to-[#F7EFE2] border border-[#EADBC4] p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between text-[11px] font-bold text-[#A56222] mb-3">
          <span className="px-2.5 py-0.5 rounded-full bg-[#FBEBD4]">
            {activePrompt ? CATEGORY_LABELS[activePrompt.category] : 'Vui nhẹ'}
          </span>
          <span>Hài hước · Văn minh · Phá băng</span>
        </div>

        <blockquote
          className={`text-base sm:text-lg font-bold text-[#1E3329] leading-relaxed min-h-[4.5rem] flex items-center transition duration-200 ${
            isSpinning ? 'opacity-30 scale-[0.98]' : 'opacity-100 scale-100'
          }`}
        >
          “{activePrompt?.prompt || 'Chưa có câu hỏi nào trong mục này.'}”
        </blockquote>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#7A6A55]">
            Câu {(currentIndex % Math.max(1, filtered.length)) + 1} / {filtered.length}
          </span>
          <button
            type="button"
            onClick={handleRandom}
            className="rounded-2xl bg-[#D97736] hover:bg-[#C26528] active:scale-[0.97] text-white font-semibold text-xs sm:text-sm px-4 py-2.5 flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            Rút câu hỏi ngẫu nhiên
          </button>
        </div>
      </div>

      {/* Optional Full List */}
      {showList && (
        <div className="mt-3 space-y-2">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className="w-full text-left rounded-2xl bg-white border border-[#E7E1D6] hover:border-[#C88A3B] px-4 py-3 text-xs sm:text-sm text-[#2A3C34] flex items-start gap-2.5 transition cursor-pointer"
            >
              <span className="font-extrabold text-[#B46934] shrink-0">#{idx + 1}</span>
              <span>{item.prompt}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
