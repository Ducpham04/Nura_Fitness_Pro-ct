// DEC-04: màu nhấn chuẩn #D4FF00 (Q04). Chạy với backend thật.
// node dec04-check.cjs <outdir> [desktop|mobile|all] [before]
// Đăng ký tài khoản mới → onboarding → chụp Tổng quan, Tập luyện, Dinh dưỡng, Hồ sơ (nền tối mặc định)
// rồi đo màu nền thật của nút chính, biến CSS --color-lime và lớp bg-lime/text-lime.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; const BEFORE = process.argv[4] === 'before';
fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const ACCENT = 'rgb(212, 255, 0)';
const OLD = ['rgb(204, 255, 0)', 'rgb(214, 255, 61)'];

// Mọi phần tử đang hiện có màu nền/chữ/viền là màu nhấn cũ (#CCFF00 hoặc #d6ff3d)
const oldColorEls = (page) => page.evaluate((OLD) => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    for (const p of ['backgroundColor', 'color', 'borderTopColor', 'fill', 'stroke']) {
      if (OLD.includes(s[p])) { out.push(`${el.tagName.toLowerCase()}.${p}`); break; }
    }
  }
  return out;
}, OLD);

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const tag = BEFORE ? '0_truoc' : '1_sau';
    for (const [name, url] of [['tongquan', '/dashboard'], ['tapluyen', '/dashboard/workout'], ['dinhduong', '/dashboard/diet'], ['hoso', '/dashboard/profile']]) {
      await page.goto(BASE + url); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
      await page.screenshot({ path: path.join(OUT, `${vp}_${tag}_${name}.png`) });
      if (BEFORE) continue;
      const lime = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-lime').trim().toLowerCase());
      check(`${vp} ${name}: --color-lime = #d4ff00`, lime === '#d4ff00', lime);
      const old = await oldColorEls(page);
      check(`${vp} ${name}: không còn phần tử màu nhấn cũ`, old.length === 0, old.slice(0, 6).join(', '));
      check(`${vp} ${name}: không tràn ngang`, await noHScroll(page));
      // Nút chính (teal ở chế độ sáng) trên nền tối phải là màu nhấn, chữ đen
      const prim = await page.evaluate(() => [...document.querySelectorAll('button.bg-teal-600, button.bg-teal-700')]
        .filter(b => b.getBoundingClientRect().width > 0)
        .map(b => { const s = getComputedStyle(b); return `${(b.innerText || '').trim().slice(0, 24)}|${s.backgroundColor}|${s.color}`; }));
      const bad = prim.filter(p => !p.includes('|rgb(212, 255, 0)|rgb(5, 5, 5)'));
      check(`${vp} ${name}: nút chính dùng #D4FF00 + chữ #050505 (${prim.length} nút)`, bad.length === 0, bad.join('; '));
    }
    // Có ít nhất một phần tử bg-lime hiện màu mới
    await page.goto(BASE + '/dashboard'); await page.waitForTimeout(2000);
    const anyAccent = await page.evaluate((A) => [...document.querySelectorAll('body *')].some(el => {
      const s = getComputedStyle(el); return s.backgroundColor === A || s.color === A; }), ACCENT);
    if (!BEFORE) check(`${vp} Tổng quan có phần tử dùng #D4FF00`, anyAccent);
    await page.context().close();
  }
  await browser.close();
  if (!BEFORE) {
    fs.writeFileSync(path.join(OUT, 'results.txt'), results.join('\n') + '\n');
    console.log(results.join('\n'));
    console.log(`${results.filter(r => r.startsWith('OK')).length}/${results.length} OK`);
  }
})().catch(e => { console.error(e); process.exit(1); });
