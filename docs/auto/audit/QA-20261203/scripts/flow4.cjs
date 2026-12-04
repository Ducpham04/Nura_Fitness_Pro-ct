// QA lượt 4 — pha 4: ghi bữa ăn không AI như người dùng thật, rồi xem Tổng quan / Nhật ký / Hồ sơ có phản ánh không.
// node flow4.cjs <outdir> <mobile|desktop>   (dùng <vp>_state.json do flow.cjs tạo)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = 'http://localhost:5173';
const OUT = process.argv[2]; const VP = process.argv[3] || 'mobile';
const SIZE = VP === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const log = []; const note = (s) => { log.push(s); console.log(s); };
(async () => {
  const browser = await chromium.launch(); const mobile = VP === 'mobile';
  const ctx = await browser.newContext({ viewport: SIZE, locale: 'vi-VN', hasTouch: mobile, isMobile: mobile, storageState: path.join(OUT, `${VP}_state.json`) });
  const page = await ctx.newPage(); page.setDefaultTimeout(12000);
  const apiErr = []; const apiAll = [];
  page.on('response', async (r) => {
    if (!r.url().includes('/api/')) return;
    const line = `${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`;
    if (r.request().method() !== 'GET') { let b = ''; try { b = (await r.text()).slice(0, 250); } catch { /* */ } apiAll.push(line + ' :: ' + b); }
    if (r.status() >= 400) apiErr.push(line);
  });
  page.on('pageerror', (e) => apiErr.push('PAGEERROR ' + e.message.slice(0, 200)));
  let n = 60;
  const dump = async (name) => {
    n++; const f = `${VP}_${n}_${name}`; await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, f + '.png'), fullPage: true });
    const txt = await page.locator('body').innerText().catch(() => '');
    const hs = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    fs.writeFileSync(path.join(OUT, f + '.txt'), `URL ${page.url()}\nHSCROLL ${hs}\nAPIERR ${apiErr.join(' | ')}\nAPI ${apiAll.join('\n    ')}\n----\n${txt}`);
    note(`[${f}] url=${page.url().replace(BASE, '')} hscroll=${hs} apiErr=${apiErr.join(' | ')}`); apiErr.length = 0; apiAll.length = 0;
  };
  const tryStep = async (label, fn) => { try { await fn(); } catch (e) { note(`!! ${label}: ${e.message.split('\n')[0]}`); await dump('loi_' + label); } };
  await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(3000); await page.keyboard.press('Escape');
  await tryStep('ghi_bua', async () => {
    await page.getByRole('button', { name: /Ghi bữa nhanh/ }).click();
    await page.getByRole('button', { name: /Phở bò/ }).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Sáng', exact: true }).click();
    await page.getByRole('button', { name: /Phở bò/ }).click();
    await dump('chon_pho');
    await page.getByRole('button', { name: /Lưu bữa ăn/ }).click(); await page.waitForTimeout(2000);
    await page.getByRole('button', { name: 'Trưa', exact: true }).click().catch(() => {});
    await page.locator('#quick-meal-search').fill('com tam');
    const ct = page.getByRole('button', { name: /Cơm tấm/ }).first();
    if (await ct.isVisible().catch(() => false)) { await ct.click(); await page.getByRole('button', { name: /Lưu bữa ăn/ }).click(); await page.waitForTimeout(2000); } else note('không tìm ra "Cơm tấm" khi gõ "com tam"');
    await dump('sau_ghi_2_bua');
  });
  await page.reload(); await page.waitForTimeout(3000); await page.keyboard.press('Escape'); await dump('dinh_duong_sau_tai_lai');
  await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3000); await page.keyboard.press('Escape'); await dump('tong_quan_sau_an');
  await page.goto(BASE + '/dashboard/logbook'); await page.waitForTimeout(2500); await dump('nhat_ky_sau_an');
  await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(2500); await dump('ho_so_sau_an');
  fs.writeFileSync(path.join(OUT, `${VP}_log4.txt`), log.join('\n')); await browser.close();
})().catch((e) => { console.error('LỖI', e.message); process.exit(1); });
