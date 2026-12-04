// QA-21: Tổng quan sau buổi tập đầu tiên không còn câu "bắt đầu"; ô kcal ở Tập ghi "dự kiến". Backend thật, không AI.
// node qa21-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký → onboarding → Tổng quan (chưa có gì) → lịch cơ bản → Tổng quan (chỉ thiếu lịch ăn) → tập hết buổi → Tổng quan.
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
    const { page } = await registerAndOnboard(browser, VPS[vp], 'qa21' + vp);
    const shot = (name, full = true) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });
    const home = async (name) => {
      await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3500);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      await shot(name);
      const t = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_${name}.txt`), t); return t;
    };

    // 1. Người mới: chưa có kế hoạch nào → thẻ đủ 2 nút + thiết lập nhanh
    const t1 = await home('1_tong_quan_nguoi_moi');
    check(`${vp} người mới: "Bắt đầu hành trình của bạn"`, /Bắt đầu hành trình của bạn/.test(t1));
    check(`${vp} người mới: có cả "Tạo lịch tập" và "Tạo lịch ăn" + thiết lập nhanh`, /Tạo lịch tập/.test(t1) && /Tạo lịch ăn/.test(t1) && /Thiết lập nhanh cả hai/.test(t1));
    check(`${vp} người mới: hành trình nhắc buổi đầu tiên hoặc chưa có lịch`, /Chưa có kế hoạch tập|Bắt đầu buổi tập đầu tiên/.test(t1));

    // 2. Tạo lịch cơ bản (không AI)
    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    const next = page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ });
    await next.waitFor({ timeout: 30000 }); await page.waitForTimeout(1000);
    await shot('2_tap_luyen');
    const tw = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_2_tap_luyen.txt`), tw);
    check(`${vp} Tập: không còn "Kcal hôm nay" (calo dự kiến)`, !/Kcal hôm nay/.test(tw));
    check(`${vp} Tập: có ô "Kcal dự kiến"`, /Kcal dự kiến/i.test(tw));
    check(`${vp} Tập: không tràn ngang`, await noHScroll(page));

    // 3. Có lịch tập, chưa tập, chưa có thực đơn → chỉ nhắc lịch ăn
    const t3 = await home('3_tong_quan_co_lich_tap');
    check(`${vp} có lịch tập: thẻ "Còn thiếu lịch ăn"`, /Còn thiếu lịch ăn/.test(t3) && !/Bắt đầu hành trình của bạn/.test(t3));
    check(`${vp} có lịch tập: không còn nút "Tạo lịch tập" / thiết lập nhanh`, !/Tạo lịch tập/.test(t3) && !/Thiết lập nhanh cả hai/.test(t3) && /Tạo lịch ăn/.test(t3));
    check(`${vp} có lịch tập, chưa tập: "Bắt đầu buổi tập đầu tiên nhé!"`, /Bắt đầu buổi tập đầu tiên nhé!/.test(t3));

    // 4. Tập hết buổi hôm nay rồi lưu
    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).click(); await page.waitForTimeout(1200);
    const kgInput = page.locator('#gym-kg-input');
    for (let guard = 0; guard < 80; guard++) {
      if (await page.getByText('Bạn đã hoàn thành buổi tập!').isVisible().catch(() => false)) break;
      const skipRest = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skipRest.isVisible().catch(() => false)) { await skipRest.click(); await page.waitForTimeout(300); continue; }
      const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
      if (!(await done.isVisible().catch(() => false))) { await page.waitForTimeout(800); continue; }
      if (await kgInput.isVisible().catch(() => false)) await kgInput.fill('20');
      await done.click(); await page.waitForTimeout(1200);
    }
    await page.getByRole('button', { name: /Bỏ qua đánh giá & lưu buổi/ }).click();
    await page.waitForTimeout(3000);

    // 5. Sau buổi tập đầu tiên (tải lại trang)
    const t5 = await home('4_tong_quan_sau_tap');
    check(`${vp} sau tập: không còn "Bắt đầu buổi tập đầu tiên"`, !/buổi tập đầu tiên/.test(t5));
    check(`${vp} sau tập: "Bạn đang đi đúng hướng!"`, /Bạn đang đi đúng hướng!/.test(t5));
    check(`${vp} sau tập: không còn "Bắt đầu hành trình của bạn"`, !/Bắt đầu hành trình của bạn/.test(t5));
    check(`${vp} sau tập: không còn "Cùng bắt đầu tuần mới nào"`, !/Cùng bắt đầu tuần mới nào/.test(t5));
    const pct = t5.match(/(<1|\d+)%\s*\n\s*Hành trình của bạn/);
    // Vòng % lấy từ completionPercentage mà BE chưa bao giờ cập nhật (luôn 0) → DATA-33 (làn data), chỉ ghi nhận
    results.push(`INFO ${vp} sau tập: vòng tiến độ ${pct ? pct[1] + '%' : '?'} (chờ DATA-33)`);
    check(`${vp} sau tập: không tràn ngang`, await noHScroll(page));
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
