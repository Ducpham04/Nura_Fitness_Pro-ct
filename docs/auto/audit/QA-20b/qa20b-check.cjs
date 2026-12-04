// QA-20b: ghi bữa nhanh không cần AI ở tab Dinh dưỡng, chạy với backend thật (không AI).
// node qa20b-check.cjs <outdir> [desktop|mobile|all] [before]
// Đăng ký → onboarding → Dinh dưỡng → "Ghi bữa nhanh": Phở bò ×1 (Sáng) + Cà phê sữa đá ×1,5 (Phụ)
// + nhập tay "Bánh xèo" 450 kcal rồi "Hoàn tác" → tải lại → Tổng quan KCAL NẠP = 480 + 195 = 675.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; const BEFORE = process.argv[4] === 'before';
fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const kcalIn = async (page) => {
  const t = await page.locator('span', { hasText: /^Kcal nạp$/ }).locator('xpath=../..').locator('p').first().innerText();
  return Number(t.split('/')[0].replace(/\D/g, ''));
};

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`) });
    await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(3000); await page.keyboard.press('Escape');
    if (BEFORE) { await shot('0_truoc_dinh_duong'); continue; }

    const toggle = page.getByRole('button', { name: /Ghi bữa nhanh/ });
    check(`${vp} có nút "Ghi bữa nhanh" khi chưa có thực đơn`, await toggle.isVisible());
    await toggle.click();
    await page.getByRole('button', { name: /Phở bò/ }).waitFor({ timeout: 10000 });
    check(`${vp} có nhãn "ước tính"`, await page.getByText(/ước tính/).first().isVisible());
    // Tìm không dấu
    await page.locator('#quick-meal-search').fill('pho');
    check(`${vp} tìm "pho" ra "Phở bò"`, await page.getByRole('button', { name: /Phở bò/ }).isVisible());
    await page.locator('#quick-meal-search').fill('');
    await page.getByRole('button', { name: 'Sáng', exact: true }).click();
    await page.getByRole('button', { name: /Phở bò/ }).click();
    await shot('1_chon_pho_bo');
    check(`${vp} không tràn ngang (đang chọn món)`, await noHScroll(page));
    // vùng chạm
    const small = await page.$$eval('section[aria-label="Ghi bữa nhanh"] button, section[aria-label="Ghi bữa nhanh"] input', els =>
      els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 && !e.closest('p'); })
        .map(e => (e.innerText || e.id || e.tagName).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().height)));
    check(`${vp} nút/ô trong khối cao ≥ 44px`, small.length === 0, small.join(', '));

    let posts = [];
    page.on('response', async r => { if (r.url().includes('/daily-nutrition/manual') && r.request().method() === 'POST') posts.push(r.status()); });
    await page.getByRole('button', { name: /Lưu bữa ăn/ }).click();
    await page.getByText(/Đã ghi Phở bò · 480 kcal/).first().waitFor({ timeout: 10000 });
    check(`${vp} lưu Phở bò → toast "Đã ghi Phở bò · 480 kcal"`, true);
    check(`${vp} toast có nút "Hoàn tác"`, await page.getByRole('button', { name: 'Hoàn tác' }).first().isVisible());

    await page.getByRole('button', { name: 'Phụ', exact: true }).click();
    await page.locator('#quick-meal-search').fill('ca phe sua');
    await page.getByRole('button', { name: /Cà phê sữa đá/ }).click();
    await page.getByRole('button', { name: '× 1,5' }).click();
    check(`${vp} ×1,5 cà phê sữa đá = 195 kcal`, await page.getByText('195 kcal', { exact: true }).isVisible());
    await page.getByRole('button', { name: /Lưu bữa ăn/ }).click();
    await page.getByText(/Đã ghi Cà phê sữa đá × 1,5 · 195 kcal/).first().waitFor({ timeout: 10000 });
    check(`${vp} lưu cà phê ×1,5`, true);
    await page.getByText(/Tổng đã ghi trong ngày: 675 kcal/).waitFor({ timeout: 8000 }).catch(() => {});
    const tot = await page.getByText(/Tổng đã ghi trong ngày/).innerText();
    check(`${vp} khối hiện "Tổng đã ghi trong ngày: 675 kcal"`, tot.includes('675 kcal'), tot.split('\n')[0]);
    check(`${vp} có 2 nút "Xoá" cho bữa vừa ghi`, (await page.getByRole('button', { name: /^Xoá / }).count()) === 2);

    // Nhập tay + Hoàn tác
    await page.getByRole('button', { name: /Nhập kcal/ }).first().click();
    const kcal = page.locator('#quick-meal-kcal');
    check(`${vp} ô kcal inputMode=decimal`, (await kcal.getAttribute('inputmode')) === 'decimal');
    await page.locator('#quick-meal-name').fill('Bánh xèo');
    await kcal.fill('4000');
    check(`${vp} 4000 kcal báo lỗi + khoá nút`, await page.getByText(/tối đa 3\.000 kcal/).isVisible() && await page.getByRole('button', { name: /Lưu bữa ăn/ }).isDisabled());
    await kcal.fill('450');
    await shot('2_nhap_kcal');
    await page.getByRole('button', { name: /Lưu bữa ăn/ }).click();
    await page.getByText(/Đã ghi Bánh xèo · 450 kcal/).first().waitFor({ timeout: 10000 });
    await shot('3_toast_hoan_tac');
    const delP = page.waitForResponse(r => r.url().includes('/daily-nutrition/manual/') && r.request().method() === 'DELETE', { timeout: 15000 });
    await page.locator('[data-sonner-toast]', { hasText: 'Bánh xèo' }).getByRole('button', { name: 'Hoàn tác' }).click();
    const del = await delP;
    await page.waitForTimeout(1200);
    check(`${vp} sau hoàn tác: còn 2 nút "Xoá", tổng về 675`, (await page.getByRole('button', { name: /^Xoá / }).count()) === 2 && (await page.getByText(/Tổng đã ghi trong ngày/).innerText()).includes('675 kcal'));
    check(`${vp} "Hoàn tác" gọi DELETE → 200`, del.status() === 200, String(del.status()));
    check(`${vp} POST /manual đều 201`, posts.length === 3 && posts.every(s => s === 201), JSON.stringify(posts));

    // Tải lại → Tổng quan
    await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3500); await page.keyboard.press('Escape');
    const k = await kcalIn(page);
    check(`${vp} Tổng quan KCAL NẠP = 675 sau tải lại (bánh xèo đã hoàn tác)`, k === 675, String(k));
    await page.locator('span', { hasText: /^Kcal nạp$/ }).first().scrollIntoViewIfNeeded(); await shot('4_tong_quan_kcal_nap');
    check(`${vp} Tổng quan không tràn ngang`, await noHScroll(page));

    // 429 hiện câu máy chủ: ghi thêm tới khi hết lượt (6/ngày, đã dùng 3)
    await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Ghi bữa nhanh/ }).click();
    await page.getByRole('button', { name: /Nhập kcal/ }).first().click();
    let msg = '';
    for (let i = 0; i < 5 && !msg; i++) {
      await page.locator('#quick-meal-name').fill('Chuối'); await page.locator('#quick-meal-kcal').fill('90');
      const resP = page.waitForResponse(r => r.url().includes('/daily-nutrition/manual') && r.request().method() === 'POST');
      await page.getByRole('button', { name: /Lưu bữa ăn/ }).click();
      const res = await resP; await page.waitForTimeout(400);
      if (res.status() === 429) msg = await page.locator('section[aria-label="Ghi bữa nhanh"] [role="alert"]').innerText();
    }
    check(`${vp} hết lượt → hiện câu tiếng Việt của máy chủ`, /lượt|giới hạn|hạn mức/i.test(msg), msg);
    await shot('5_het_luot');
  }
  await browser.close();
  const txt = results.join('\n'); console.log(txt);
  if (!BEFORE) fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), txt + '\n');
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
