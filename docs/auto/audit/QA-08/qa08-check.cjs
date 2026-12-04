// QA-08: gọi AI lỗi không trừ lượt; tab Tủ lạnh không tự gọi AI. Chạy với backend thật, KHÔNG bật ai-service.
// node qa08-check.cjs <outdir> [desktop|mobile|all] [truoc]
// "truoc" = chỉ chụp ảnh + đếm request (dùng khi đang chạy code cũ), không chấm điểm phần nút mới.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; const BEFORE = process.argv[4] === 'truoc';
fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function api(page, method, url, body) {
  return page.evaluate(async ({ method, url, body }) => {
    const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('accessToken'), userId: '0' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, { method, url, body });
}
async function used(page) {
  const r = await api(page, 'GET', '/ai-usage/me');
  return r.body?.data?.used ?? r.body?.used;
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name, full = true) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });
    const shoppingCalls = [];
    page.on('request', (r) => { if (r.url().includes('/ai-plans/suggest-shopping')) shoppingCalls.push(r.url()); });

    const u0 = await used(page);
    check(`${vp} tài khoản mới: đã dùng 0 lượt AI`, u0 === 0, `used=${u0}`);

    // 1) Mở tab Tủ lạnh khi tủ rỗng
    await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tủ lạnh/ }).click(); await page.waitForTimeout(2500);
    await shot('1_tu_lanh_rong');
    check(`${vp} mở Tủ lạnh (rỗng): không gọi suggest-shopping`, shoppingCalls.length === 0, `${shoppingCalls.length} lần`);
    const u1 = await used(page);
    check(`${vp} mở Tủ lạnh (rỗng): không trừ lượt`, u1 === u0, `used=${u1}`);

    // 2) Có nguyên liệu → mở lại tab: vẫn không tự gọi
    const uid = await page.evaluate(() => { for (const k of Object.keys(localStorage)) { try { const v = JSON.parse(localStorage.getItem(k)); if (v && v.id && v.email) return v.id; } catch { /* bỏ qua */ } } return null; });
    const add = await api(page, 'POST', `/inventory/${uid}/add`, { foodName: 'Trứng gà', quantityGrams: 300, unit: 'g', expiryDate: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) });
    check(`${vp} thêm "Trứng gà" vào tủ qua API`, add.status === 200 || add.status === 201, `HTTP ${add.status}`);
    await page.reload(); await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tủ lạnh/ }).click(); await page.waitForTimeout(2500);
    check(`${vp} mở Tủ lạnh (có 1 món): không tự gọi suggest-shopping`, shoppingCalls.length === 0, `${shoppingCalls.length} lần`);
    await shot('2_tu_lanh_co_mon');
    check(`${vp} không tràn ngang (Tủ lạnh)`, await noHScroll(page));

    if (!BEFORE) {
      // 3) Bấm "Gợi ý mua thêm" khi AI tắt → 1 request, câu lỗi tiếng Việt, không trừ lượt, có "Thử lại"
      const btn = page.getByRole('button', { name: /Gợi ý mua thêm/ });
      check(`${vp} có nút "Gợi ý mua thêm" (≥ 44 px cao)`, await btn.isVisible() && (await btn.boundingBox()).height >= 44);
      await btn.click(); await page.waitForTimeout(3000);
      check(`${vp} bấm 1 lần → đúng 1 request suggest-shopping`, shoppingCalls.length === 1, `${shoppingCalls.length} lần`);
      const alert = page.getByRole('alert').filter({ hasText: /không bị trừ lượt/ });
      check(`${vp} AI lỗi → câu tiếng Việt "không bị trừ lượt", không lộ URL`, await alert.isVisible() && !(await alert.innerText()).includes('localhost'));
      check(`${vp} AI lỗi → nút "Thử lại"`, await page.getByRole('button', { name: /Thử lại/ }).isVisible());
      const u2 = await used(page);
      check(`${vp} AI lỗi (gợi ý mua sắm) → không trừ lượt`, u2 === u0, `used=${u2}`);
      await shot('3_goi_y_loi');
      check(`${vp} không tràn ngang (lỗi gợi ý)`, await noHScroll(page));
    }

    // 4) Các đường AI khác khi AI tắt: không trừ lượt
    const before = await used(page);
    const nat = await api(page, 'POST', '/ai-plans/log-food-natural', { text: '1 bát phở bò', meal_time: 'BREAKFAST' });
    const dish = await api(page, 'POST', '/ai-plans/suggest-dishes', { ingredients: 'trứng, cà chua', count: 2 });
    const chat = await api(page, 'POST', '/ai-coach/chat', { message: 'Chào coach' });
    const after = await used(page);
    check(`${vp} ghi bữa bằng chữ / gợi ý món / chat lỗi → không trừ lượt`, after === before,
      `log-food-natural ${nat.status}/${nat.body?.success}, suggest-dishes ${dish.status}/${dish.body?.success}, chat ${chat.status}/${chat.body?.success}, used ${before}→${after}`);
    const entries = await api(page, 'GET', '/daily-nutrition/entries');
    const n = (entries.body?.days || entries.body?.data?.days || []).reduce((s, d) => s + (d.entries?.length || 0), 0);
    check(`${vp} ghi bữa bằng chữ lỗi → không có bữa rác`, n === 0, `${n} bữa`);
  }
  await browser.close();
  const txt = results.join('\n') + `\n\n${results.filter(r => r.startsWith('OK')).length}/${results.length} đạt\n`;
  fs.writeFileSync(path.join(OUT, BEFORE ? 'ket-qua-truoc.txt' : 'ket-qua.txt'), txt); console.log(txt);
})().catch((e) => { console.error(e); process.exit(1); });
