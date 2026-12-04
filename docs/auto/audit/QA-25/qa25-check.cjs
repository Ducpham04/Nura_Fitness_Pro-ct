// QA-25: chuỗi duy trì + tổng ngày hoạt động tăng khi ghi bữa / tập xong (giờ VN, ngày duy nhất). Backend thật, không AI.
// node qa25-check.cjs <outdir> [desktop|mobile|all]   (cần psql trên máy, DB viway_auto, PGPASSWORD đã đặt)
// Đăng ký → onboarding → Hồ sơ (0/0) → ghi 1 bữa → Hồ sơ (1/1) → lịch cơ bản + tập hết buổi cùng ngày → vẫn 1/1
// → chèn SQL 1 bài COMPLETED hôm qua + 1 bữa 3 ngày trước → 2/3 → API dashboard lỗi → "—".
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { execFileSync } = require('child_process');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2] || __dirname; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const sql = (q) => execFileSync('psql', ['-h', 'localhost', '-U', 'postgres', '-d', 'viway_auto', '-tAc', q]).toString().trim();

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page, email } = await registerAndOnboard(browser, VPS[vp], 'qa25' + vp);
    const uid = sql(`select user_id from users where email='${email}'`);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: true });
    const api = (p, opt = {}) => page.evaluate(async ([p, opt]) => {
      const r = await fetch(p, { ...opt, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('accessToken') } });
      return { status: r.status, body: await r.json().catch(() => null) };
    }, [p, opt]);
    const summary = async () => (b => b?.user || {})((await api(`/api/v1/users/${uid}/dashboard`)).body);
    const profile = async (name) => {
      await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(3000);
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await shot(name);
      const t = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_${name}.txt`), t); return t;
    };
    const stat = (t, label) => { const m = t.match(new RegExp('([\\d—]+)\\s*\\n\\s*' + label)); return m ? m[1] : '?'; };

    // 1. Người mới
    let s = await summary();
    check(`${vp} người mới: API streak 0, tổng 0`, s.streakDays === 0 && s.totalActiveDays === 0, JSON.stringify(s));
    let t = await profile('1_ho_so_nguoi_moi');
    check(`${vp} người mới: Hồ sơ 0 / 0`, stat(t, 'Chuỗi duy trì') === '0' && stat(t, 'Tổng ngày hoạt động') === '0');
    check(`${vp} Hồ sơ ghi rõ EXP từ thử thách`, /EXP · cộng khi hoàn thành thử thách/.test(t) && /Tiến độ EXP cấp độ · từ thử thách/.test(t));
    check(`${vp} Hồ sơ không tràn ngang`, await noHScroll(page));

    // 2. Ghi 1 bữa (API thật như nút "Ghi nhanh")
    const r = await api('/api/daily-nutrition/manual', { method: 'POST', body: JSON.stringify({ mealName: 'Phở bò', mealType: 'LUNCH', calories: 450, protein: 25, carbs: 55, fat: 12 }) });
    check(`${vp} ghi bữa 200/201`, r.status === 200 || r.status === 201, String(r.status));
    s = await summary();
    check(`${vp} sau ghi bữa: API streak 1, tổng 1`, s.streakDays === 1 && s.totalActiveDays === 1, JSON.stringify(s));
    t = await profile('2_ho_so_sau_ghi_bua');
    check(`${vp} sau ghi bữa: Hồ sơ 1 / 1`, stat(t, 'Chuỗi duy trì') === '1' && stat(t, 'Tổng ngày hoạt động') === '1');

    // 3. Tập hết buổi cùng ngày → vẫn 1 ngày (không cộng trùng)
    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).waitFor({ timeout: 30000 }); await page.waitForTimeout(800);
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
    await page.getByRole('button', { name: /Bỏ qua đánh giá & lưu buổi/ }).click(); await page.waitForTimeout(3000);
    const completed = Number(sql(`select count(*) from daily_training_logs where user_id=${uid} and status='COMPLETED'`));
    check(`${vp} buổi tập lưu COMPLETED trong DB`, completed > 0, completed + ' dòng');
    s = await summary();
    check(`${vp} tập + ghi bữa cùng ngày: vẫn streak 1, tổng 1`, s.streakDays === 1 && s.totalActiveDays === 1, JSON.stringify(s));

    // 4. Thêm 1 bài COMPLETED hôm qua (giờ VN) + 1 bữa 3 ngày trước → chuỗi 2 (hôm nay + hôm qua), tổng 3
    sql(`insert into daily_training_logs (user_id, tp_id, day_number, training_date, status, completed_at, is_deleted)
         select user_id, tp_id, day_number, training_date - 1, 'COMPLETED', now() - interval '1 day', false
         from daily_training_logs where user_id=${uid} and status='COMPLETED' limit 1`);
    sql(`insert into daily_nutrition_logs (user_id, tracking_date, meal_name, meal_type, calories, created_at, source)
         values (${uid}, current_date - 3, 'Cơm tấm', 'DINNER', 600, now() - interval '3 day', 'MANUAL')`);
    // bữa 0 kcal không tính
    sql(`insert into daily_nutrition_logs (user_id, tracking_date, meal_name, meal_type, calories, created_at, source)
         values (${uid}, current_date - 6, 'Nước lọc', 'OTHER', 0, now() - interval '6 day', 'MANUAL')`);
    s = await summary();
    check(`${vp} hôm nay + hôm qua + 3 ngày trước: streak 2, tổng 3 (bữa 0 kcal không tính)`, s.streakDays === 2 && s.totalActiveDays === 3, JSON.stringify(s));
    t = await profile('3_ho_so_chuoi_2_tong_3');
    check(`${vp} Hồ sơ 2 / 3`, stat(t, 'Chuỗi duy trì') === '2' && stat(t, 'Tổng ngày hoạt động') === '3');
    await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3000); await page.keyboard.press('Escape');
    const th = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_4_tong_quan.txt`), th);
    await shot('4_tong_quan');
    check(`${vp} Tổng quan "Chuỗi duy trì 2 ngày"`, /Chuỗi duy trì\s*\n?\s*2 ngày/.test(th));

    // 5. API dashboard lỗi → "—", không phải số 0 giả
    await page.route('**/api/v1/users/*/dashboard', (route) => route.fulfill({ status: 500, body: '{}' }));
    t = await profile('5_ho_so_api_loi');
    check(`${vp} API lỗi: Hồ sơ hiện "—"`, stat(t, 'Chuỗi duy trì') === '—' && stat(t, 'Tổng ngày hoạt động') === '—');
    await page.unroute('**/api/v1/users/*/dashboard');
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
