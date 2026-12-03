// QA-20c (phần FE còn lại): ô Kcal ở hero thực đơn + thẻ "Năng lượng" cộng cả bữa ghi ngoài thực đơn hôm nay.
// node qa20c-check.cjs <outdir> [desktop|mobile|all] [before]
// Backend thật cho tài khoản + bữa ghi tay (`POST /daily-nutrition/manual`, `GET /daily-nutrition/entries`).
// Thực đơn được giả lập bằng page.route (local không có AI nên không tạo được thực đơn thật — QA-18):
//   Ngày 1 = hôm nay, 2 bữa: "Bún gà" 500 kcal (đã tick), "Cơm cá" 600 kcal (chưa tick).
// Kỳ vọng: hero Kcal = 500 (chỉ tick) khi chưa ghi gì; ghi tay "Phở bò" 480 kcal → 980, có câu
// "Kcal gồm 480 kcal từ 1 bữa ghi ngoài thực đơn hôm nay"; Ngày 2 chỉ tính bữa tick (0); lỗi tải → câu báo + Thử lại.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; const BEFORE = process.argv[4] === 'before';
fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function api(page, method, url, body) {
  return page.evaluate(async ({ method, url, body }) => {
    const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('accessToken') }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, { method, url, body });
}

const meal = (id, type, name, kcal, p, c, f, eaten) => ({
  pmdId: id, mealType: type, mealName: name, totalCalories: kcal, totalProtein: p, totalCarbs: c, totalFat: f,
  estimatedCost: 30000, wasEaten: eaten, mealItems: [],
});

async function mockPlan(page) {
  const now = new Date();
  const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  await page.route(/\/api\/personalized-plans\/\d+\/active$/, r => r.fulfill({ json: { success: true, data: { pnpId: 9001, startDate: start, durationDays: 7, targetCalories: 1800, targetBudgetPerDay: 80000 } } }));
  await page.route(/\/api\/personalized-plans\/9001\/day\/(\d+)$/, r => {
    const day = Number(r.request().url().match(/day\/(\d+)$/)[1]);
    const data = day === 1
      ? [meal(1, 'BREAKFAST', 'Bún gà', 500, 30, 60, 15, true), meal(2, 'LUNCH', 'Cơm cá', 600, 35, 80, 15, false)]
      : [meal(10 + day, 'BREAKFAST', 'Cháo yến mạch', 400, 20, 55, 10, false)];
    return r.fulfill({ json: { success: true, data } });
  });
}

async function heroKcal(page) {
  const cell = page.locator('p', { hasText: /^Kcal$/ }).first().locator('xpath=following-sibling::p[1]');
  return (await cell.innerText()).replace(/\s+/g, '');
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    await mockPlan(page);
    const shot = (name, full = false) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });

    await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    const k0 = await heroKcal(page);
    check(`${vp} chưa ghi tay: hero Kcal = 500/1.800 (chỉ bữa tick)`, k0 === '500/1.800', k0);

    const a = await api(page, 'POST', '/daily-nutrition/manual', { mealName: 'Phở bò', calories: 480, protein: 28, carbs: 60, fat: 13, mealType: 'BREAKFAST' });
    check(`${vp} ghi tay Phở bò 480 kcal qua API`, a.status === 201 || a.status === 200, String(a.status));
    await page.reload(); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    const k1 = await heroKcal(page);
    if (BEFORE) { check(`${vp} (TRƯỚC) hero Kcal sau ghi tay`, true, k1); await shot('truoc_hero'); continue; }
    check(`${vp} sau ghi tay + tải lại: hero Kcal = 980/1.800`, k1 === '980/1.800', k1);
    check(`${vp} có câu "gồm 480 kcal từ 1 bữa ghi ngoài thực đơn"`, await page.getByText('Kcal gồm 480 kcal từ 1 bữa ghi ngoài thực đơn hôm nay.').isVisible());
    const energy = page.locator('span', { hasText: /^Năng lượng$/ }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
    const energyText = (await energy.innerText()).replace(/\s+/g, ' ');
    check(`${vp} thẻ Năng lượng 980/1.800, đạm 58g, tinh bột 120g, béo 28g`, /980\s?\/1\.800/.test(energyText) && energyText.includes('58g') && energyText.includes('120g') && energyText.includes('28g'), energyText);
    check(`${vp} không tràn ngang`, await noHScroll(page));
    await shot('1_hero_cong_bua_ghi_tay');
    await shot('1b_toan_trang', true);

    // Ghi thêm trong lúc đang mở trang → sự kiện meal-logged tự cập nhật
    await api(page, 'POST', '/daily-nutrition/manual', { mealName: 'Cà phê sữa đá', calories: 120, mealType: 'SNACK' });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('meal-logged')));
    await page.waitForTimeout(1500);
    const k2 = await heroKcal(page);
    check(`${vp} ghi thêm 120 kcal (sự kiện meal-logged): hero = 1.100/1.800, không cần tải lại`, k2 === '1.100/1.800', k2);
    check(`${vp} câu ghi chú cập nhật "600 kcal từ 2 bữa"`, await page.getByText('Kcal gồm 600 kcal từ 2 bữa ghi ngoài thực đơn hôm nay.').isVisible());

    // Ngày khác trong thực đơn: chỉ tính bữa tick, không có câu ghi chú
    await page.locator('div.grid-cols-7 > button').nth(1).click();
    await page.waitForTimeout(1500);
    const k3 = await heroKcal(page);
    check(`${vp} chọn ngày mai: hero Kcal chỉ bữa tick (0/1.800), không có câu ghi chú`, k3 === '0/1.800' && !(await page.getByText(/bữa ghi ngoài thực đơn hôm nay/).isVisible()), k3);
    await shot('2_ngay_khac');

    // Lỗi tải bữa ghi tay → câu báo + Thử lại; Thử lại thành công thì hết câu báo
    let fail = true;
    await page.route(/\/api\/daily-nutrition\/entries/, r => (fail ? r.fulfill({ status: 500, json: { success: false, message: 'boom' } }) : r.continue()));
    await page.reload(); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    const errNote = page.getByText(/Chưa tải được bữa ghi ngoài thực đơn/);
    check(`${vp} lỗi tải: có câu báo "số kcal/macro hôm nay có thể thiếu" + nút Thử lại`, await errNote.isVisible() && await page.getByRole('button', { name: 'Thử lại' }).first().isVisible());
    const retryBox = await page.getByRole('button', { name: 'Thử lại' }).first().boundingBox();
    if (vp === 'mobile') check(`${vp} nút Thử lại cao ≥ 44 px`, retryBox && retryBox.height >= 44, retryBox && String(Math.round(retryBox.height)));
    check(`${vp} không tràn ngang (lỗi)`, await noHScroll(page));
    await shot('3_loi_tai');
    fail = false;
    await page.getByRole('button', { name: 'Thử lại' }).first().click(); await page.waitForTimeout(1500);
    const k4 = await heroKcal(page);
    check(`${vp} Thử lại: hết câu báo, hero = 1.100/1.800`, !(await errNote.isVisible()) && k4 === '1.100/1.800', k4);
  }
  await browser.close();
  const txt = results.join('\n') + `\n\n${results.filter(r => r.startsWith('OK')).length}/${results.length} OK\n`;
  fs.writeFileSync(path.join(OUT, BEFORE ? 'ket-qua-truoc.txt' : 'ket-qua.txt'), txt); console.log(txt);
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
