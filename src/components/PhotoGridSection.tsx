import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  HelpCircle,
  ImagePlus,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { uploadTeamSpotPhoto } from '../lib/imageUpload';
import { ensureSpotOpen } from '../services/gameRepository';
import type { CheckinItem, PhotoSpot, PhotoSpotStatus, StaffProfile, Team } from '../types/game';

interface PhotoGridSectionProps {
  spots: PhotoSpot[];
  teams: Team[];
  checkins: CheckinItem[];
  dataSource: 'supabase' | 'local';
  user: StaffProfile;
  onSubmitCheckin: (
    spotId: number,
    teamId: string,
    photoUrl: string,
    note: string
  ) => Promise<void>;
  onAdminChangeStatus: (spotId: number, status: PhotoSpotStatus) => Promise<void>;
}

const DECODED_STORAGE_KEY = 'alpha_bonding_decoded_spots_v1';
const SAVED_TEAM_KEY = 'alpha_bonding_selected_team_v1';
const RESET_MARKER_NGOCANH = 'alpha_bonding_reset_ngocanh_20261225';

/** Xoay thứ tự đáp án theo từng ô, vì trong dữ liệu đáp án đúng luôn đứng đầu. */
const OPTION_OFFSETS = [1, 0, 2, 2, 1, 0, 1, 2, 0];

const STATUS_META: Record<PhotoSpotStatus, { label: string; badgeClass: string }> = {
  locked: { label: 'Chưa mở', badgeClass: 'bg-black/60 text-white/90' },
  open: { label: 'Đang mở', badgeClass: 'bg-[#2D4F3E]/90 text-white' },
  completed: { label: 'Hoàn thành', badgeClass: 'bg-[#C88A3B] text-white' },
};

function loadDecodedIds(email: string): number[] {
  try {
    if (email.toLowerCase().includes('ngocanhdamalpha') && !localStorage.getItem(RESET_MARKER_NGOCANH)) {
      localStorage.removeItem(DECODED_STORAGE_KEY);
      localStorage.setItem(RESET_MARKER_NGOCANH, '1');
      return [];
    }
    const raw = localStorage.getItem(DECODED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}

/** Không tự chọn bừa đội 1: chỉ điền sẵn khi đã lưu hoặc tên khớp danh sách đội. */
function loadDefaultTeam(teams: Team[], email: string, fullName: string): string {
  try {
    const saved = localStorage.getItem(`${SAVED_TEAM_KEY}:${email}`);
    if (saved && teams.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore
  }
  const me = fullName.normalize('NFC').trim().toLowerCase();
  const mine = teams.find((t) =>
    t.members.some((m) => m.split(' (')[0].normalize('NFC').toLowerCase() === me)
  );
  return mine?.id || '';
}

export function PhotoGridSection({
  spots,
  teams,
  checkins,
  dataSource,
  user,
  onSubmitCheckin,
  onAdminChangeStatus,
}: PhotoGridSectionProps) {
  const [selectedSpotId, setSelectedSpotId] = useState<number | null>(null);
  const [decodedIds, setDecodedIds] = useState<number[]>(() => loadDecodedIds(user.email));
  const [wrongOptionIdx, setWrongOptionIdx] = useState<number | null>(null);

  const [teamId, setTeamId] = useState<string>(() => loadDefaultTeam(teams, user.email, user.fullName));
  const [note, setNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedSpot = spots.find((s) => s.id === selectedSpotId) || null;
  const openCount = spots.filter((s) => s.status !== 'locked').length;
  const isSelectedDecoded = selectedSpot ? decodedIds.includes(selectedSpot.id) : false;

  const spotSubmissions = selectedSpot
    ? checkins.filter((c) => c.spotId === selectedSpot.id)
    : [];

  // Đang tải ảnh thì không cho đóng, tránh mất thông báo kết quả / nộp trùng.
  function closeModal() {
    if (!submitting) setSelectedSpotId(null);
  }

  const teamEntries = spotSubmissions.filter((c) => c.teamId === teamId && c.status !== 'rejected');
  const teamApproved = teamEntries.some((c) => c.status === 'approved');

  const modalOpen = selectedSpotId !== null;
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setSelectedSpotId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, submitting]);

  useEffect(() => {
    document.body.style.overflow = modalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [modalOpen]);

  function handleSelectTeam(nextTeamId: string) {
    setTeamId(nextTeamId);
    try {
      localStorage.setItem(`${SAVED_TEAM_KEY}:${user.email}`, nextTeamId);
    } catch {
      // ignore
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if (!looksLikeImage) {
      setFeedback({ type: 'err', text: 'Vui lòng chọn tệp ảnh (JPG, PNG, WEBP).' });
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFeedback(null);
  }

  function clearSelectedPhoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleAnswerDecoder(spot: PhotoSpot, optionIdx: number) {
    if (!spot.decoderGame) return;
    if (optionIdx === spot.decoderGame.correctIndex) {
      setWrongOptionIdx(null);
      if (!decodedIds.includes(spot.id)) {
        const next = [...decodedIds, spot.id];
        setDecodedIds(next);
        try {
          localStorage.setItem(DECODED_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
    } else {
      setWrongOptionIdx(optionIdx);
    }
  }

  async function handleUploadAndSubmit() {
    if (!selectedSpot) return;
    if (!teamId) {
      setFeedback({ type: 'err', text: 'Hãy chọn đội của bạn trước khi nộp nhé!' });
      return;
    }
    if (!selectedFile) {
      setFeedback({ type: 'err', text: 'Hãy chọn hoặc chụp 1 bức ảnh của đội trước khi nộp nhé!' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      if (dataSource === 'supabase') await ensureSpotOpen(selectedSpot.id);
      const uploadedUrl = await uploadTeamSpotPhoto(
        selectedFile,
        teamId,
        selectedSpot.id,
        dataSource === 'supabase'
      );
      await onSubmitCheckin(selectedSpot.id, teamId, uploadedUrl, note);
      clearSelectedPhoto();
      setNote('');
      setFeedback({
        type: 'ok',
        text:
          dataSource === 'supabase'
            ? 'Đã tải ảnh lên thành công! Bài nộp đã được lưu để Admin chấm trực tiếp vào tối Gala 26/12.'
            : 'Xem thử: ảnh chỉ lưu trên máy này, BTC KHÔNG nhận được. Hãy đăng nhập để nộp thật.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Có lỗi khi tải ảnh lên.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="photo-grid" className="scroll-mt-20">
      <div className="flex items-end justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B46934]">
            Tự vận hành · Nộp ảnh trực tiếp
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1E3329] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#2D4F3E]" />
            Lưới 9 Ô Ảnh Bí Ẩn
          </h2>
        </div>
        <span className="text-xs font-semibold text-[#4E6459] bg-[#ECE7DC] px-2.5 py-1 rounded-full">
          {openCount}/9 đang mở
        </span>
      </div>

      <p className="text-xs text-[#5E6E66] mb-3.5 leading-relaxed">
        Quan sát ảnh thực tế, <strong>giải mã tọa độ</strong> và <strong>tự tải ảnh đội lên ngay trên web</strong>.
        Ô #4 và #5 là chủ đề tự do, chụp ở đâu cũng được. Mọi bài nộp sẽ được lưu tự động để Admin chấm & chiếu trực tiếp vào <strong>tối Gala 26/12</strong>!{' '}
        <span className="font-semibold text-[#9C611F]">★ Ô số 8 là ô đặc biệt.</span>
      </p>

      {/* 3x3 Balanced Grid */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {spots.map((spot) => {
          const isSpecial8 = spot.id === 8 || spot.isSpecialSlot;
          const isLocked = spot.status === 'locked';
          const isDecoded = decodedIds.includes(spot.id);
          const meta = STATUS_META[spot.status];
          const submittedCount = new Set(
            checkins.filter((c) => c.spotId === spot.id && c.status !== 'rejected').map((c) => c.teamId)
          ).size;

          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => {
                setSelectedSpotId(spot.id);
                setWrongOptionIdx(null);
                setFeedback(null);
                clearSelectedPhoto();
              }}
              className={`group relative aspect-square rounded-2xl overflow-hidden text-left shadow-sm transition active:scale-[0.97] cursor-pointer ${
                isSpecial8
                  ? 'ring-2 ring-[#D98E3A] ring-offset-2 ring-offset-[#FAF8F4]'
                  : 'border border-[#E2DBD0]'
              }`}
            >
              <img
                src={spot.imageUrl}
                alt={`Tọa độ bí ẩn #${spot.id}`}
                loading="lazy"
                className={`w-full h-full object-cover transition duration-300 group-hover:scale-105 ${
                  isLocked ? 'grayscale opacity-70 blur-[1px]' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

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

              {/* Bottom caption */}
              <div className="absolute bottom-1.5 left-1.5 right-1.5">
                <div className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2">
                  {user.role === 'admin'
                    ? spot.secretLocation
                    : isSpecial8
                      ? 'Ô đặc biệt ★'
                      : isDecoded
                        ? 'Đã giải mã ✓'
                        : spot.decoderGame
                          ? `Tọa độ #0${spot.id}`
                          : 'Chụp theo chủ đề'}
                </div>
                {checkins.some(
                  (c) => c.spotId === spot.id && c.teamId === teamId && c.status !== 'rejected'
                ) && (
                  <div className="text-[9px] text-[#9FF0C0] font-bold mt-0.5">✓ Đội bạn đã nộp</div>
                )}
                {submittedCount > 0 && (
                  <div className="text-[9px] text-[#F4DFB6] font-semibold mt-0.5">
                    {submittedCount} đội đã nộp ảnh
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
          onClick={closeModal}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={selectedSpot.title}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Large real photo preview */}
            <div className="relative h-[32dvh] sm:h-64 bg-[#1E3329] shrink-0">
              <img
                src={selectedSpot.imageUrl}
                alt={`Tọa độ bí ẩn #${selectedSpot.id}`}
                className={`w-full h-full object-cover ${
                  selectedSpot.status === 'locked' && user.role !== 'admin' ? 'blur-sm opacity-75' : ''
                }`}
              />
              <button
                type="button"
                onClick={closeModal}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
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
                <p className="text-xs text-[#6B7A72] mt-0.5">{selectedSpot.subtitle}</p>
              </div>

              {/* Admin-only Real Location Answer */}
              {user.role === 'admin' && (
                <div className="rounded-2xl bg-[#EAF2EE] border border-[#C1DACD] p-3 text-xs text-[#1E3F30]">
                  <div className="font-bold flex items-center gap-1.5 mb-0.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Đáp án địa điểm thật (Chỉ Admin thấy):
                  </div>
                  <div className="font-extrabold text-sm">{selectedSpot.secretLocation}</div>
                </div>
              )}

              {/* Photo Challenge Requirement */}
              <div className="rounded-2xl bg-[#FAF8F4] border border-[#E8E2D7] p-3.5 text-sm text-[#2A3C34]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B46934] mb-1">
                  Thử thách khung hình
                </div>
                {selectedSpot.status === 'locked' && user.role !== 'admin' ? (
                  <p className="text-xs text-[#6E7D75] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Tọa độ này sẽ được mở khóa ở chặng tiếp theo!
                  </p>
                ) : (
                  <p className="leading-relaxed text-xs sm:text-sm">{selectedSpot.hint}</p>
                )}
              </div>

              {/* Mini-game Giải Mã Tọa Độ */}
              {selectedSpot.decoderGame && (selectedSpot.status !== 'locked' || user.role === 'admin') && (
                <div className="rounded-2xl bg-gradient-to-br from-[#FFFDF8] to-[#F7EFE1] border border-[#E9D7BA] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9C611F] flex items-center gap-1">
                      <Compass className="w-3.5 h-3.5" />
                      Mini-game Giải Mã Vị Trí
                    </span>
                    {isSelectedDecoded && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2D4F3E] text-white">
                        Đã giải mã ✓
                      </span>
                    )}
                  </div>

                  {isSelectedDecoded ? (
                    <div className="rounded-xl bg-white/90 border border-[#E5D5BA] p-3 text-xs text-[#1E3329] leading-relaxed">
                      <div className="font-bold text-[#2D4F3E] mb-1">🧭 Manh mối đã mở khóa:</div>
                      {selectedSpot.decoderGame.decodedClue}
                    </div>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-[#2A3C34] flex items-start gap-1.5 leading-snug">
                        <HelpCircle className="w-3.5 h-3.5 text-[#B46934] shrink-0 mt-0.5" />
                        {selectedSpot.decoderGame.question}
                      </p>
                      <div className="space-y-1.5">
                        {selectedSpot.decoderGame.options.map((_, position, options) => {
                          const idx =
                            (position + OPTION_OFFSETS[selectedSpot.id - 1]) % options.length;
                          return (
                          <button
                            key={options[idx]}
                            type="button"
                            onClick={() => handleAnswerDecoder(selectedSpot, idx)}
                            className={`w-full text-left rounded-xl px-3 py-2 text-xs font-medium border transition cursor-pointer ${
                              wrongOptionIdx === idx
                                ? 'bg-[#FDF2EE] border-[#E8A795] text-[#9E3B1E]'
                                : 'bg-white border-[#E4D9C7] hover:border-[#C88A3B] text-[#2A3C34]'
                            }`}
                          >
                            {String.fromCharCode(65 + position)}. {options[idx]}
                          </button>
                          );
                        })}
                      </div>
                      {wrongOptionIdx !== null && (
                        <p className="text-[11px] text-[#9E3B1E]">
                          Chưa chính xác lắm, thử suy luận lại nhé!
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Direct Photo Upload Form */}
              {selectedSpot.status !== 'locked' && (
                <div className="space-y-3 pt-2 border-t border-[#EFEAE0]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#1E3329]">
                      Tải ảnh đội nộp bài (tự nén nhanh)
                    </span>
                    <span className="text-[10px] text-[#6E7D75]">Chấm tại Gala 26/12</span>
                  </div>

                  <select
                    value={teamId}
                    onChange={(e) => handleSelectTeam(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD6C9] bg-[#FCFBF8] px-3 py-2.5 text-xs font-semibold text-[#1F2D27]"
                  >
                    <option value="" disabled>
                      — Chọn đội của bạn —
                    </option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  {teamEntries.length > 0 && (
                    <div className="rounded-xl bg-[#FDF3E3] border border-[#E9D7BA] px-3 py-2 text-xs font-medium text-[#7D531B]">
                      {teamApproved
                        ? 'Đội này đã nộp ảnh ở ô này và đã được chấm ĐÚNG, không cần nộp lại.'
                        : 'Đội này đã nộp ảnh ở ô này. Nộp tiếp thì Gala sẽ chiếu ảnh mới nhất.'}
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {previewUrl ? (
                    <div className="relative rounded-2xl overflow-hidden border border-[#DDD6C9] bg-black/5">
                      <img
                        src={previewUrl}
                        alt="Ảnh chuẩn bị nộp"
                        className="w-full max-h-56 object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearSelectedPhoto}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                        title="Chọn lại ảnh khác"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full rounded-2xl border-2 border-dashed border-[#D6CEC0] bg-[#FAF8F4] hover:border-[#2D4F3E] hover:bg-[#F3F0E8] py-5 px-4 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#EAF2EE] text-[#2D4F3E] flex items-center justify-center">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-[#1E3329]">
                        Chạm để chọn ảnh hoặc chụp ngay
                      </span>
                      <span className="text-[11px] text-[#6E7D75]">
                        Ảnh tự động nén nhẹ ~150KB để gửi siêu nhanh qua 4G
                      </span>
                    </button>
                  )}

                  <input
                    type="text"
                    value={note}
                    maxLength={120}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Caption vui cho bức ảnh (tùy chọn)..."
                    className="w-full rounded-xl border border-[#DDD6C9] bg-[#FCFBF8] px-3 py-2 text-xs text-[#1F2D27]"
                  />

                  {feedback && (
                    <div
                      role={feedback.type === 'err' ? 'alert' : 'status'}
                      className={`text-xs rounded-xl px-3 py-2.5 font-medium ${
                        feedback.type === 'ok'
                          ? 'bg-[#EAF2EE] text-[#1E4735]'
                          : 'bg-[#FDF2EE] text-[#9E3B1E]'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting || !selectedFile || !teamId}
                    onClick={handleUploadAndSubmit}
                    className="w-full rounded-2xl bg-[#2D4F3E] hover:bg-[#223D2F] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm py-3 px-4 flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {submitting
                      ? 'Đang tải ảnh lên, đừng tắt trang...'
                      : !teamId
                        ? 'Chọn đội trước khi nộp'
                        : 'Nộp ảnh cho đội'}
                  </button>
                </div>
              )}

              {/* Submissions list for this spot */}
              {spotSubmissions.length > 0 && (
                <div className="pt-2 border-t border-[#EFEAE0] space-y-2">
                  <div className="text-[11px] font-bold text-[#5E6E66]">
                    Bài đã nộp tại ô #{selectedSpot.id} ({spotSubmissions.length}):
                  </div>
                  <div className="space-y-2">
                    {spotSubmissions.map((sub) => {
                      const t = teams.find((x) => x.id === sub.teamId);
                      return (
                        <div
                          key={sub.id}
                          className="rounded-xl bg-[#FAF8F4] border border-[#EAE3D7] p-2.5 flex items-center gap-2.5"
                        >
                          {sub.photoUrl && (
                            <img
                              src={sub.photoUrl}
                              alt="Ảnh đội nộp"
                              className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[#E2DBD0]"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#1E3329] truncate">
                              {t?.name || sub.teamId}
                            </div>
                            <div className="text-[10px] text-[#6B7A72] truncate">
                              {sub.submittedByName}
                              {sub.note ? ` · “${sub.note}”` : ''}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
                              sub.status === 'approved'
                                ? 'bg-[#EAF2EE] text-[#2D4F3E]'
                                : sub.status === 'rejected'
                                  ? 'bg-[#FDF2EE] text-[#9E3B1E]'
                                  : 'bg-[#FDF3E3] text-[#9C611F]'
                            }`}
                          >
                            {sub.status === 'approved' ? (
                              <>✓ Đúng{sub.bonusPoints > 0 ? ` +${sub.bonusPoints}` : ''}</>
                            ) : sub.status === 'rejected' ? (
                              '✕ Chưa đạt'
                            ) : (
                              <>
                                <Clock className="w-2.5 h-2.5" /> Chờ Gala
                              </>
                            )}
                          </span>
                        </div>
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
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
