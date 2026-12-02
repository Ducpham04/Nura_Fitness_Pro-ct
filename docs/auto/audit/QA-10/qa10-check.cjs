// QA-10: chụp SetupWizard ở 2 khổ. Dùng: node qa10.cjs <before|after> <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const MODE = process.argv[2];
const OUT = process.argv[3];
const BASE = 'http://localhost:5173';
const VPS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
fs.mkdirSync(OUT, { recursive: true });

async function register(email, pw) {
  const r = await fetch('http://localhost:8080/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Người Thử Wizard', email, password: pw }),
  });
  if (!r.ok) throw new Error('register ' + r.status);
}

async function freshUser(browser, vp) {
  const email = `wiz-${MODE}-${vp}-${Date.now()}@viway.test`;
  const pw = 'Wizard12345!';
  await register(email, pw);
  const ctx = await browser.newContext({ viewport: VPS[vp], locale: 'vi-VN' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(BASE + '/login');
  await page.getByPlaceholder('your@email.com').fill(email);
  await page.locator('input[type="password"]').fill(pw);
  await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
  await page.waitForURL(/onboarding/);
  await page.getByRole('button', { name: /Nam/ }).first().click();
  await page.getByRole('button', { name: /Tiếp tục/ }).click();
  await page.getByRole('button', { name: /Giảm mỡ/ }).first().click();
  await page.getByRole('button', { name: /Tiếp tục/ }).click();
  await page.getByRole('button', { name: /Vận động đều/ }).click();
  await page.getByRole('button', { name: /Tạo kế hoạch cho tôi/ }).click();
  await page.waitForURL(/\/assessment/);
  await page.getByRole('button', { name: /Bắt đầu sử dụng/ }).click();
  await page.waitForURL(/\/welcome/);
  await page.goto(BASE + '/dashboard');
  await page.getByText(/Chào mừng,/).waitFor();
  return { ctx, page };
}

const shot = async (page, name) => { await page.waitForTimeout(900); return page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const results = [];
const check = (name, ok) => { results.push(`${ok ? 'OK ' : 'FAIL'} ${name}`); };

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    const { ctx, page } = await freshUser(browser, vp);
    await shot(page, `${vp}_${MODE}_1_intro`);
    if (MODE === 'before') {
      await page.getByRole('button', { name: /Bắt đầu thiết lập ngay/ }).click();
      await page.getByRole('button', { name: /Tiếp theo/ }).click();
      await page.getByRole('button', { name: /Bỏ qua, tạo thực đơn ngay/ }).click();
      await page.waitForTimeout(8000);
      await shot(page, `${vp}_${MODE}_2_ket_ai_dang_xu_ly`);
      check(`${vp} vẫn kẹt "AI Đang Xử Lý" sau 8 giây`, await page.getByText('AI Đang Xử Lý').isVisible());
    } else {
      // 1) Esc đóng ở bước chào mừng
      await page.keyboard.press('Escape');
      check(`${vp} Esc đóng wizard`, await page.getByText(/Chào mừng,/).count() === 0);
      // 2) Mở lại bằng banner, nút X đóng
      const banner = page.getByRole('button', { name: /Thiết lập nhanh/ }).first();
      await banner.click();
      await page.getByText(/Chào mừng,/).waitFor();
      await page.getByRole('button', { name: 'Đóng' }).click();
      check(`${vp} nút X đóng wizard`, await page.getByText(/Chào mừng,/).count() === 0);
      // 3) Mở lại, "Để sau" ở bước ngân sách
      await banner.click();
      await page.getByRole('button', { name: /Bắt đầu thiết lập ngay/ }).click();
      await shot(page, `${vp}_${MODE}_2_ngan_sach`);
      const closeBox = await page.getByRole('button', { name: 'Đóng' }).boundingBox();
      check(`${vp} nút X ≥ 44px (${closeBox && Math.round(closeBox.width)}×${closeBox && Math.round(closeBox.height)})`, !!closeBox && closeBox.width >= 44 && closeBox.height >= 44);
      await page.getByRole('button', { name: /Tiếp theo/ }).click();
      await page.getByRole('button', { name: /Bỏ qua, tạo thực đơn ngay/ }).click();
      // 4) AI không chạy ở local → phải hiện lỗi tiếng Việt, có Thử lại + Để sau
      const alert = page.getByRole('alert');
      await alert.waitFor({ timeout: 30000 });
      await shot(page, `${vp}_${MODE}_3_loi_thu_lai`);
      const text = await alert.innerText();
      check(`${vp} hiện lỗi tiếng Việt, không lộ URL: "${text.replace(/\s+/g, ' ').slice(0, 90)}"`, !/http|localhost|I\/O|Exception/i.test(text));
      check(`${vp} có nút Thử lại`, await page.getByRole('button', { name: /Thử lại/ }).isVisible());
      await page.getByRole('button', { name: /Thử lại/ }).click();
      await alert.waitFor({ timeout: 30000 });
      check(`${vp} Thử lại chạy lại và báo lỗi lần nữa`, await alert.isVisible());
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      check(`${vp} không tràn ngang`, !overflow);
      await page.getByRole('button', { name: /Để sau/ }).click();
      check(`${vp} Để sau đóng wizard`, await page.getByRole('alert').count() === 0 && await page.getByText(/AI Đang Xử Lý/).count() === 0);
      await shot(page, `${vp}_${MODE}_4_da_dong`);
    }
    await ctx.close();
  }
  await browser.close();
  console.log(results.join('\n'));
  fs.writeFileSync(path.join(OUT, `ket-qua-${MODE}.txt`), results.join('\n') + '\n');
})().catch((e) => { console.error(e); console.log(results.join('\n')); process.exit(1); });
