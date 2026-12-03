// DEC-04: chụp chế độ sáng (viway-theme=light) tab Tập luyện + Dinh dưỡng để minh hoạ Q08.
const { chromium } = require('playwright'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const { page } = await registerAndOnboard(browser, { width: 390, height: 844 }, 'mobile');
  await page.evaluate(() => localStorage.setItem('viway-theme', 'light'));
  for (const [n, u] of [['tapluyen', '/dashboard/workout'], ['dinhduong', '/dashboard/diet']]) {
    await page.goto(BASE + u); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.screenshot({ path: path.join(__dirname, `mobile_1_sau_sang_${n}.png`) });
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
