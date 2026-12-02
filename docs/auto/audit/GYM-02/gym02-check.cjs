// GYM-02: tự điền số lần trước + đồng hồ nghỉ có "+30 giây", chạy với backend thật (không AI).
// node gym02-check.cjs <outdir> [desktop|mobile|all]
// Đăng ký → onboarding → tạo lịch cơ bản → tập bài 1 (20/22,5/25 kg, hiệp 1 bớt 1 lần) → lưu
// → thoát → "Làm lại bài này" → hiệp 1 tự điền 20 kg + đúng số lần, có dòng "Lần trước"
// → hiệp 2 tự điền số lần của hiệp 2 lần trước, "Dùng số này" điền 22,5 kg → đồng hồ nghỉ +30 giây.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const KG = ['20', '22,5', '25'];
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const repValue = async (page) => Number((await page.locator('p.font-grotesk.text-6xl').first().innerText()).trim());

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`) });
    const saves = [];
    page.on('response', r => { if (r.url().includes('/daily-training-logs') && r.request().method() === 'POST') saves.push(r.status()); });

    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    const next = page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ });
    await next.waitFor({ timeout: 30000 });
    await next.click(); await page.waitForTimeout(1500);

    const kgInput = page.locator('#gym-kg-input');
    const done = page.getByRole('button', { name: /Hoàn thành hiệp/ });
    check(`${vp} lần đầu: không có dòng "Lần trước", ô kg trống`, !(await page.locator('p', { hasText: /^Lần trước/ }).isVisible().catch(() => false)) && (await kgInput.inputValue()) === '');
    const target = await repValue(page);
    // Hiệp 1 bớt 1 lần để kiểm tra số lần được tự điền đúng của lần trước (không phải mục tiêu)
    const reps = [target - 1, target, target];
    for (let i = 0; i < 3; i++) {
      const skipRest = page.getByRole('button', { name: /Bỏ qua nghỉ/ });
      if (await skipRest.isVisible().catch(() => false)) { await skipRest.click(); await page.waitForTimeout(300); }
      await kgInput.fill(KG[i]);
      while ((await repValue(page)) > reps[i]) await page.getByRole('button', { name: '-', exact: true }).click();
      while ((await repValue(page)) < reps[i]) await page.getByRole('button', { name: '+', exact: true }).click();
      await done.click(); await page.waitForTimeout(500);
    }
    // bài 1 xong → tự lưu và chuyển bài 2
    await page.waitForTimeout(2500);
    check(`${vp} bài 1 đã lưu (POST 200)`, saves.length > 0 && saves.every(s => s === 200), JSON.stringify(saves));
    await page.getByTitle('Thoát bài tập').click(); await page.waitForTimeout(1500);

    // Làm lại bài 1
    await page.getByTitle('Làm lại bài này').first().click(); await page.waitForTimeout(2500);
    const prevLine = page.locator('p', { hasText: /^Lần trước/ }).first();
    check(`${vp} làm lại: có dòng "Lần trước (Hôm nay)"`, await prevLine.isVisible().catch(() => false), await prevLine.innerText().catch(() => ''));
    check(`${vp} hiệp 1 tự điền 20 kg`, (await kgInput.inputValue()) === '20', await kgInput.inputValue());
    check(`${vp} hiệp 1 tự điền ${reps[0]} lần (của lần trước, không phải mục tiêu ${target})`, (await repValue(page)) === reps[0], String(await repValue(page)));
    check(`${vp} dòng "Lần trước" ghi hiệp 1: 20 kg × ${reps[0]}`, (await prevLine.innerText()).includes(`hiệp 1: 20 kg × ${reps[0]}`));
    const useBtn = page.getByRole('button', { name: 'Dùng số này' });
    const ub = await useBtn.boundingBox();
    check(`${vp} nút "Dùng số này" cao ≥ 44px`, !!ub && ub.height >= 44, ub ? `${Math.round(ub.width)}×${Math.round(ub.height)}` : '');
    await prevLine.scrollIntoViewIfNeeded(); await shot('1_tu_dien_hiep_1');
    check(`${vp} không tràn ngang`, await noHScroll(page));

    // Hiệp 1 → hiệp 2: số lần lấy từ hiệp 2 lần trước, kg giữ mức vừa tập
    await done.click(); await page.waitForTimeout(600);
    check(`${vp} hiệp 2: số lần = hiệp 2 lần trước (${reps[1]})`, (await repValue(page)) === reps[1], String(await repValue(page)));
    check(`${vp} hiệp 2: kg giữ 20 (mức vừa tập)`, (await kgInput.inputValue()) === '20');
    check(`${vp} hiệp 2: dòng "Lần trước" ghi 22,5 kg`, (await page.locator('p', { hasText: /^Lần trước/ }).first().innerText()).includes('hiệp 2: 22,5 kg'));
    await useBtn.click();
    check(`${vp} "Dùng số này" điền 22,5 kg`, (await kgInput.inputValue()) === '22,5');

    // Đồng hồ nghỉ: +30 giây
    const plus = page.getByRole('button', { name: "Nghỉ thêm 30 giây" });
    check(`${vp} đang nghỉ có nút "+30 giây"`, await plus.isVisible());
    const pb = await plus.boundingBox();
    check(`${vp} nút "+30 giây" cao ≥ 44px`, !!pb && pb.height >= 44);
    const readRest = async () => {
      const t = await page.getByText('Đang nghỉ').locator('..').innerText();
      const m = t.match(/(\d+):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
    };
    const before = await readRest();
    await plus.click(); await page.waitForTimeout(200);
    const after = await readRest();
    check(`${vp} +30 giây cộng thêm ~30 giây nghỉ`, after - before >= 28 && after - before <= 31, `${before}s → ${after}s`);
    await page.getByText('Đang nghỉ').scrollIntoViewIfNeeded(); await shot('2_nghi_cong_30_giay');
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
