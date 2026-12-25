import { friendlyError } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  CheckinItem,
  EventConfig,
  GameData,
  GrillPrompt,
  PhotoSpot,
  PhotoSpotStatus,
  SecretMission,
  SpotDecoderGame,
  StaffProfile,
  Team,
} from '../types/game';

const LOCAL_OVERRIDE_KEY = 'alpha_bonding_local_state_v4';
const DUPLICATE_MESSAGE =
  'Đội này đã được chấm ĐÚNG ở ô này rồi. Hãy bấm "Sai" cho bài nộp trùng.';

async function fetchFallbackJson(): Promise<GameData> {
  const res = await fetch('./data.json', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Không thể tải dữ liệu mặc định (data.json).');
  }
  const raw = (await res.json()) as Omit<GameData, 'checkins' | 'source'>;
  const fallback: GameData = {
    ...raw,
    lateArrivals: raw.lateArrivals || [],
    checkins: [],
    source: 'local',
  };

  try {
    const saved = localStorage.getItem(LOCAL_OVERRIDE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<GameData>;
      return {
        ...fallback,
        ...parsed,
        lateArrivals: fallback.lateArrivals,
        source: 'local',
      };
    }
  } catch {
    // ignore
  }

  return fallback;
}

function persistLocalOverride(data: GameData): void {
  try {
    localStorage.setItem(LOCAL_OVERRIDE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function resetLocalOverride(): void {
  try {
    localStorage.removeItem(LOCAL_OVERRIDE_KEY);
  } catch {
    // ignore
  }
}

export async function loadGameData(isDemoSession: boolean): Promise<GameData> {
  const fallback = await fetchFallbackJson();

  if (isDemoSession || !isSupabaseConfigured || !supabase) {
    return fallback;
  }

  // Phiên đăng nhập thật: KHÔNG rơi về dữ liệu local khi lỗi mạng,
  // nếu không ảnh nộp chỉ nằm trên máy người chơi mà vẫn báo thành công.
  const loadError = new Error('Không tải được dữ liệu từ máy chủ. Kiểm tra mạng rồi thử lại.');
  {
    const [configRes, teamsRes, spotsRes, missionsRes, promptsRes, checkinsRes] = await Promise.all([
      supabase.from('bonding_event_config').select('*').eq('event_key', 'ninh_binh_2026').maybeSingle(),
      supabase.from('bonding_teams').select('*').order('sort_order', { ascending: true }),
      supabase.from('bonding_photo_spots').select('*').order('id', { ascending: true }),
      supabase.from('bonding_secret_missions').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('bonding_grill_prompts')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase.from('bonding_checkins').select('*').order('created_at', { ascending: false }),
    ]);

    if (teamsRes.error || spotsRes.error || checkinsRes.error) {
      throw loadError;
    }

    const event: EventConfig = configRes.data
      ? {
          title: String(configRes.data.title || fallback.event.title),
          dateRange: String(configRes.data.date_range || fallback.event.dateRange),
          galaTime: String(configRes.data.gala_time || fallback.event.galaTime),
          zaloGroupUrl: String(configRes.data.zalo_group_url || fallback.event.zaloGroupUrl),
          budgetNote: String(configRes.data.budget_note || fallback.event.budgetNote),
        }
      : fallback.event;

    const teams: Team[] =
      teamsRes.data && teamsRes.data.length > 0
        ? teamsRes.data.map((row) => ({
            id: String(row.id),
            name: String(row.name),
            colorHex: String(row.color_hex || '#2D4F3E'),
            score: Number(row.score || 0),
            members: Array.isArray(row.members) ? row.members.map(String) : [],
          }))
        : fallback.teams;

    const photoGrid: PhotoSpot[] =
      spotsRes.data && spotsRes.data.length === 9
        ? spotsRes.data.map((row) => {
            const fb = fallback.photoGrid.find((x) => x.id === Number(row.id));
            return {
              id: Number(row.id),
              title: String(row.title || fb?.title || `Ô #0${row.id}`),
              subtitle: String(row.subtitle || fb?.subtitle || ''),
              secretLocation: String(row.secret_location || fb?.secretLocation || ''),
              imageUrl: String(row.image_url || fb?.imageUrl || `./images/spot-${row.id}.jpg`),
              points: Number(row.points || fb?.points || 100),
              hint: String(row.hint || fb?.hint || ''),
              decoderGame: (row.decoder_game as SpotDecoderGame | undefined) || fb?.decoderGame,
              status: (row.status as PhotoSpotStatus) || 'open',
              isSpecialSlot: Boolean(row.is_special_slot) || Number(row.id) === 8,
              completedByTeams: Array.isArray(row.completed_by_teams)
                ? row.completed_by_teams.map(String)
                : [],
            };
          })
        : fallback.photoGrid;

    const secretMissions: SecretMission[] =
      missionsRes.data && missionsRes.data.length > 0
        ? missionsRes.data.map((row) => ({
            id: String(row.id),
            title: String(row.title),
            unlocked: Boolean(row.unlocked),
            unlockTime: String(row.unlock_time || ''),
            targetScope: String(row.target_scope || 'Toàn đội'),
            description: String(row.description || ''),
            points: Number(row.points || 150),
          }))
        : fallback.secretMissions;

    const grillMePrompts: GrillPrompt[] =
      promptsRes.data && promptsRes.data.length > 0
        ? promptsRes.data.map((row) => ({
            id: String(row.id),
            category: (row.category as GrillPrompt['category']) || 'general',
            prompt: String(row.prompt),
          }))
        : fallback.grillMePrompts;

    const checkins: CheckinItem[] =
      checkinsRes.data && checkinsRes.data.length > 0
        ? checkinsRes.data.map((row) => ({
            id: String(row.id),
            spotId: Number(row.spot_id),
            teamId: String(row.team_id),
            userId: String(row.user_id),
            submittedByName: String(row.submitted_by_name || ''),
            photoUrl: String(row.photo_url || ''),
            note: String(row.note || ''),
            bonusPoints: Number(row.bonus_points || 0),
            status: (row.status as CheckinItem['status']) || 'pending',
            createdAt: String(row.created_at),
          }))
        : [];

    return {
      event,
      photoGrid,
      secretMissions,
      grillMePrompts,
      teams,
      lateArrivals: fallback.lateArrivals,
      prizes: fallback.prizes,
      checkins,
      source: 'supabase',
    };
  }
}

/** Các thao tác chấm điểm trên một máy chạy lần lượt, bấm nhanh không đè điểm lên nhau. */
let adminQueue: Promise<unknown> = Promise.resolve();
function inTurn<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return (...args: A) => {
    const run = adminQueue.then(() => fn(...args));
    adminQueue = run.catch(() => undefined);
    return run;
  };
}

/** Chỉ ghi điểm khi điểm chưa bị máy khác đổi kể từ lúc đọc; bị đổi thì đọc lại. */
async function addTeamScore(teamId: string, delta: number): Promise<void> {
  if (!supabase) return;
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data: row, error: readErr } = await supabase
      .from('bonding_teams')
      .select('score')
      .eq('id', teamId)
      .single();
    if (readErr) throw new Error(`Không thể đọc điểm đội: ${readErr.message}`);

    const { data, error } = await supabase
      .from('bonding_teams')
      .update({
        score: Math.max(0, Number(row.score || 0) + delta),
        updated_at: new Date().toISOString(),
      })
      .eq('id', teamId)
      .eq('score', row.score)
      .select('id');
    if (error) throw new Error(`Không thể cập nhật điểm: ${error.message}`);
    if (data?.length) return;
  }
  throw new Error('Không thể cập nhật điểm: không có quyền hoặc máy khác đang chấm liên tục.');
}

/** Đọc danh sách mới nhất rồi mới thêm/bớt đội, không ghi đè bằng bản cũ trên màn hình. */
async function setTeamCompleted(spotId: number, teamId: string, done: boolean): Promise<void> {
  if (!supabase) return;
  const { data: row, error: readErr } = await supabase
    .from('bonding_photo_spots')
    .select('completed_by_teams')
    .eq('id', spotId)
    .single();
  if (readErr) return console.warn('completed_by_teams:', readErr.message);
  const others = (Array.isArray(row.completed_by_teams) ? row.completed_by_teams : []).filter(
    (id: string) => id !== teamId
  );
  const { error } = await supabase
    .from('bonding_photo_spots')
    .update({ completed_by_teams: done ? [...others, teamId] : others })
    .eq('id', spotId);
  if (error) console.warn('completed_by_teams:', error.message);
}

export const updateTeamScore = inTurn(async function (
  currentData: GameData,
  teamId: string,
  delta: number
): Promise<GameData> {
  const nextTeams = currentData.teams.map((t) =>
    t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t
  );
  const target = nextTeams.find((t) => t.id === teamId);

  if (currentData.source === 'supabase' && target) {
    await addTeamScore(teamId, delta);
  }

  const next = { ...currentData, teams: nextTeams };
  if (currentData.source === 'local') persistLocalOverride(next);
  return next;
});

export async function updatePhotoSpotStatus(
  currentData: GameData,
  spotId: number,
  status: PhotoSpotStatus
): Promise<GameData> {
  const nextGrid = currentData.photoGrid.map((s) => (s.id === spotId ? { ...s, status } : s));

  if (currentData.source === 'supabase' && supabase) {
    const { error } = await supabase
      .from('bonding_photo_spots')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', spotId);
    if (error) throw new Error(`Không thể cập nhật trạng thái ô ảnh: ${error.message}`);
  }

  const next = { ...currentData, photoGrid: nextGrid };
  if (currentData.source === 'local') persistLocalOverride(next);
  return next;
}

const REQUEST_TIMEOUT_MS = 30000;

function timeoutSignal(): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return controller.signal;
}

/** Hỏi máy chủ trước khi nộp: ô có thể vừa bị khoá mà điện thoại chưa làm mới. */
export async function ensureSpotOpen(spotId: number): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase
    .from('bonding_photo_spots')
    .select('status')
    .eq('id', spotId)
    .abortSignal(timeoutSignal())
    .maybeSingle();
  if (error) throw new Error(friendlyError(error.message));
  if (data?.status === 'locked') throw new Error('Ô này vừa bị khoá, BTC không nhận thêm bài.');
}

export async function submitSpotCheckin(
  currentData: GameData,
  user: StaffProfile,
  spotId: number,
  teamId: string,
  photoUrl: string,
  note: string
): Promise<GameData> {
  const newCheckin: CheckinItem = {
    id: crypto.randomUUID ? crypto.randomUUID() : `chk-${Date.now()}`,
    spotId,
    teamId,
    userId: user.id,
    submittedByName: user.fullName,
    photoUrl,
    note: note.trim(),
    bonusPoints: 0,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (currentData.source === 'supabase' && supabase) {
    await ensureSpotOpen(spotId);
    const { data, error } = await supabase
      .from('bonding_checkins')
      .insert({
        spot_id: spotId,
        team_id: teamId,
        user_id: user.id,
        submitted_by_name: user.fullName,
        photo_url: photoUrl,
        note: note.trim(),
        bonus_points: 0,
        status: 'pending',
      })
      .select()
      .abortSignal(timeoutSignal())
      .single();

    if (error) throw new Error(friendlyError(error.message));
    if (data) {
      newCheckin.id = String(data.id);
      newCheckin.createdAt = String(data.created_at);
    }
  }

  const next = {
    ...currentData,
    checkins: [newCheckin, ...currentData.checkins],
  };
  if (currentData.source === 'local') persistLocalOverride(next);
  return next;
}

export const approveCheckin = inTurn(async function (
  currentData: GameData,
  checkin: CheckinItem,
  approve: boolean,
  bonusPoints: number = 0
): Promise<GameData> {
  const newStatus = approve ? 'approved' : 'rejected';
  const spot = currentData.photoGrid.find((s) => s.id === checkin.spotId);
  const pointsToAdd = approve && spot ? spot.points + bonusPoints : 0;

  const alreadyApproved = currentData.checkins.some(
    (c) =>
      c.id !== checkin.id &&
      c.teamId === checkin.teamId &&
      c.spotId === checkin.spotId &&
      c.status === 'approved'
  );
  if (approve && alreadyApproved) throw new Error(DUPLICATE_MESSAGE);

  let next = {
    ...currentData,
    checkins: currentData.checkins.map((c) =>
      c.id === checkin.id
        ? {
            ...c,
            status: newStatus as CheckinItem['status'],
            bonusPoints: approve ? bonusPoints : 0,
          }
        : c
    ),
  };

  if (approve && spot) {
    const updatedCompleted = spot.completedByTeams.includes(checkin.teamId)
      ? spot.completedByTeams
      : [...spot.completedByTeams, checkin.teamId];

    next = {
      ...next,
      photoGrid: next.photoGrid.map((s) =>
        s.id === spot.id ? { ...s, completedByTeams: updatedCompleted } : s
      ),
      teams: next.teams.map((t) =>
        t.id === checkin.teamId ? { ...t, score: t.score + pointsToAdd } : t
      ),
    };
  }

  if (currentData.source === 'supabase' && supabase) {
    if (approve) {
      const { data: dup, error: dupErr } = await supabase
        .from('bonding_checkins')
        .select('id')
        .eq('team_id', checkin.teamId)
        .eq('spot_id', checkin.spotId)
        .eq('status', 'approved')
        .limit(1);
      if (dupErr) throw new Error(`Không thể chấm bài: ${dupErr.message}`);
      if (dup?.length) throw new Error(DUPLICATE_MESSAGE);
    }

    // Chỉ chấm bài còn "pending": bấm 2 lần / 2 máy không cộng điểm 2 lần.
    const { data: updated, error: chkErr } = await supabase
      .from('bonding_checkins')
      .update({ status: newStatus, bonus_points: approve ? bonusPoints : 0 })
      .eq('id', checkin.id)
      .eq('status', 'pending')
      .select('id');
    // 23505: chỉ mục chống trùng trên máy chủ (hai máy chấm hai bài trùng cùng lúc).
    if (chkErr?.code === '23505') throw new Error(DUPLICATE_MESSAGE);
    if (chkErr) throw new Error(`Không thể chấm bài: ${chkErr.message}`);
    if (!updated?.length) throw new Error('Bài này đã được chấm trước đó.');

    if (approve && spot) {
      try {
        await addTeamScore(checkin.teamId, pointsToAdd);
      } catch (err) {
        // Trả bài về "chờ chấm" để chấm lại được, không mất điểm âm thầm.
        await supabase
          .from('bonding_checkins')
          .update({ status: 'pending', bonus_points: 0 })
          .eq('id', checkin.id);
        throw err;
      }

      await setTeamCompleted(spot.id, checkin.teamId, true);
    }
  } else {
    persistLocalOverride(next);
  }

  return next;
});

/** Hủy kết quả chấm (bấm nhầm trên sân khấu): trả bài về "chờ chấm" và trừ lại điểm. */
export const revertCheckin = inTurn(async function (
  currentData: GameData,
  checkin: CheckinItem
): Promise<GameData> {
  const spot = currentData.photoGrid.find((s) => s.id === checkin.spotId);
  const points = checkin.status === 'approved' && spot ? spot.points + checkin.bonusPoints : 0;
  const next: GameData = {
    ...currentData,
    checkins: currentData.checkins.map((c) =>
      c.id === checkin.id ? { ...c, status: 'pending', bonusPoints: 0 } : c
    ),
    teams: currentData.teams.map((t) =>
      t.id === checkin.teamId ? { ...t, score: Math.max(0, t.score - points) } : t
    ),
  };

  if (currentData.source === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('bonding_checkins')
      .update({ status: 'pending', bonus_points: 0 })
      .eq('id', checkin.id)
      .eq('status', checkin.status)
      .select('id');
    if (error) throw new Error(`Không thể chấm lại: ${error.message}`);
    if (!data?.length) throw new Error('Bài này vừa được thay đổi, hãy tải lại.');

    if (points > 0) {
      try {
        await addTeamScore(checkin.teamId, -points);
        await setTeamCompleted(checkin.spotId, checkin.teamId, false);
      } catch (err) {
        await supabase
          .from('bonding_checkins')
          .update({ status: checkin.status, bonus_points: checkin.bonusPoints })
          .eq('id', checkin.id);
        throw err;
      }
    }
  } else {
    persistLocalOverride(next);
  }

  return next;
});
