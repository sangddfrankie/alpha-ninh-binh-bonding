// Chạy thử trên trình duyệt thật (Google Chrome cài sẵn) với nhiều người cùng lúc, Supabase giả.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN, startMock } from './mockSupabase.mjs';

let mock, vite, browser, base, photo;
const contexts = [];
const pageErrors = [];
const PHONE = { width: 375, height: 740 };
const LAPTOP = { width: 1280, height: 720 };

beforeAll(async () => {
  mock = await startMock();
  process.env.VITE_SUPABASE_URL = mock.url;
  process.env.VITE_SUPABASE_ANON_KEY = 'test-key';
  vite = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
  await vite.listen();
  base = `http://127.0.0.1:${vite.httpServer.address().port}/`;
  browser = await chromium.launch({ channel: 'chrome' });

  const page = await browser.newPage();
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 3000;
    c.height = 4000;
    const x = c.getContext('2d');
    for (let i = 0; i < 400; i++) {
      x.fillStyle = `hsl(${i * 37},60%,50%)`;
      x.fillRect((i * 173) % 2900, (i * 311) % 3900, 300, 300);
    }
    return c.toDataURL('image/jpeg', 0.95).split(',')[1];
  });
  photo = { name: 'anh.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
  await page.close();
});

beforeEach(async () => {
  await Promise.all(contexts.splice(0).map((c) => c.close()));
  mock.reset();
  pageErrors.length = 0;
});

afterAll(async () => {
  await browser?.close();
  await vite?.close();
  await mock?.close();
});

/** Một người dùng = một trình duyệt riêng. Chặn mọi truy cập ra ngoài máy này. */
async function openAs(email, viewport = PHONE) {
  const context = await browser.newContext({ viewport });
  contexts.push(context);
  await context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
  const page = await context.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) pageErrors.push(m.text());
  });
  page.setDefaultTimeout(8000);
  await page.goto(base);
  await page.fill('#staff-email', email);
  await page.fill('#staff-password', 'pw');
  await page.click('button[type=submit]');
  if (!email.startsWith('parent')) await page.waitForSelector('#photo-grid');
  return page;
}

const modal = (page) => page.getByRole('dialog');
const openSpot = (page, id) => page.locator('#photo-grid button', { has: page.locator(`img[alt$="#${id}"]`) }).click();

async function submit(page, spotId, teamIndex = 1) {
  await openSpot(page, spotId);
  await modal(page).locator('select').selectOption({ index: teamIndex });
  await modal(page).locator('input[type=file]').setInputFiles(photo);
  await modal(page).getByRole('button', { name: 'Nộp ảnh cho đội' }).click();
  await modal(page).getByText('Đã tải ảnh lên thành công').waitFor();
}

const reload = (page) => page.getByTitle('Làm mới dữ liệu').click();
const openDrawer = (page) => page.getByRole('button', { name: /Chấm Gala/ }).click();
const teamScore = (id) => mock.db.bonding_teams.find((t) => t.id === id).score;

describe('nhiều người cùng dùng', () => {
  it('12 điện thoại cùng nộp ảnh, admin thấy đủ và ảnh đã được nén', async () => {
    const staff = [];
    for (let i = 0; i < 12; i++) staff.push(await openAs(`nv${i}@test.vn`));
    await Promise.all(staff.map((p, i) => submit(p, (i % 9) + 1, (i % 6) + 1)));
    expect(mock.db.bonding_checkins).toHaveLength(12);
    expect(mock.files.size).toBe(12);
    for (const file of mock.files.values()) expect(file.length).toBeLessThan(600_000);

    const admin = await openAs(ADMIN, LAPTOP);
    await openDrawer(admin);
    await admin.getByText('Duyệt ảnh các đội (12 chờ chấm)').waitFor();
    expect(pageErrors).toEqual([]);
  });

  it('người cùng đội được báo đội đã nộp trước khi nộp đè', async () => {
    const a = await openAs('a@test.vn');
    await submit(a, 1, 1);
    const b = await openAs('b@test.vn');
    await openSpot(b, 1);
    await modal(b).locator('select').selectOption({ index: 1 });
    await modal(b).getByText(/Đội này đã nộp ảnh ở ô này/).waitFor();
  });

  it('admin khoá ô: điện thoại đang mở form không nộp được', async () => {
    const staff = await openAs('a@test.vn');
    await openSpot(staff, 2);
    await modal(staff).locator('select').selectOption({ index: 1 });
    await modal(staff).locator('input[type=file]').setInputFiles(photo);
    mock.db.bonding_photo_spots[1].status = 'locked';
    await modal(staff).getByRole('button', { name: 'Nộp ảnh cho đội' }).click();
    await modal(staff).getByText(/khoá|khóa/).first().waitFor();
    expect(mock.db.bonding_checkins).toHaveLength(0);
  });
});

describe('tải ảnh', () => {
  it('trên điện thoại, ảnh mẫu không chiếm quá nửa màn hình', async () => {
    const page = await openAs('a@test.vn');
    await openSpot(page, 1);
    const image = await modal(page).locator('img').first().boundingBox();
    expect(image.height).toBeLessThanOrEqual(PHONE.height * 0.4);
  });

  it('máy chủ lỗi: báo tiếng Việt, giữ ảnh, bấm lại là được', async () => {
    const page = await openAs('a@test.vn');
    mock.fault = (method, path) =>
      path.startsWith('/storage/v1/object/bonding') ? { status: 500, message: 'Internal Server Error' } : null;
    await openSpot(page, 3);
    await modal(page).locator('select').selectOption({ index: 1 });
    await modal(page).locator('input[type=file]').setInputFiles(photo);
    await modal(page).getByRole('button', { name: 'Nộp ảnh cho đội' }).click();
    await modal(page).getByRole('alert').waitFor();
    expect(await modal(page).getByRole('alert').textContent()).not.toContain('Internal Server Error');
    mock.fault = null;
    await modal(page).getByRole('button', { name: 'Nộp ảnh cho đội' }).click();
    await modal(page).getByText('Đã tải ảnh lên thành công').waitFor();
  });

  it('chọn nhầm tệp không phải ảnh thì bị từ chối', async () => {
    const page = await openAs('a@test.vn');
    await openSpot(page, 1);
    await modal(page).locator('input[type=file]').setInputFiles({
      name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF'),
    });
    await modal(page).getByText('Vui lòng chọn tệp ảnh').waitFor();
  });

  it('tự làm mới trong lúc dùng không nhân đôi bài nộp', async () => {
    const page = await openAs('a@test.vn');
    await submit(page, 1);
    await page.keyboard.press('Escape');
    await modal(page).waitFor({ state: 'detached' });
    await reload(page);
    await openSpot(page, 1);
    await modal(page).getByText('Bài đã nộp tại ô #1 (1)').waitFor();
    expect(pageErrors).toEqual([]);
  });
});

describe('admin và đêm Gala', () => {
  async function seedTwice() {
    const staff = await openAs('a@test.vn');
    await submit(staff, 1, 1);
    await staff.keyboard.press('Escape');
    await submit(staff, 2, 1);
  }

  it('chấm lại phải hỏi xác nhận', async () => {
    await seedTwice();
    const admin = await openAs(ADMIN, LAPTOP);
    await openDrawer(admin);
    await admin.getByRole('button', { name: 'Đúng', exact: true }).first().click();
    await admin.getByText(/Đã chấm ĐÚNG cho bài nộp/).waitFor();
    await admin.getByRole('button', { name: /^Tất cả \(/ }).click();
    let asked = '';
    admin.once('dialog', (d) => {
      asked = d.message();
      void d.dismiss();
    });
    await admin.getByRole('button', { name: 'Chấm lại' }).click();
    await admin.waitForTimeout(300);
    expect(asked).toContain('Chấm lại');
    expect(teamScore('team-1')).toBeGreaterThan(0);
  });

  it('trình chiếu: đi hết các slide, chấm và chấm lại ngay trên màn chiếu', async () => {
    await seedTwice();
    const admin = await openAs(ADMIN, LAPTOP);
    await admin.getByRole('button', { name: 'Trình chiếu', exact: true }).click();
    await admin.keyboard.press('ArrowRight');
    await admin.getByRole('button', { name: 'Đúng', exact: true }).click();
    await admin.getByText(/✓ Đúng · \+100đ/).waitFor();
    admin.once('dialog', (d) => void d.accept());
    await admin.getByRole('button', { name: 'Chấm lại' }).click();
    await admin.getByRole('button', { name: 'Đúng', exact: true }).click();
    await admin.getByText(/✓ Đúng · \+100đ/).waitFor();
    for (let i = 0; i < 30; i++) await admin.keyboard.press('ArrowRight');
    await admin.getByText('Bảng xếp hạng chung cuộc').waitFor();
    await admin.getByText('100 đ', { exact: true }).last().waitFor();
    expect(teamScore('team-1')).toBe(100);
    expect(pageErrors).toEqual([]);
  });
});

describe('đăng nhập và màn hình nhỏ', () => {
  it('phụ huynh và sai mật khẩu bị từ chối bằng câu dễ hiểu', async () => {
    const parent = await openAs('parent@test.vn');
    await parent.getByText('chưa được cấp quyền').waitFor();
    await parent.fill('#staff-email', 'a@test.vn');
    await parent.fill('#staff-password', 'wrong');
    await parent.click('button[type=submit]');
    await parent.getByText('Email hoặc mật khẩu chưa chính xác').waitFor();
  });

  it('màn 320px không tràn ngang, nút đầu trang đủ lớn để bấm', async () => {
    const page = await openAs(ADMIN, { width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    for (const button of await page.locator('header button:visible').all()) {
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(36);
    }
  });
});
