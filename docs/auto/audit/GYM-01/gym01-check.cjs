// GYM-01: chạy trọn luồng đi gym với backend thật (không có AI).
// node gym01-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký → onboarding → tạo lịch tập (AI tắt → lịch cơ bản) → mở bài → ghi từng hiệp kg × lần
// → hoàn thành buổi → tải lại trang vẫn còn → xem Nhật ký có kg.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard, buttons } = require('./lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const KG = ['20', '22,5', '25'];

async function noHScroll(page) { return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); }

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page, email } = await registerAndOnboard(browser, VPS[vp], vp);
    const saves = [];
    page.on('response', async r => {
      if (r.url().includes('/daily-training-logs') && r.request().method() === 'POST') saves.push({ status: r.status(), body: r.request().postData() });
    });
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`) });

    // 1) Tạo lịch tập khi không có AI
    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    const next = page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ });
    await next.waitFor({ timeout: 30000 }).catch(() => {});
    check(`${vp} tạo được lịch tập khi AI tắt`, await next.isVisible());
    check(`${vp} có ghi chú "lịch tập cơ bản"`, await page.getByText(/dựng lịch tập cơ bản/).first().isVisible());
    await shot('1_lich_co_ban');
    const m0 = (await page.locator('body').innerText()).match(/Còn lại\s*\n*\s*(\d+) bài/);
    const totalBefore = m0 ? Number(m0[1]) : -1;

    // 2) Mở bài, ghi từng hiệp
    await next.click(); await page.waitForTimeout(1200);
    const kgInput = page.locator('#gym-kg-input');
    check(`${vp} có ô nhập kg`, await kgInput.isVisible());
    check(`${vp} ô kg mở bàn phím số (inputmode=decimal)`, (await kgInput.getAttribute('inputmode')) === 'decimal');
    const box = await kgInput.boundingBox();
    check(`${vp} ô kg cao ≥ 44px`, !!box && box.height >= 44, box ? `${Math.round(box.height)}px` : '');
    for (const name of ['Giảm 2,5 kg', 'Tăng 2,5 kg']) {
      const b = await page.getByRole('button', { name }).boundingBox();
      check(`${vp} nút "${name}" ≥ 44×44`, !!b && b.width >= 44 && b.height >= 44, b ? `${Math.round(b.width)}×${Math.round(b.height)}` : '');
    }
    // nhập sai → báo lỗi + khoá nút
    await kgInput.fill('900');
    check(`${vp} kg 900 bị chặn`, await page.getByRole('button', { name: /Hoàn thành hiệp/ }).isDisabled() && await page.getByText('Mức tạ tối đa 500 kg').isVisible());
    let exercises = 0; let setsDone = 0;
    for (let guard = 0; guard < 60; guard++) {
      if (await page.getByText(/Tổng kết buổi|Báo cáo buổi|Hoàn thành buổi tập|Buổi tập hoàn tất/i).first().isVisible().catch(() => false)) break;
      const skipRest = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skipRest.isVisible().catch(() => false)) {
        if (setsDone === 1) { await kgInput.scrollIntoViewIfNeeded(); await shot('3_dang_nghi_da_ghi_hiep_1'); }
        await skipRest.click(); await page.waitForTimeout(300); continue;
      }
      const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
      if (!(await done.isVisible().catch(() => false))) { await page.waitForTimeout(800); continue; }
      if (await kgInput.isVisible().catch(() => false)) await kgInput.fill(KG[setsDone % 3]);
      if (setsDone === 0) { await kgInput.scrollIntoViewIfNeeded(); await shot('2_nhap_kg'); }
      await done.click(); setsDone++; await page.waitForTimeout(1200); // chờ tự chuyển bài (750 ms) xong mới nhập hiệp kế
    }
    await page.waitForTimeout(1500);
    await shot('4_cuoi_buoi');
    fs.writeFileSync(path.join(OUT, `${vp}_4_cuoi_buoi.txt`), (await page.locator('body').innerText()) + '\n=====\n' + (await buttons(page)).join('\n'));
    check(`${vp} đã bấm hoàn thành ${setsDone} hiệp`, setsDone >= 6, String(setsDone));
    // Đóng báo cáo / lưu
    for (const re of [/Lưu & đóng|Lưu và đóng|Đóng báo cáo|Hoàn tất|Xong|Về lịch tập|Đóng/]) {
      const b = page.getByRole('button', { name: re }).first();
      if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(2500); break; }
    }
    const ok = saves.filter(s => s.status === 200);
    check(`${vp} lưu log thành công (${ok.length}/${saves.length} lần POST 200)`, saves.length > 0 && ok.length === saves.length);
    check(`${vp} body lưu có setDetails kèm kg`, saves.some(s => /"setDetails":\[\{"reps":\d+,"kg":20\}/.test(s.body || '')), (saves[0]?.body || '').slice(0, 160));

    // 3) Tải lại trang vẫn còn
    await page.reload(); await page.waitForTimeout(3000); await page.keyboard.press('Escape');
    await shot('5_sau_tai_lai');
    const body = await page.locator('body').innerText();
    // "Tiến độ" là % của cả chương trình nhiều tuần nên vẫn ~0%; kiểm tra bài đã xong + số bài còn lại
    check(`${vp} sau tải lại: thấy "Bài đã hoàn thành"`, /Bài đã hoàn thành/.test(body));
    const left = body.match(/Còn lại\s*\n*\s*(\d+) bài/);
    check(`${vp} sau tải lại: còn lại giảm 4 bài so với tổng`, !!left && Number(left[1]) === totalBefore - 4, left ? left[0].replace(/\s+/g, ' ') + ' / tổng ' + totalBefore : '');

    // 4) Nhật ký
    await page.goto(BASE + '/dashboard/logbook'); await page.waitForTimeout(3000);
    await shot('6_nhat_ky');
    const logText = await page.locator('main, body').first().innerText();
    check(`${vp} nhật ký hiện "20 kg × "`, /20 kg × \d+/.test(logText));
    check(`${vp} nhật ký hiện "22,5 kg"`, /22,5 kg/.test(logText));
    check(`${vp} nhật ký: mọi bài có kg ở cả 3 hiệp`, (logText.match(/20 kg × \d+ · 22,5 kg × \d+ · 25 kg × \d+/g) || []).length === 4);
    check(`${vp} nhật ký đếm 1 buổi (không đếm từng bài là buổi)`, /1 buổi đã hoàn thành/.test(logText));
    check(`${vp} không tràn ngang (nhật ký)`, await noHScroll(page));
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
