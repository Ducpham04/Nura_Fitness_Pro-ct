// Phase 3: tạo lịch tập, tập hết buổi hôm nay, rồi xem Tổng quan/Hồ sơ/Nhật ký có cập nhật; cân nặng; thử thách
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = 'http://localhost:5173';
const OUT = process.argv[2]; const VP = process.argv[3] || 'mobile';
const SIZE = VP === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const log = []; const note = (s) => { log.push(s); console.log(s); };
(async () => {
  const browser = await chromium.launch();
  const mobile = VP === 'mobile';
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
  let n = 40;
  const dump = async (name) => {
    n++; const f = `${VP}_${n}_${name}`;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, f + '.png'), fullPage: true });
    const txt = await page.locator('body').innerText().catch(() => '');
    const hs = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    fs.writeFileSync(path.join(OUT, f + '.txt'), `URL ${page.url()}\nHSCROLL ${hs}\nAPIERR ${apiErr.join(' | ')}\nAPI ${apiAll.join('\n    ')}\n----\n${txt}`);
    note(`[${f}] url=${page.url().replace(BASE, '')} hscroll=${hs} apiErr=${apiErr.join(' | ')}`);
    apiErr.length = 0; apiAll.length = 0;
  };
  const tryStep = async (label, fn) => { try { await fn(); } catch (e) { note(`!! ${label}: ${e.message.split('\n')[0]}`); await dump('loi_' + label); } };

  await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
  await tryStep('tao_lich', async () => {
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).waitFor({ timeout: 30000 });
    await dump('lich_tap');
  });
  await tryStep('tap', async () => {
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).click(); await page.waitForTimeout(1200);
    const kg = page.locator('#gym-kg-input'); let sets = 0;
    for (let g = 0; g < 80; g++) {
      if (await page.getByText(/Tổng kết buổi|Báo cáo buổi|Buổi tập hoàn tất/i).first().isVisible().catch(() => false)) break;
      const skip = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(300); continue; }
      const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
      if (!(await done.isVisible().catch(() => false))) { await page.waitForTimeout(800); continue; }
      if (await kg.isVisible().catch(() => false) && !(await kg.inputValue())) await kg.fill('15');
      await done.click(); sets++; await page.waitForTimeout(1200);
    }
    note('sets=' + sets);
    await dump('cuoi_buoi');
    for (const re of [/Lưu & đóng|Lưu và đóng|Đóng báo cáo|Hoàn tất|Xong|Về lịch tập|Đóng/]) {
      const b = page.getByRole('button', { name: re }).first();
      if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(2500); break; }
    }
    await dump('sau_luu_buoi');
  });
  await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3000); await page.keyboard.press('Escape'); await dump('tong_quan_sau_tap');
  await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(2500); await dump('ho_so_sau_tap');
  await page.goto(BASE + '/dashboard/logbook'); await page.waitForTimeout(2500); await dump('nhat_ky_sau_tap');
  // cân nặng
  await page.goto(BASE + '/dashboard'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
  await tryStep('can_nang', async () => {
    await page.getByRole('button', { name: /Cập nhật thể trạng tuần này/ }).click(); await page.waitForTimeout(800);
    await page.getByRole('button', { name: '-1', exact: true }).click();
    await page.getByRole('button', { name: '-0.5', exact: true }).click();
    await dump('can_nang_modal');
    await page.getByRole('button', { name: /Lưu thể trạng/ }).click(); await page.waitForTimeout(2500);
    await page.reload(); await page.waitForTimeout(3000); await page.keyboard.press('Escape'); await dump('tong_quan_sau_can');
    await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(2500); await dump('ho_so_sau_can');
  });
  // Thử thách: tham gia
  await page.goto(BASE + '/dashboard/challenges'); await page.waitForTimeout(2500);
  await tryStep('thu_thach', async () => {
    await page.getByRole('button', { name: /Tham gia/ }).first().click(); await page.waitForTimeout(1500);
    const j = page.getByRole('button', { name: /Tham gia ngay/ });
    if (await j.isVisible().catch(() => false)) { await j.click(); await page.waitForTimeout(2500); }
    await dump('thu_thach_sau_tham_gia');
  });
  fs.writeFileSync(path.join(OUT, `${VP}_log3.txt`), log.join('\n'));
  await browser.close();
})().catch((e) => { console.error('LỖI', e.message); process.exit(1); });
