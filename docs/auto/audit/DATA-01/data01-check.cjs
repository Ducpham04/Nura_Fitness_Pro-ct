// DATA-01: Tổng quan hiện mục tiêu calo/macro khớp backend (NutritionTargets) ở 2 khổ.
// Chạy: set -a; source .env.auto; set +a; AUTO_EMAIL=<email> node docs/auto/audit/DATA-01/data01-check.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    await p.goto('http://localhost:5173/login');
    await p.getByPlaceholder('your@email.com').fill(process.env.AUTO_EMAIL);
    await p.locator('input[type="password"]').fill(process.env.AUTO_USER_PASSWORD);
    await p.getByRole('button', { name: /Đăng nhập/ }).last().click();
    await p.waitForURL(/dashboard|welcome|onboarding/, { timeout: 20000 });
    await p.goto('http://localhost:5173/dashboard');
    await p.waitForTimeout(4000);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    const txt = await p.locator('body').innerText();
    const hits = txt.split('\n').filter(l => /1[.,]?249|132\s*g|118\s*g|28\s*g|216|kcal/i.test(l)).slice(0, 15);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(name, 'overflow=', overflow, JSON.stringify(hits));
    await p.screenshot({ path: `docs/auto/audit/DATA-01/${name}_tong_quan.png`, fullPage: true });
    await p.close();
  }
  await b.close();
})();
