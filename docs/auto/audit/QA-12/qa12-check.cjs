// QA-12: chụp modal Tạo kế hoạch AI ở 2 khổ. Dùng: node qa10.cjs <before|after> <outdir>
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
    body: JSON.stringify({ fullName: 'Người Thử Thực Đơn', email, password: pw }),
  });
  if (!r.ok) throw new Error('register ' + r.status);
}

async function freshUser(browser, vp) {
  const email = `meal-${MODE}-${vp}-${Date.now()}@viway.test`;
  const pw = 'Wizard12345!';
  await register(email, pw);
  const ctx = await browser.newContext({ viewport: VPS[vp], locale: 'vi-VN' });
  if (MODE === 'light') await ctx.addInitScript(() => { try { localStorage.setItem('viway-theme', 'light'); } catch {} });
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
    await page.keyboard.press('Escape'); // đóng SetupWizard (QA-10)
    await page.goto(BASE + '/dashboard/diet');
    await page.getByRole('button', { name: /Tạo kế hoạch AI/i }).first().click();
    const dialog = page.getByRole('dialog');
    const modal = (await dialog.count()) ? dialog : page.locator('.z-\\[60\\]');
    await page.waitForTimeout(1200);
    await shot(page, `${vp}_${MODE}_1_modal`);
    const text = (await page.locator('body').innerText());
    for (const bad of ['Smart Meal', 'Master Data', 'GROQ', 'food_id', 'Daily Budget', 'Generate Smart Plan', 'bảng foods']) {
      check(`${vp} không còn "${bad}"`, !text.toLowerCase().includes(bad.toLowerCase()));
    }
    // đầu modal không bị thanh trên che: phần tử ở tâm tiêu đề phải thuộc modal
    const h = page.getByRole('dialog').getByRole('heading').first();
    if (await h.count()) {
      const b = await h.boundingBox();
      const inside = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest('[role="dialog"]'); }, [b.x + 10, b.y + b.height / 2]);
      check(`${vp} tiêu đề modal không bị che (y=${Math.round(b.y)})`, inside && b.y >= 0);
    } else check(`${vp} có tiêu đề modal`, false);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    check(`${vp} không tràn ngang`, !overflow);
    if (MODE === 'after') {
      check(`${vp} ô tìm thực phẩm có nhãn`, (await page.getByLabel('Tìm thực phẩm').count()) === 1);
      await page.keyboard.press('Escape');
      check(`${vp} Esc đóng modal`, (await page.getByRole('dialog').count()) === 0);
      await page.getByRole('button', { name: /Tạo kế hoạch AI/i }).first().click();
      await page.getByRole('dialog').waitFor();
      check(`${vp} ngân sách hiển thị dạng 80.000`, (await page.getByLabel(/Ngân sách mỗi ngày/).inputValue()) === '80.000');
      await page.getByRole('button', { name: /Tạo thực đơn 7 ngày/ }).click();
      const alert = page.getByRole('alert');
      await alert.waitFor({ timeout: 30000 });
      await shot(page, `${vp}_${MODE}_2_loi`);
      const ab = await alert.boundingBox();
      check(`${vp} khung lỗi nằm trong màn hình`, !!ab && ab.y >= 0 && ab.y + ab.height <= VPS[vp].height);
      check(`${vp} nút chính đổi thành Thử lại`, await page.getByRole('button', { name: /Thử lại/ }).isVisible());
      const at = await alert.innerText();
      check(`${vp} lỗi tiếng Việt, không lộ URL: "${at.replace(/\s+/g, ' ').slice(0, 90)}"`, !/http|localhost|I\/O|failed/i.test(at));
    }
    await ctx.close();
  }
  await browser.close();
  console.log(results.join('\n'));
  fs.writeFileSync(path.join(OUT, `ket-qua-${MODE}.txt`), results.join('\n') + '\n');
})().catch((e) => { console.error(e); console.log(results.join('\n')); process.exit(1); });
