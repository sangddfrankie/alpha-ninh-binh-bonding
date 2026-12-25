// Supabase giả chạy trong bộ nhớ, mô phỏng đúng các luật quyền trong supabase/bonding-game-setup.sql.
// Chỉ dùng cho test: không bao giờ chạm dữ liệu thật.
import http from 'node:http';
import fs from 'node:fs';

export const ADMIN = 'sangdd.frankie@gmail.com';
const data = JSON.parse(fs.readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));

const uid = (email) => `user-${email}`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

export async function startMock(port = 0) {
  const state = {};
  let seq = 0;

  state.reset = () => {
    seq = 0;
    state.files = new Map();
    /** Gây lỗi có chủ đích: (method, path) => null | { status, message } | { delay } */
    state.fault = null;
    state.db = {
      bonding_event_config: [],
      bonding_teams: data.teams.map((t, i) => ({
        id: t.id, name: t.name, color_hex: t.colorHex, score: 0, members: t.members, sort_order: i,
      })),
      bonding_photo_spots: data.photoGrid.map((s) => ({
        id: s.id, title: s.title, subtitle: s.subtitle, secret_location: s.secretLocation,
        image_url: s.imageUrl, points: s.points, hint: s.hint, decoder_game: s.decoderGame ?? null,
        status: 'open', is_special_slot: s.id === 8, completed_by_teams: [],
      })),
      bonding_secret_missions: [],
      bonding_grill_prompts: [],
      bonding_checkins: [],
    };
  };
  state.reset();

  const emailOf = (req) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '');
    try {
      return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).email || '';
    } catch {
      return '';
    }
  };
  const roleOf = (email) => (email.startsWith('parent') ? 'parent' : 'teacher');
  const isStaff = (email) => email !== '' && (email === ADMIN || roleOf(email) === 'teacher');

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      const body = Buffer.concat(chunks);
      const url = new URL(req.url, 'http://mock');
      const path = url.pathname;
      const cors = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
      };
      const send = (code, obj) => {
        res.writeHead(code, { 'content-type': 'application/json', ...cors });
        res.end(JSON.stringify(obj));
      };
      const deny = (message) => send(403, { code: '42501', message });
      if (req.method === 'OPTIONS') return send(200, {});

      const fault = state.fault?.(req.method, path);
      if (fault?.delay) await new Promise((r) => setTimeout(r, fault.delay));
      if (fault?.status) return send(fault.status, { message: fault.message, error: fault.message });

      if (path === '/auth/v1/token') {
        const { email, password } = JSON.parse(body.toString() || '{}');
        if (!email || password === 'wrong') {
          return send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        }
        const exp = Math.floor(Date.now() / 1000) + 36000;
        const user = { id: uid(email), email, aud: 'authenticated', role: 'authenticated' };
        return send(200, {
          access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: user.id, email, exp })}.sig`,
          refresh_token: 'r', token_type: 'bearer', expires_in: 36000, expires_at: exp, user,
        });
      }
      const email = emailOf(req);
      if (path === '/auth/v1/logout') return send(204, {});
      if (path.startsWith('/auth/v1')) return send(200, { id: uid(email), email });

      const PUBLIC = '/storage/v1/object/public/bonding-photos/';
      if (path.startsWith(PUBLIC)) {
        const file = state.files.get(path.slice(PUBLIC.length));
        res.writeHead(file ? 200 : 404, { 'content-type': 'image/jpeg', ...cors });
        return res.end(file);
      }
      const UPLOAD = '/storage/v1/object/bonding-photos/';
      if (path.startsWith(UPLOAD)) {
        if (!isStaff(email)) return deny('new row violates row-level security policy');
        const start = body.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
        const end = body.lastIndexOf(Buffer.from([0xff, 0xd9]));
        state.files.set(path.slice(UPLOAD.length), start >= 0 ? body.subarray(start, end + 2) : body);
        return send(200, { Key: path.slice(UPLOAD.length) });
      }

      const table = path.replace('/rest/v1/', '');
      const single = String(req.headers.accept).includes('vnd.pgrst.object');
      const reply = (rows) => {
        if (!single) return send(200, rows);
        if (rows.length === 1) return send(200, rows[0]);
        return send(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' });
      };

      if (table === 'profiles') {
        const who = (url.searchParams.get('id') || '').replace('eq.user-', '');
        return reply([{ id: uid(who), email: who, full_name: who.split('@')[0], role: roleOf(who) }]);
      }
      const rows = state.db[table];
      if (!rows) return send(404, { message: 'no table' });

      const filters = [...url.searchParams].filter(([, v]) => /^(eq|neq)\./.test(v));
      const matches = rows.filter((r) =>
        filters.every(([k, v]) =>
          v.startsWith('eq.') ? String(r[k]) === v.slice(3) : String(r[k]) !== v.slice(4)
        )
      );

      if (req.method === 'GET') {
        let out = isStaff(email) ? [...matches] : [];
        const [column, direction] = (url.searchParams.get('order') || '').split('.');
        if (column) {
          out.sort((a, b) => (a[column] > b[column] ? 1 : a[column] < b[column] ? -1 : 0));
          if (direction === 'desc') out.reverse();
        }
        if (url.searchParams.has('limit')) out = out.slice(0, Number(url.searchParams.get('limit')));
        return reply(out.map((r) => structuredClone(r)));
      }
      if (req.method === 'POST') {
        const row = JSON.parse(body.toString());
        if (
          table !== 'bonding_checkins' || !isStaff(email) || row.user_id !== uid(email) ||
          row.status !== 'pending' || row.bonus_points !== 0
        ) {
          return deny(`new row violates row-level security policy for table "${table}"`);
        }
        const created = {
          id: `chk-${++seq}`,
          created_at: new Date(Date.UTC(2026, 11, 26, 0, 0, seq)).toISOString(),
          ...row,
        };
        rows.unshift(created);
        return reply([created]);
      }
      // PATCH / DELETE: chỉ admin. Người khác nhận danh sách rỗng, giống RLS thật.
      const allowed = email === ADMIN ? matches : [];
      if (req.method === 'PATCH') {
        allowed.forEach((r) => Object.assign(r, JSON.parse(body.toString())));
        return reply(allowed.map((r) => structuredClone(r)));
      }
      send(405, {});
    });
  });

  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  state.url = `http://127.0.0.1:${server.address().port}`;
  state.close = () => new Promise((r) => server.close(r));
  return state;
}
