// DEC-03: mở màn chọn gói từ Hồ sơ, kiểm tra dòng "Lưu bữa quét bằng AI 6 lần / ngày" ở 2 khổ.
// Chạy: set -a; source .env.auto; set +a; node docs/auto/audit/DEC-03/dec03-check.cjs
const { chromium } = require('playwright');
const out = __dirname;
(async () => {
  const browser = await chromium.launch();
  let fail = 0;
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp });
    await page.goto('http://localhost:5173/login');
    await page.getByPlaceholder('your@email.com').fill(process.env.AUTO_USER_EMAIL);
    await page.locator('input[type="password"]').fill(process.env.AUTO_USER_PASSWORD);
    await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
    await page.waitForURL(/dashboard|onboarding|welcome/, { timeout: 20000 });
    await page.waitForTimeout(4000); // Tổng quan có thể tự chuyển sang onboarding sau khi tải hồ sơ
    if (/onboarding/.test(page.url())) {
      // tài khoản test chưa onboarding: đi hết onboarding một lần (giống QA-12)
      await page.getByRole('button', { name: /Nam/ }).first().click();
      await page.getByRole('button', { name: /Tiếp tục/ }).click();
      await page.getByRole('button', { name: /Giảm mỡ/ }).first().click();
      await page.getByRole('button', { name: /Tiếp tục/ }).click();
      await page.getByRole('button', { name: /Vận động đều/ }).click();
      await page.getByRole('button', { name: /Tạo kế hoạch cho tôi/ }).click();
      await page.waitForURL(/\/assessment/, { timeout: 20000 });
      await page.getByRole('button', { name: /Bắt đầu sử dụng/ }).click();
      await page.waitForURL(/\/welcome/, { timeout: 20000 });
    }
    await page.goto('http://localhost:5173/dashboard/profile');
    await page.getByRole('button', { name: /Nâng cấp/ }).first().click({ timeout: 20000 });
    const line = page.getByText('Lưu bữa quét bằng AI 6 lần / ngày');
    const ok = await line.first().isVisible({ timeout: 10000 }).catch(() => false);
    const unl = await page.getByText('Lưu bữa quét bằng AI không giới hạn').count();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (ok) await line.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/${name}_chon_goi.png` });
    console.log(name, { freeLine: ok, unlimitedLines: unl, overflow });
    if (!ok || unl < 1 || overflow) fail++;
    await page.close();
  }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
