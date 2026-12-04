// QA-26: lịch tập không còn chữ tiếng Anh (độ khó, nhóm cơ, "Recovery"), tiêu đề không bị cắt ở 390 px,
// thẻ "Hôm nay" không đổi theo ngày đang bấm xem. Backend thật, không AI (lịch cơ bản).
// node qa26-check.cjs <outdir> [desktop|mobile|all]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2] || __dirname; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const EN_MUSCLES = ['Ankle','Biceps','Brachialis','Calves','Chest','Core','Deltoid','Erector Spinae','Forearms','Glutes','Hamstrings',
  'Hip Abductors','Hip Flexors','Hip Rotators','Inner Thigh','Latissimus Dorsi','Legs','Obliques','Peroneal','Quadriceps',
  'Rear Deltoid','Rectus Abdominis','Rhomboid','Rotator Cuff','Serratus','Shoulders','Soleus','Spine','Transverse Abdominis',
  'Trapezius','Upper Back','Upper Chest','Upper Trapezius','Lower Chest','Inner Chest','Training'];
const enFound = (t) => {
  const bad = [];
  if (/\b(EASY|MEDIUM|HARD)\b/.test(t)) bad.push('EASY/MEDIUM/HARD');
  if (/\bRecovery\b/.test(t)) bad.push('Recovery');
  if (/\b(dumbbell|barbell|cable|machine)\b/i.test(t)) bad.push('dumbbell/barbell (tạ gợi ý)');
  for (const m of EN_MUSCLES) {
    // "Tay trước (Biceps)"/"Tay sau (Triceps)" là chú thích có chủ đích
    const re = new RegExp(`(^|[^(A-Za-z])${m}(?![A-Za-z)])`, 'm');
    if (re.test(t)) bad.push(m);
  }
  return bad;
};

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page } = await registerAndOnboard(browser, VPS[vp], 'qa26' + vp);
    const shot = (name, full = true) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: full });

    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).waitFor({ timeout: 30000 });
    // Ghi 1 bữa (API thật như "Ghi nhanh") để thẻ "Hôm nay" (Kcal nạp/đốt) hiện ra, rồi tải lại
    await page.evaluate(async () => {
      await fetch('/api/daily-nutrition/manual', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('accessToken') },
        body: JSON.stringify({ mealName: 'Phở bò', mealType: 'LUNCH', calories: 450, protein: 25, carbs: 55, fat: 12 }) });
    });
    await page.reload(); await page.waitForTimeout(3500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await shot('1_lich_tap');
    await page.locator('h2').first().screenshot({ path: path.join(OUT, `${vp}_1b_tieu_de.png`) }).catch(() => {});
    const t1 = await page.locator('main').innerText().catch(() => page.locator('body').innerText());
    fs.writeFileSync(path.join(OUT, `${vp}_1_lich_tap.txt`), t1);
    const bad1 = enFound(t1);
    check(`${vp} lịch tập: không còn chữ tiếng Anh (độ khó/nhóm cơ/Recovery)`, bad1.length === 0, bad1.join(', '));
    check(`${vp} lịch tập: nhãn độ khó tiếng Việt (Dễ/Vừa/Khó)`, /\n(Dễ|Vừa|Khó)\n/.test(t1));
    const title = await page.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find(e => e.previousElementSibling?.textContent?.includes('Báo cáo luyện tập'));
      if (!h) return null;
      const r = h.getBoundingClientRect();
      return { text: h.textContent, clipped: h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1, right: r.right, vw: window.innerWidth };
    });
    check(`${vp} tiêu đề không bị cắt`, !!title && !title.clipped && title.right <= title.vw, JSON.stringify(title));
    check(`${vp} có ô "Kcal dự kiến", không còn "Kcal hôm nay"`, /Kcal dự kiến/.test(t1) && !/Kcal hôm nay/.test(t1));
    const todayCard = async () => (await page.locator('body').innerText()).match(/Kcal đốt\n+([^\n]+)/)?.[1] || '';
    const before = await todayCard();
    check(`${vp} thẻ "Hôm nay" có Kcal đốt (0, chưa tập) / mục tiêu buổi hôm nay`, /^0\s*\/\s*[\d.]+$/.test(before.trim()), before);
    check(`${vp} lịch tập: không tràn ngang`, await noHScroll(page));

    // Bấm sang ngày tập khác trong lịch tháng
    const cell = page.getByText(/^0\/\d+$/).nth(1);
    if (await cell.count()) {
      await cell.scrollIntoViewIfNeeded(); await cell.click(); await page.waitForTimeout(1500);
      await shot('2_ngay_khac');
      const t2 = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_2_ngay_khac.txt`), t2);
      const bad2 = enFound(t2);
      check(`${vp} ngày khác: không còn chữ tiếng Anh`, bad2.length === 0, bad2.join(', '));
      const after = await todayCard();
      const planned = (t2.match(/Kcal dự kiến\n+([^\n]+)/) || [])[1];
      results.push(`INFO ${vp} ngày khác: Kcal dự kiến của ngày đang xem = ${planned}, thẻ Hôm nay = ${after}`);
      check(`${vp} ngày khác: thẻ "Hôm nay" giữ nguyên số kcal đốt / mục tiêu`, before === after, `${before} → ${after}`);
      check(`${vp} ngày khác: không tràn ngang`, await noHScroll(page));
    } else results.push(`INFO ${vp} không tìm thấy ô ngày khác trong lịch tháng`);
    await page.context().close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
