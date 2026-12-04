// Kiểm lại QA-06, QA-07, DEC-03, QA-08 (credit) bằng API + UI
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const API = 'http://localhost:8080'; const BASE = 'http://localhost:5173';
const OUT = process.argv[2]; const res = []; const check = (n, ok, x = '') => { res.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`); console.log(res[res.length - 1]); };
const j = async (method, url, body, token) => {
  const r = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let t = await r.text(); try { t = JSON.parse(t); } catch { /* */ } return { status: r.status, body: t };
};
(async () => {
  const ts = Date.now();
  // QA-06
  const a = await j('POST', '/api/auth/register', { fullName: 'Nguyễn Văn An', email: `an1-${ts}@viway.test`, password: 'QaTest12345!' });
  const b = await j('POST', '/api/auth/register', { fullName: 'Nguyễn Văn An', email: `an2-${ts}@viway.test`, password: 'QaTest12345!' });
  check('QA-06 hai người trùng họ tên đều đăng ký được', a.status < 300 && b.status < 300, `${a.status}/${b.status}`);
  const c = await j('POST', '/api/auth/register', { fullName: 'Người Khác', email: `an1-${ts}@viway.test`, password: 'QaTest12345!' });
  check('QA-06 trùng email trả 409 tiếng Việt', c.status === 409, `${c.status} ${JSON.stringify(c.body).slice(0, 120)}`);
  // DEC-03
  const p = await j('GET', '/api/ai-packages');
  const free = (p.body.data || p.body || []).find?.((x) => /FREE/i.test(x.code || x.name || x.packageCode || ''));
  check('DEC-03 gói FREE ghi dinh dưỡng 6 lần/ngày', free && free.maxNutritionLogPerDay === 6, JSON.stringify(free || p.body).slice(0, 200));
  // QA-07: thêm món vào tủ lạnh, mở modal tạo thực đơn, bấm tạo (AI lỗi) → tủ lạnh vẫn còn
  const login = await j('POST', '/api/auth/login', { email: `an2-${ts}@viway.test`, password: 'QaTest12345!' });
  const tok = login.body?.data?.accessToken || login.body?.accessToken || login.body?.data?.token || login.body?.token;
  const uid = login.body?.user?.id;
  check('đăng nhập API lấy token', !!tok && !!uid, `uid=${uid}`);
  await j('POST', '/api/user/profile/body', { gender: 'male', age: 30, height: 172, weight: 70, goal: 'weight_loss', activityLevel: 'moderate' }, tok);
  const add = await j('POST', `/api/inventory/${uid}/add`, { foodName: 'Ức gà', quantityGrams: 300, unit: 'g', foodId: 1 }, tok);
  check('thêm 1 món tủ lạnh', add.status < 300, String(add.status) + ' ' + JSON.stringify(add.body).slice(0, 100));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'vi-VN', isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const calls = []; page.on('request', (r) => { if (r.url().includes('/api/') && r.method() !== 'GET') calls.push(r.method() + ' ' + r.url().replace(BASE, '')); });
  await page.goto(BASE + '/login');
  await page.getByPlaceholder('your@email.com').fill(`an2-${ts}@viway.test`);
  await page.locator('input[type="password"]').fill('QaTest12345!');
  await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
  await page.waitForURL(/dashboard|onboarding|welcome/); await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
  const u0 = await j('GET', '/api/user/profile/full', null, tok);
  await page.getByRole('button', { name: /TẠO KẾ HOẠCH AI/i }).first().click(); await page.waitForTimeout(1500);
  check('QA-07 modal hiện món đang có trong tủ lạnh', await page.getByText(/Ức gà/).first().isVisible().catch(() => false));
  await page.screenshot({ path: path.join(OUT, 'recheck_QA07_modal.png') });
  await page.getByRole('button', { name: /Tạo thực đơn|Tạo kế hoạch|Thử lại/ }).last().click(); await page.waitForTimeout(6000);
  const inv = await j('GET', `/api/inventory/${uid}`, null, tok);
  const items = inv.body?.data || inv.body || [];
  check('QA-07 sau khi tạo thực đơn lỗi, tủ lạnh vẫn còn món', Array.isArray(items) && items.length >= 1, `items=${Array.isArray(items) ? items.length : JSON.stringify(inv.body).slice(0, 100)}`);
  check('QA-07 không gọi /replace', !calls.some((c) => c.includes('/replace')), calls.join(', '));
  // QA-08 credit
  await page.keyboard.press('Escape');
  const dbq = require('child_process').execSync(`cd /home/claude/nura_fitness_pro-ct && psql -h localhost -U postgres -d viway_auto -tAc "select ai_used, ai_quota from users where user_id=${uid}" 2>&1 || true`).toString().trim();
  res.push('INFO ai_used sau 1 lần tạo thực đơn lỗi: ' + dbq);
  await page.getByRole('button', { name: /Tủ lạnh/ }).first().click(); await page.waitForTimeout(4000);
  const dbq2 = require('child_process').execSync(`cd /home/claude/nura_fitness_pro-ct && psql -h localhost -U postgres -d viway_auto -tAc "select ai_used, ai_quota from users where user_id=${uid}" 2>&1 || true`).toString().trim();
  res.push('INFO ai_used sau khi mở tab Tủ lạnh: ' + dbq2);
  res.push('INFO calls: ' + calls.join(', '));
  fs.writeFileSync(path.join(OUT, 'recheck.txt'), res.join('\n') + '\n');
  await browser.close();
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, 'recheck.txt'), res.join('\n') + '\nLỖI ' + e.message); process.exit(1); });
