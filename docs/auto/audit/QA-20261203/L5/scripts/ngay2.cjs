// Xem kcal dự kiến của ngày tập khác (bấm ô ngày 4 trong lịch tháng). node ngay2.cjs ../out mobile
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = 'http://localhost:5173'; const OUT = process.argv[2]; const VP = process.argv[3] || 'mobile';
const SIZE = VP === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
(async () => {
  const b = await chromium.launch(); const m = VP === 'mobile';
  const ctx = await b.newContext({ viewport: SIZE, locale: 'vi-VN', hasTouch: m, isMobile: m, storageState: path.join(OUT, `${VP}_state.json`) });
  const p = await ctx.newPage(); const api = [];
  p.on('response', async (r) => { if (r.url().includes('/api/') && r.url().includes('train')) { let t=''; try { t = (await r.text()).slice(0, 400); } catch {} api.push(r.status()+' '+r.url().replace(BASE,'')+' :: '+t); } });
  await p.goto(BASE + '/dashboard/workout'); await p.waitForTimeout(3500); await p.keyboard.press('Escape');
  const cell = p.getByText('0/3', { exact: true }).first();
  await cell.scrollIntoViewIfNeeded(); await cell.click(); await p.waitForTimeout(2000);
  await p.screenshot({ path: path.join(OUT, `${VP}_70_ngay_4_12.png`), fullPage: true });
  fs.writeFileSync(path.join(OUT, `${VP}_70_ngay_4_12.txt`), api.join('\n') + '\n----\n' + await p.locator('body').innerText());
  await b.close();
})();
