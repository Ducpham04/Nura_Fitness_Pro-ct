// QA-24: tên bài tập tiếng Việt (V32) + nhãn loại bài "Sức mạnh", chạy với backend thật (không AI).
// node qa24-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký → onboarding → Tập: tạo lịch cơ bản → danh sách bài → màn đang tập → tập xong bài 1 → Nhật ký.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// Cặp (tên gốc, tên Việt) lấy thẳng từ V32
const v32 = fs.readFileSync(path.join(__dirname, '../../../../backend/src/main/resources/db/migration/V32__exercise_name_vi.sql'), 'utf8');
const PAIRS = [...v32.matchAll(/^\s*\('((?:[^']|'')*)', '((?:[^']|'')*)'\)/gm)].map(m => [m[1].replace(/''/g, "'"), m[2].replace(/''/g, "'")]);
const EN = PAIRS.filter(([en, vi]) => en !== vi).map(([en]) => en);
const VI = PAIRS.map(([, vi]) => vi);
const enFound = (t) => EN.filter(n => new RegExp(`(^|[^A-Za-z])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`).test(t));
const viFound = (t) => [...new Set(VI.filter(n => t.includes(n)))];

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: name.includes('list') || name.includes('nhat_ky') });
    const saves = [];
    page.on('response', r => { if (r.url().includes('/daily-training-logs') && r.request().method() === 'POST') saves.push(r.status()); });

    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    const next = page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ });
    await next.waitFor({ timeout: 30000 }); await page.waitForTimeout(1000);

    let t = await page.locator('main').innerText();
    check(`${vp} Tập: danh sách bài có tên Việt`, viFound(t).length >= 3, viFound(t).slice(0, 5).join(' | '));
    check(`${vp} Tập: không còn tên bài tiếng Anh`, enFound(t).length === 0, enFound(t).join(', '));
    check(`${vp} Tập: không còn nhãn "Strength"`, !/\bStrength\b/i.test(t.replace(/Strength phase/gi, '')));
    check(`${vp} Tập: có nhãn "Sức mạnh"/"Cardio"/"Linh hoạt"`, /Sức mạnh|Cardio|Linh hoạt/.test(t));
    await shot('1_tap_list'); check(`${vp} Tập: không tràn ngang`, await noHScroll(page));

    await next.click(); await page.waitForTimeout(1500);
    t = await page.locator('body').innerText();
    check(`${vp} màn đang tập: tên bài tiếng Việt`, viFound(t).length >= 1 && enFound(t).length === 0, `${viFound(t).slice(0, 2).join(' | ')}${enFound(t).length ? ' / EN: ' + enFound(t).join(', ') : ''}`);
    check(`${vp} màn đang tập: không có "Strength"`, !/\bStrength\b/i.test(t.replace(/Strength phase/gi, '')));
    await shot('2_dang_tap');
    const kgInput = page.locator('#gym-kg-input'); const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
    for (let i = 0; i < 3; i++) {
      const skipRest = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skipRest.isVisible().catch(() => false)) { await skipRest.click(); await page.waitForTimeout(300); }
      if (await kgInput.isVisible().catch(() => false)) await kgInput.fill('10');
      await done.click(); await page.waitForTimeout(500);
    }
    await page.waitForTimeout(2500);
    check(`${vp} bài 1 đã lưu (POST 200)`, saves.length > 0 && saves.every(s => s === 200), JSON.stringify(saves));

    await page.goto(BASE + '/dashboard/logbook'); await page.waitForTimeout(3000);
    t = await page.locator('main').innerText();
    check(`${vp} Nhật ký: tên bài tiếng Việt`, viFound(t).length >= 1, viFound(t).join(' | '));
    check(`${vp} Nhật ký: không có tên bài tiếng Anh`, enFound(t).length === 0, enFound(t).join(', '));
    check(`${vp} Nhật ký: nhãn loại bài tiếng Việt, không "strength"`, !/\bstrength\b/i.test(t) && /Sức mạnh|Cardio|Linh hoạt/.test(t));
    await shot('3_nhat_ky'); check(`${vp} Nhật ký: không tràn ngang`, await noHScroll(page));
    await page.reload(); await page.waitForTimeout(3000);
    check(`${vp} Nhật ký sau tải lại vẫn tên Việt`, viFound(await page.locator('main').innerText()).length >= 1);
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
