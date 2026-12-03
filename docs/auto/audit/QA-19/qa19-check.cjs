// QA-19: màn tổng kết buổi tập không còn số giả. Backend thật, không AI.
// node qa19-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký → onboarding → lịch cơ bản → tập hết buổi → kiểm màn tổng kết → lưu → so Nhật ký + Tổng quan.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2] || __dirname; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], 'qa19' + vp);
    const saves = [];
    page.on('response', async r => {
      if (r.url().includes('/daily-training-logs') && r.request().method() === 'POST') saves.push({ status: r.status(), body: r.request().postData() || '' });
    });
    const shot = (name, full = false) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });

    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    const next = page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ });
    await next.waitFor({ timeout: 30000 });
    await next.click(); await page.waitForTimeout(1200);
    const kgInput = page.locator('#gym-kg-input');
    let setsDone = 0;
    for (let guard = 0; guard < 80; guard++) {
      if (await page.getByText('Bạn đã hoàn thành buổi tập!').isVisible().catch(() => false)) break;
      const skipRest = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skipRest.isVisible().catch(() => false)) { await skipRest.click(); await page.waitForTimeout(300); continue; }
      const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
      if (!(await done.isVisible().catch(() => false))) { await page.waitForTimeout(800); continue; }
      if (await kgInput.isVisible().catch(() => false)) await kgInput.fill('20');
      await done.click(); setsDone++; await page.waitForTimeout(1200);
    }
    await page.waitForTimeout(1500);
    check(`${vp} tới màn tổng kết`, await page.getByText('Bạn đã hoàn thành buổi tập!').isVisible(), `${setsDone} hiệp`);
    await shot('1_tong_ket'); await shot('1_tong_ket_full', true);
    const rep = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT, `${vp}_1_tong_ket.txt`), rep);
    check(`${vp} không còn "Điểm sức khỏe" tự tính`, !/Điểm sức khỏe/.test(rep));
    check(`${vp} không còn "Tăng từ … →"`, !/Tăng từ/.test(rep));
    check(`${vp} không còn "+25 điểm"`, !/\+25/.test(rep) && !/\bđiểm\b/.test(rep.replace(/điểm sức khỏe/gi, '')));
    check(`${vp} không còn "+1 ngày"`, !/\+1 ngày/.test(rep));
    check(`${vp} không còn "so với tuần trước"/"Rất tốt"`, !/so với tuần trước|Rất tốt/.test(rep));
    check(`${vp} nhãn "Calo" (không "Calories")`, /\bCalo\b/.test(rep) && !/Calories/.test(rep));
    const tm = rep.match(/Thời gian\s*\n\s*(\d+)\s*\n\s*phút/);
    const reportMinutes = tm ? Number(tm[1]) : -1;
    check(`${vp} thời gian hiện số phút nguyên (không "0:16")`, reportMinutes > 0, tm ? tm[0].replace(/\s+/g, ' ') : rep.slice(0, 200));
    check(`${vp} không tràn ngang (tổng kết)`, await noHScroll(page));

    await page.getByRole('button', { name: /Bỏ qua đánh giá & lưu buổi/ }).click();
    await page.waitForTimeout(3000);
    const okSaves = saves.filter(s => s.status === 200);
    check(`${vp} lưu đủ log (${okSaves.length}/${saves.length} POST 200)`, saves.length >= 2 && okSaves.length === saves.length);
    const savedMinutes = okSaves.reduce((a, s) => a + (Number((s.body.match(/"actualDurationMinutes":(\d+)/) || [])[1]) || 0), 0);
    check(`${vp} phút ở tổng kết = tổng phút đã lưu vào nhật ký`, savedMinutes === reportMinutes, `tổng kết ${reportMinutes}, đã lưu ${savedMinutes}`);

    // Nhật ký: tổng phút
    await page.goto(BASE + '/dashboard/logbook'); await page.waitForTimeout(3000);
    await shot('2_nhat_ky');
    const logText = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT, `${vp}_2_nhat_ky.txt`), logText);
    const perEx = [...logText.matchAll(/(\d+) phút/g)].map(m => Number(m[1]));
    check(`${vp} Nhật ký có số phút khớp`, perEx.includes(reportMinutes) || perEx.reduce((a, b) => a + b, 0) >= reportMinutes, `số phút trong Nhật ký: ${perEx.join(',')}`);

    // Tổng quan: chuỗi duy trì — màn tổng kết chỉ hiện chuỗi khi API > 0, và đúng số API
    await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3500); await page.keyboard.press('Escape');
    await shot('3_tong_quan');
    const home = await page.locator('body').innerText();
    const hs = home.match(/Chuỗi duy trì\s*\n\s*(\d+) ngày/);
    const homeStreak = hs ? Number(hs[1]) : -1;
    const rs = rep.match(/Chuỗi duy trì\s*\n\s*(\d+) ngày/);
    const repStreak = rs ? Number(rs[1]) : 0;
    check(`${vp} chuỗi ở tổng kết (${rs ? repStreak : 'ẩn'}) không lớn hơn Tổng quan (${homeStreak})`, homeStreak >= 0 && repStreak <= homeStreak && (homeStreak > 0 || !rs));
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
