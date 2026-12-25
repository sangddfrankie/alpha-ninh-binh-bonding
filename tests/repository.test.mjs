// Nhiều người dùng cùng lúc trên lớp dữ liệu (mỗi người một phiên Supabase riêng).
import fs from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN, startMock } from './mockSupabase.mjs';

const fallback = fs.readFileSync(new URL('../public/data.json', import.meta.url), 'utf8');
const realFetch = globalThis.fetch;
let mock;

beforeAll(async () => {
  mock = await startMock();
  vi.stubEnv('VITE_SUPABASE_URL', mock.url);
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-key');
  vi.stubGlobal('fetch', (input, init) =>
    String(input) === './data.json' ? Promise.resolve(new Response(fallback)) : realFetch(input, init)
  );
});
beforeEach(() => mock.reset());
afterAll(() => mock.close());

/** Một "thiết bị": nạp lại module để có client và phiên đăng nhập riêng. */
async function device(email) {
  vi.resetModules();
  const auth = await import('../src/services/authService.ts');
  const repo = await import('../src/services/gameRepository.ts');
  const user = await auth.signInStaff(email, 'pw');
  const load = () => repo.loadGameData(false);
  return {
    user,
    repo,
    load,
    async submit(spotId, teamId, data) {
      return repo.submitSpotCheckin(data ?? (await load()), user, spotId, teamId, 'x.jpg', '');
    },
  };
}

const teamScore = (id) => mock.db.bonding_teams.find((t) => t.id === id).score;
const checkins = () => mock.db.bonding_checkins;

describe('nhân sự nộp bài', () => {
  it('30 người nộp cùng lúc vào 9 ô: không mất bài nào', async () => {
    const people = [];
    for (let i = 0; i < 30; i++) people.push(await device(`nv${i}@test.vn`));
    await Promise.all(people.map((p, i) => p.submit((i % 9) + 1, `team-${(i % 6) + 1}`)));
    expect(checkins()).toHaveLength(30);
    expect(new Set(checkins().map((c) => c.user_id)).size).toBe(30);
  });

  it('nhân sự không tự chấm được bài của mình', async () => {
    const staff = await device('nv@test.vn');
    let data = await staff.submit(1, 'team-1');
    data = await staff.load();
    await expect(staff.repo.approveCheckin(data, data.checkins[0], true)).rejects.toThrow();
    expect(teamScore('team-1')).toBe(0);
  });

  it('ô vừa bị khoá thì máy chưa kịp làm mới cũng không nộp được', async () => {
    const staff = await device('nv@test.vn');
    const stale = await staff.load();
    mock.db.bonding_photo_spots[0].status = 'locked';
    await expect(staff.submit(1, 'team-1', stale)).rejects.toThrow(/khoá|khóa/);
    expect(checkins()).toHaveLength(0);
  });

  it('lỗi máy chủ được báo bằng tiếng Việt', async () => {
    const staff = await device('nv@test.vn');
    const data = await staff.load();
    mock.fault = (method, path) =>
      method === 'POST' && path.endsWith('bonding_checkins')
        ? { status: 403, message: 'new row violates row-level security policy' }
        : null;
    await expect(staff.submit(1, 'team-1', data)).rejects.toThrow(/đăng nhập lại/i);
  });
});

describe('admin chấm bài', () => {
  async function seed(entries) {
    const staff = await device('nv@test.vn');
    for (const [spot, team] of entries) await staff.submit(spot, team);
  }

  it('bấm chấm nhiều ô của cùng một đội thật nhanh: cộng đủ điểm', async () => {
    await seed([[1, 'team-1'], [2, 'team-1'], [3, 'team-1']]);
    const admin = await device(ADMIN);
    const data = await admin.load();
    await Promise.all(data.checkins.map((c) => admin.repo.approveCheckin(data, c, true)));
    expect(teamScore('team-1')).toBe(300);
  });

  it('hai máy admin chấm cùng lúc: cộng đủ điểm', async () => {
    await seed([[1, 'team-1'], [2, 'team-1']]);
    const a = await device(ADMIN);
    const b = await device(ADMIN);
    const [da, db] = [await a.load(), await b.load()];
    await Promise.all([
      a.repo.approveCheckin(da, da.checkins.find((c) => c.spotId === 1), true),
      b.repo.approveCheckin(db, db.checkins.find((c) => c.spotId === 2), true),
    ]);
    expect(teamScore('team-1')).toBe(200);
  });

  it('một bài bị chấm trên hai máy cùng lúc: chỉ cộng một lần', async () => {
    await seed([[1, 'team-1']]);
    const a = await device(ADMIN);
    const b = await device(ADMIN);
    const [da, db] = [await a.load(), await b.load()];
    await Promise.allSettled([
      a.repo.approveCheckin(da, da.checkins[0], true),
      b.repo.approveCheckin(db, db.checkins[0], true),
    ]);
    expect(teamScore('team-1')).toBe(100);
  });

  it('hai bài trùng của một đội, chấm liền tay: chỉ cộng một lần', async () => {
    await seed([[1, 'team-1'], [1, 'team-1']]);
    const admin = await device(ADMIN);
    const data = await admin.load();
    await Promise.allSettled(data.checkins.map((c) => admin.repo.approveCheckin(data, c, true)));
    expect(teamScore('team-1')).toBe(100);
    expect(checkins().filter((c) => c.status === 'approved')).toHaveLength(1);
  });

  it('cộng tay +50 liên tiếp: không nuốt lần nào', async () => {
    const admin = await device(ADMIN);
    const data = await admin.load();
    await Promise.all([1, 2, 3, 4].map(() => admin.repo.updateTeamScore(data, 'team-2', 50)));
    expect(teamScore('team-2')).toBe(200);
  });

  it('chấm lại thì trừ đúng điểm, kể cả điểm thưởng', async () => {
    await seed([[8, 'team-3']]);
    const admin = await device(ADMIN);
    let data = await admin.load();
    await admin.repo.approveCheckin(data, data.checkins[0], true, 50);
    expect(teamScore('team-3')).toBe(200);
    data = await admin.load();
    await admin.repo.revertCheckin(data, data.checkins[0]);
    expect(teamScore('team-3')).toBe(0);
    expect(checkins()[0].status).toBe('pending');
  });

  it('chấm nhiều đội cùng một ô: danh sách hoàn thành không mất đội nào', async () => {
    await seed([[1, 'team-1'], [1, 'team-2'], [1, 'team-3']]);
    const admin = await device(ADMIN);
    const data = await admin.load();
    await Promise.all(data.checkins.map((c) => admin.repo.approveCheckin(data, c, true)));
    expect([...mock.db.bonding_photo_spots[0].completed_by_teams].sort()).toEqual([
      'team-1', 'team-2', 'team-3',
    ]);
  });

  it('lỗi khi cộng điểm thì bài trở về chờ chấm', async () => {
    await seed([[1, 'team-1']]);
    const admin = await device(ADMIN);
    const data = await admin.load();
    mock.fault = (method, path) =>
      method === 'PATCH' && path.endsWith('bonding_teams') ? { status: 500, message: 'boom' } : null;
    await expect(admin.repo.approveCheckin(data, data.checkins[0], true)).rejects.toThrow();
    expect(checkins()[0].status).toBe('pending');
    expect(teamScore('team-1')).toBe(0);
  });
});
