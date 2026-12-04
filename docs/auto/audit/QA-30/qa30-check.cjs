// QA-30 (+ QA-27 phần BE, QA-29 phần BE): "Mục tiêu tuần này" lấy số buổi + kcal đốt từ kế hoạch thật,
// không còn "Hoàn thành 5 buổi tập" / "Đốt 3.000 kcal" ghi cứng; đường dẫn API sai trả 404 chứ không 500.
// Backend thật (scripts/auto/run-local.sh), không AI. node qa30-check.cjs <outdir> [desktop|mobile|all]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { execFileSync } = require('child_process');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2] || __dirname; const WHICH = process.argv[3] || 'all'; fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const sql = (q) => execFileSync('psql', ['-h', 'localhost', '-U', 'postgres', '-d', 'viway_auto', '-At', '-c', q],
  { env: { ...process.env, PGPASSWORD: process.env.DB_PASS || '123456' } }).toString().trim();
const viNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page, email } = await registerAndOnboard(browser, VPS[vp], 'qa30' + vp);
    const statuses = [];
    page.on('response', r => { if (r.url().includes('/api/')) statuses.push([r.status(), r.url().replace(/^https?:\/\/[^/]+/, '')]); });
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`), fullPage: true });
    const home = async (name) => {
      statuses.length = 0;
      await page.goto(BASE + '/dashboard'); await page.waitForTimeout(3500);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      await shot(name);
      const t = await page.locator('body').innerText(); fs.writeFileSync(path.join(OUT, `${vp}_${name}.txt`), t); return t;
    };

    // 1. Người mới, chưa có kế hoạch: không có mục tiêu buổi/kcal bịa
    const t1 = await home('1_tong_quan_chua_co_lich');
    check(`${vp} chưa có lịch: không còn "Đốt 3.000 kcal"`, !/3\.000 kcal/.test(t1));
    check(`${vp} chưa có lịch: không có mục tiêu "Hoàn thành 5 buổi tập"`, !/Hoàn thành 5 buổi tập/.test(t1));
    check(`${vp} chưa có lịch: vẫn còn mục tiêu ghi bữa`, /Ghi đủ bữa ăn trong tuần/.test(t1));
    check(`${vp} chưa có lịch: ô "Buổi tập / tuần" không còn mẫu số 5 bịa`, /Buổi tập \/ tuần\s*\n?\s*0 · chưa có lịch/.test(t1) && !/Buổi tập \/ tuần\s*\n?\s*0\/5/.test(t1));

    // 2. Tạo lịch cơ bản (không AI)
    await page.goto(BASE + '/dashboard/workout'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Tạo kế hoạch/ }).first().click();
    await page.getByRole('button', { name: 'TẠO KẾ HOẠCH AI', exact: true }).click();
    await page.getByRole('button', { name: /Bắt đầu bài tiếp theo/ }).waitFor({ timeout: 30000 });

    // Kỳ vọng tính độc lập từ DB: ngày có bài + tổng estimated_calories trong 7 ngày (chu kỳ theo user_training_sessions)
    const uid = sql(`select user_id from users where email='${email}'`);
    const ut = sql(`select ut_id||'|'||start_date from user_training where user_id=${uid} and status='active' order by ut_id desc limit 1`).split('|');
    const rows = sql(`select day_number||':'||coalesce(estimated_calories,0) from personalized_plan_detail where user_id=${uid} and ut_id=${ut[0]}`).split('\n').filter(Boolean).map(s => s.split(':').map(Number));
    const sessMax = Number(sql(`select coalesce(max(day_number),0) from user_training_sessions where ut_id=${ut[0]}`));
    const byDay = {}; let maxDay = 0; rows.forEach(([d, k]) => { byDay[d] = (byDay[d] || 0) + Math.max(0, k); maxDay = Math.max(maxDay, d); });
    const cycle = Math.max(maxDay, sessMax); const start = new Date(ut[1] + 'T00:00:00');
    const today = new Date(sql(`select current_date`) + 'T00:00:00');
    let expS = 0, expK = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const planDay = Math.round((d - start) / 86400000) + 1;
      const cd = (((planDay - 1) % cycle) + cycle) % cycle + 1;
      if (byDay[cd] != null) { expS++; expK += byDay[cd]; }
    }
    results.push(`INFO ${vp} kế hoạch: ${rows.length} bài, chu kỳ ${cycle} ngày, kỳ vọng ${expS} buổi / ${expK} kcal`);

    const t2 = await home('2_tong_quan_co_lich');
    check(`${vp} có lịch: "Hoàn thành ${expS} buổi tập" khớp kế hoạch`, new RegExp(`Hoàn thành ${expS} buổi tập`).test(t2));
    check(`${vp} có lịch: "Đốt ${viNum(expK)} kcal theo lịch tập" khớp tổng kcal dự kiến`, t2.includes(`Đốt ${viNum(expK)} kcal theo lịch tập`));
    check(`${vp} có lịch: ô "Buổi tập / tuần" 0/${expS}`, new RegExp(`Buổi tập / tuần\\s*0/${expS}`).test(t2));
    check(`${vp} có lịch: không còn 3.000 kcal / 5 buổi ghi cứng`, !/3\.000 kcal/.test(t2) && (expS === 5 || !/Hoàn thành 5 buổi tập/.test(t2)));
    const s500 = statuses.filter(([s]) => s >= 500);
    check(`${vp} Tổng quan: không request nào 5xx`, s500.length === 0, s500.map(x => x.join(' ')).join(', '));
    const logCalls = statuses.filter(([, u]) => /\/api\/user\/training\/\d+\/log/.test(u));
    results.push(`INFO ${vp} FE còn gọi /api/user/training/{id}/log ${logCalls.length} lần → ${[...new Set(logCalls.map(x => x[0]))].join(',') || '-'} (phần FE QA-29 làn ui)`);
    check(`${vp} có lịch: không tràn ngang`, await noHScroll(page));
    await page.context().close();
  }
  // QA-29 phần BE: đường dẫn không tồn tại → 404 JSON
  const r = await fetch('http://localhost:8080/api/user/training/1/log-khong-ton-tai-qa30');
  check(`BE: đường dẫn sai trả ${r.status} (cần 401/404, không 500)`, r.status === 404 || r.status === 401 || r.status === 403);
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\n');
  console.log(results.join('\n'));
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, 'ket-qua.txt'), results.join('\n') + '\nLỖI: ' + e.message + '\n'); process.exit(1); });
