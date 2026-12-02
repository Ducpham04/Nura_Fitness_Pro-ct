// STD-01: onboarding hỏi đối tượng cần thận trọng (H1), chặn mục tiêu BMI < 18,5 (H3).
// node std01-check.cjs <outdir>   (cần scripts/auto/run-local.sh đang chạy)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = 'http://localhost:5173'; const API = 'http://localhost:8080';
const OUT = process.argv[2] || __dirname; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function register(tag) {
  const email = `std01-${tag}-${Date.now()}@viway.test`, pw = 'Std01Test123!';
  const r = await fetch(API + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Người Thử STD01', email, password: pw }) });
  if (!r.ok) throw new Error('register ' + r.status);
  return { email, pw };
}

async function run(browser, vp, scenario) {
  const { email, pw } = await register(`${vp}-${scenario}`);
  const mobile = VPS[vp].width < 500;
  const ctx = await browser.newContext({ viewport: VPS[vp], locale: 'vi-VN', hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage(); page.setDefaultTimeout(20000);
  const bodyPosts = []; let dashboard = null;
  page.on('request', (r) => { if (r.url().endsWith('/api/user/profile/body') && r.method() === 'POST') bodyPosts.push(r.postData()); });
  page.on('response', async (r) => {
    if (/\/api\/dashboard(\?|$)/.test(r.url()) && r.request().method() === 'GET') { try { dashboard = await r.text(); } catch { /* */ } }
  });
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${vp}_${scenario}_${n}.png`), fullPage: true });

  await page.goto(BASE + '/login');
  await page.getByPlaceholder('your@email.com').fill(email);
  await page.locator('input[type="password"]').fill(pw);
  await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
  await page.waitForURL(/onboarding/);
  await page.waitForTimeout(800);

  check(`${vp} bộ chọn tuổi có tới 100`, (await page.locator('.vw-picker-scroll').first().getByText('100', { exact: true }).count()) === 1);
  const pregnantBox = page.getByRole('checkbox', { name: /mang thai/ });
  const chronicBox = page.getByRole('checkbox', { name: /bệnh mạn tính/ });

  if (scenario === 'nu-mang-thai') {
    await page.getByRole('button', { name: /Nữ/ }).first().click();
    check(`${vp} chọn Nữ thì có câu hỏi mang thai/cho con bú`, await pregnantBox.isVisible());
    await pregnantBox.click();
    check(`${vp} ô mang thai aria-checked=true`, (await pregnantBox.getAttribute('aria-checked')) === 'true');
    const b = await pregnantBox.boundingBox();
    check(`${vp} ô tick cao ≥ 44px`, !!b && b.height >= 44, b ? `${Math.round(b.height)}px` : '');
    check(`${vp} hiện lời khuyên giữ cân + hỏi bác sĩ`, await page.getByText(/chỉ tính mức calo giữ cân/).first().isVisible());
    check(`${vp} bước 1 không tràn ngang`, await noHScroll(page));
    await shot('1_buoc_than_the');
  } else {
    await page.getByRole('button', { name: /Nam/ }).first().click();
    check(`${vp} chọn Nam thì không hỏi mang thai`, !(await pregnantBox.isVisible()));
    check(`${vp} vẫn hỏi bệnh mạn tính`, await chronicBox.isVisible());
    check(`${vp} không tick gì thì không hiện cảnh báo`, !(await page.getByText(/chỉ tính mức calo giữ cân/).first().isVisible().catch(() => false)));
    await shot('1_buoc_than_the');
  }
  await page.getByRole('button', { name: /Tiếp tục/ }).click();
  await page.getByRole('button', { name: /Giảm mỡ/ }).first().click();
  if (scenario === 'nu-mang-thai') {
    check(`${vp} chọn "Giảm mỡ" thì báo calo tính ở mức giữ cân`, await page.getByText(/Viway vẫn lưu mục tiêu này/).isVisible());
    check(`${vp} bước 2 không tràn ngang`, await noHScroll(page));
    await shot('2_muc_tieu');
  }
  await page.getByRole('button', { name: /Tiếp tục/ }).click();
  await page.getByRole('button', { name: /Vận động nhẹ/ }).click();
  await page.getByRole('button', { name: /Tạo kế hoạch cho tôi/ }).click();
  await page.waitForURL(/\/assessment/);
  await page.waitForTimeout(800);
  const sent = bodyPosts[bodyPosts.length - 1] || '';
  check(`${vp} không gửi cứng injuryNotes "none"`, !/injuryNotes/.test(sent), sent.slice(0, 200));
  if (scenario === 'nu-mang-thai') {
    check(`${vp} gửi pregnantOrBreastfeeding=true`, /"pregnantOrBreastfeeding":true/.test(sent));
    check(`${vp} trang đánh giá báo chỉ giữ cân`, await page.getByText(/Viway chỉ tính mức calo giữ cân/).isVisible());
    check(`${vp} trang đánh giá không ghi "Giảm mỡ (−500"`, !(await page.getByText(/−500 kcal\/ngày/).count()));
    check(`${vp} trang đánh giá không tràn ngang`, await noHScroll(page));
    await shot('3_danh_gia');
  } else {
    check(`${vp} gửi pregnantOrBreastfeeding=false`, /"pregnantOrBreastfeeding":false/.test(sent));
  }
  await page.getByRole('button', { name: /Bắt đầu sử dụng/ }).click();
  await page.waitForURL(/\/welcome/);
  await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3500);

  // Số liệu từ backend (một nguồn NutritionTargets)
  const token = await page.evaluate(() => localStorage.getItem('accessToken'));
  const hdr = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const body = await (await fetch(API + '/api/user/profile/body', { headers: hdr })).json();
  const dash = await (await fetch(`${API}/api/v1/users/${body?.data?.userId}/dashboard`, { headers: hdr })).text();
  // Nữ 25t 65 kg 170 cm vận động nhẹ: BMR 1.426,5 × 1,375 = 1.961 (giữ cân, không −500)
  // Nam 25t 65 kg 170 cm vận động nhẹ: BMR 1.592,5 × 1,375 = 2.189,7 − 500 = 1.690
  const expect = scenario === 'nu-mang-thai' ? 1961 : 1690;
  check(`${vp} API hồ sơ trả medicalCaution=${scenario === 'nu-mang-thai'}`, body?.data?.medicalCaution === (scenario === 'nu-mang-thai'), JSON.stringify(body?.data ?? body).slice(0, 160));
  check(`${vp} Tổng quan (API) mục tiêu ${expect} kcal`, new RegExp(`"[a-zA-Z]*[Cc]alor[a-zA-Z]*Goal"\\s*:\\s*${expect}(\\.0)?[,}]`).test(dash), (dash.match(/"[a-zA-Z]*[Cc]alor[a-zA-Z]*"\s*:\s*[\d.]+/g) || []).slice(0, 4).join(' '));
  await shot('4_tong_quan');

  // H3: cân nặng mục tiêu BMI < 18,5 bị từ chối, hợp lệ thì nhận
  const bad = await (await fetch(API + '/api/user/health-profile', { method: 'POST', headers: hdr, body: JSON.stringify({ goalWeightKg: 50, dailyActivityLevel: 'light', primaryGoal: 'Weight Loss' }) })).json();
  check(`${vp} mục tiêu 50 kg (cao 170 cm, BMI 17,3) bị từ chối`, bad.success === false && /53,5 kg/.test(bad.message), bad.message);
  const good = await (await fetch(API + '/api/user/health-profile', { method: 'POST', headers: hdr, body: JSON.stringify({ goalWeightKg: 60, dailyActivityLevel: 'light', primaryGoal: 'Weight Loss' }) })).json();
  check(`${vp} mục tiêu 60 kg được nhận`, good.success === true, good.message);
  // H1 tuổi: ngoài 10–100 bị từ chối
  const age9 = await (await fetch(API + '/api/user/profile/body', { method: 'POST', headers: hdr, body: JSON.stringify({ age: 9 }) })).json();
  check(`${vp} tuổi 9 bị từ chối`, age9.success === false, age9.message);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    for (const sc of ['nu-mang-thai', 'nam-binh-thuong']) {
      try { await run(browser, vp, sc); } catch (e) { check(`${vp} ${sc} chạy hết luồng`, false, String(e).slice(0, 200)); }
    }
  }
  await browser.close();
  const txt = results.join('\n'); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), txt + '\n'); console.log(txt);
  console.log(`\n${results.filter(r => r.startsWith('OK')).length}/${results.length} đạt`);
})();
