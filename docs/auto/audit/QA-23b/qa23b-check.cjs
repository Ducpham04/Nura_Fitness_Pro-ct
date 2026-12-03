// QA-23b (+ QA-20c FE): Nhật ký → Dinh dưỡng và "Bữa đã ghi" ở tab Dinh dưỡng, chạy với backend thật.
// node qa23b-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký tài khoản mới → onboarding → ghi 3 bữa qua API (2 hôm nay, 1 hôm qua) → Nhật ký tab Dinh dưỡng:
// đủ bữa/tổng/nhãn nguồn, sửa (chặn 4-4-9 ở FE, câu 400 của máy chủ, lưu + tải lại còn), xoá (xác nhận, tải lại mất),
// lỗi/rỗng/thử lại, tab Dinh dưỡng thấy "Bữa đã ghi" sau tải lại và xoá được, không tràn ngang.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all';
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

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name, full = false) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });

    // Rỗng
    await page.goto(BASE + '/dashboard/logbook?tab=nutrition'); await page.waitForTimeout(2000); await page.keyboard.press('Escape');
    check(`${vp} rỗng: có câu "Chưa ghi bữa nào" + nút Ghi bữa ăn`, await page.getByText(/Chưa ghi bữa nào trong 14 ngày qua/).isVisible() && await page.getByRole('link', { name: 'Ghi bữa ăn' }).isVisible());
    await shot('1_rong');

    // Ghi 3 bữa
    const a = await api(page, 'POST', '/daily-nutrition/manual', { mealName: 'Phở bò', calories: 480, protein: 28, carbs: 60, fat: 13, mealType: 'BREAKFAST' });
    const b = await api(page, 'POST', '/daily-nutrition/manual', { mealName: 'Cơm tấm sườn', calories: 650, mealType: 'LUNCH' });
    const today = a.body?.log?.date;
    const [y, m, d] = today.split('-').map(Number); const yd = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
    const c = await api(page, 'POST', '/daily-nutrition/manual', { mealName: 'Bánh mì', calories: 400, mealType: 'SNACK', date: yd });
    check(`${vp} ghi 3 bữa qua API`, [a, b, c].every(x => x.status === 201 || x.status === 200), `${a.status}/${b.status}/${c.status}`);

    await page.reload(); await page.waitForTimeout(2000); await page.keyboard.press('Escape');
    const panel = page.locator('#logbook-panel-nutrition');
    check(`${vp} tab Dinh dưỡng được chọn theo ?tab=nutrition`, await page.getByRole('tab', { name: /Dinh dưỡng/ }).getAttribute('aria-selected') === 'true');
    check(`${vp} có "Hôm nay" và "Hôm qua"`, await panel.getByRole('heading', { name: 'Hôm nay' }).isVisible() && await panel.getByRole('heading', { name: 'Hôm qua' }).isVisible());
    check(`${vp} tổng hôm nay 1.130 kcal (định dạng vi-VN)`, await panel.getByText('1.130 kcal').isVisible());
    check(`${vp} có tên món, bữa, nhãn Ghi tay, macro`, await panel.getByText('Phở bò').isVisible() && await panel.getByText('Bữa sáng').first().isVisible()
      && (await panel.getByText('Ghi tay').count()) === 3 && await panel.getByText('Đạm 28 g · Carb 60 g · Béo 13 g', { exact: true }).isVisible());
    check(`${vp} bữa không có macro ghi "Chưa có đạm/carb/béo"`, (await panel.getByText('Chưa có đạm/carb/béo').count()) === 2);
    check(`${vp} không tràn ngang (danh sách)`, await noHScroll(page));
    await shot('2_danh_sach', true);

    // Sửa: chặn 4-4-9 ở FE
    await panel.getByRole('button', { name: 'Sửa Phở bò' }).click();
    const form = panel.getByRole('form', { name: 'Sửa Phở bò' });
    await form.getByLabel('Kcal').fill('300');
    check(`${vp} sửa: kcal 300 với 28/60/13 g bị chặn ở FE (4-4-9)`, await form.getByText(/tương đương khoảng 469 kcal/).isVisible() && await form.getByRole('button', { name: 'Lưu' }).isDisabled());
    check(`${vp} không tràn ngang (form sửa)`, await noHScroll(page));
    await shot('3_sua_chan_449');

    // Sửa: câu 400 tiếng Việt của máy chủ được hiện
    await page.route('**/api/daily-nutrition/manual/*', r => r.request().method() === 'PUT'
      ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ status: 400, error: 'Bad Request', message: 'Chỉ ghi bù được trong 7 ngày gần nhất' }) })
      : r.continue());
    await form.getByLabel('Kcal').fill('520');
    await form.getByRole('button', { name: 'Lưu' }).click();
    await form.getByText('Chỉ ghi bù được trong 7 ngày gần nhất').waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vp} sửa: 400 hiện câu tiếng Việt của máy chủ`, await form.getByText('Chỉ ghi bù được trong 7 ngày gần nhất').isVisible());
    await shot('4_sua_loi_400');
    await page.unroute('**/api/daily-nutrition/manual/*');

    // Sửa thật
    await form.getByLabel('Tên món').fill('Phở bò tái');
    await form.getByRole('button', { name: 'Trưa' }).click();
    await form.getByRole('button', { name: 'Lưu' }).click();
    await page.waitForTimeout(800);
    check(`${vp} sửa: danh sách cập nhật ngay (tổng 1.170)`, await panel.getByText('Phở bò tái').isVisible() && await panel.getByText('1.170 kcal').isVisible());
    await page.reload(); await page.waitForTimeout(2000); await page.keyboard.press('Escape');
    check(`${vp} sửa: tải lại vẫn còn (Phở bò tái, 520 kcal, Bữa trưa)`, await panel.getByText('Phở bò tái').isVisible() && await panel.getByText('1.170 kcal').isVisible()
      && (await panel.getByText('Bữa trưa').count()) === 2);
    await shot('5_sau_sua', true);

    // Xoá
    await panel.getByRole('button', { name: 'Xoá Bánh mì' }).click();
    check(`${vp} xoá: hỏi xác nhận`, await panel.getByText(/Xoá bữa này\?/).isVisible());
    await shot('6_xac_nhan_xoa');
    await panel.getByRole('group', { name: 'Xác nhận xoá Bánh mì' }).getByRole('button', { name: 'Xoá' }).click();
    await page.waitForTimeout(800);
    check(`${vp} xoá: mất khỏi danh sách ngay, không còn "Hôm qua"`, !(await panel.getByText('Bánh mì').isVisible()) && !(await panel.getByRole('heading', { name: 'Hôm qua' }).isVisible()));
    await page.reload(); await page.waitForTimeout(2000); await page.keyboard.press('Escape');
    check(`${vp} xoá: tải lại vẫn mất`, !(await panel.getByText('Bánh mì').isVisible()));

    // Lỗi + thử lại
    await page.route('**/api/daily-nutrition/entries*', r => r.abort());
    await page.reload(); await page.waitForTimeout(2000); await page.keyboard.press('Escape');
    check(`${vp} lỗi mạng: thông báo tiếng Việt + Thử lại`, await panel.getByText(/Mất kết nối, chưa tải được bữa đã ghi/).isVisible());
    await shot('7_loi_mang');
    await page.unroute('**/api/daily-nutrition/entries*');
    await panel.getByRole('button', { name: /Thử lại/ }).click(); await page.waitForTimeout(1500);
    check(`${vp} thử lại tải được`, await panel.getByText('Phở bò tái').isVisible());

    // Tab Tập luyện vẫn hoạt động
    await page.getByRole('tab', { name: /Tập luyện/ }).click(); await page.waitForTimeout(1500);
    check(`${vp} tab Tập luyện: tiêu đề "Lịch sử tập luyện", URL bỏ ?tab`, await page.getByRole('heading', { name: 'Lịch sử tập luyện' }).isVisible() && !page.url().includes('tab='));

    // Tab Dinh dưỡng (thực đơn) — Bữa đã ghi sau tải lại
    await page.goto(BASE + '/dashboard/diet'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    const quick = page.getByRole('region', { name: 'Ghi bữa nhanh' }).first();
    await quick.getByRole('heading', { name: 'Bữa đã ghi' }).scrollIntoViewIfNeeded();
    check(`${vp} Dinh dưỡng: "Bữa đã ghi" hiện sau tải lại (khối ghi nhanh đang đóng)`, await quick.getByText('Phở bò tái').isVisible() && await quick.getByText('Cơm tấm sườn').isVisible());
    check(`${vp} Dinh dưỡng: không tràn ngang`, await noHScroll(page));
    await shot('8_dinh_duong_bua_da_ghi');
    await quick.getByRole('button', { name: 'Xoá Cơm tấm sườn' }).click();
    await quick.getByRole('group', { name: 'Xác nhận xoá Cơm tấm sườn' }).getByRole('button', { name: 'Xoá' }).click();
    await page.waitForTimeout(800);
    await page.reload(); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    check(`${vp} Dinh dưỡng: xoá rồi tải lại vẫn mất`, !(await page.getByText('Cơm tấm sườn').isVisible()) && await page.getByText('Phở bò tái').isVisible());

    // Ghi nhanh → danh sách tự cập nhật
    await quick.getByRole('button', { name: /Ghi bữa nhanh/ }).click();
    await quick.getByRole('button', { name: /Nhập kcal/ }).first().click();
    await quick.getByLabel('Tên món').fill('Chè đậu xanh');
    await quick.getByLabel('Kcal').fill('250');
    await quick.getByRole('button', { name: /Lưu bữa ăn/ }).click();
    await page.waitForTimeout(1500);
    check(`${vp} ghi nhanh → "Bữa đã ghi" tự thêm món mới`, (await quick.getByText('Chè đậu xanh').count()) >= 1);
    await shot('9_sau_ghi_nhanh', true);
    await page.context().close();
  }
  await browser.close();
  const txt = results.join('\n') + `\n\n${results.filter(r => r.startsWith('OK')).length}/${results.length} đạt\n`;
  fs.writeFileSync(path.join(OUT, `ket-qua${WHICH === 'all' ? '' : '-' + WHICH}.txt`), txt);
  console.log(txt);
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
