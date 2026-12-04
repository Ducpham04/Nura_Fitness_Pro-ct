// DEC-02b: giao diện "Xoá vĩnh viễn" ở Hồ sơ → Cài đặt tài khoản, chạy với backend thật.
// node dec02b-check.cjs <outdir> [desktop|mobile|all] [before]
// Đăng ký tài khoản mới → onboarding → Hồ sơ → Cài đặt tài khoản → Xoá vĩnh viễn (2 bước)
// → về Landing có toast, tải lại không còn đăng nhập, đăng nhập lại bằng mật khẩu cũ bị từ chối.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { BASE, registerAndOnboard } = require('../GYM-01/lib.cjs');
const OUT = process.argv[2]; const WHICH = process.argv[3] || 'all'; const BEFORE = process.argv[4] === 'before';
fs.mkdirSync(OUT, { recursive: true });
const VPS = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = []; const check = (n, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  const browser = await chromium.launch();
  for (const vp of Object.keys(VPS)) {
    if (WHICH !== 'all' && WHICH !== vp) continue;
    const { page, email, pw } = await registerAndOnboard(browser, VPS[vp], vp);
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${vp}_${name}.png`) });
    await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(2500); await page.keyboard.press('Escape');
    await page.getByText('Cài đặt tài khoản', { exact: true }).click();
    const danger = page.getByText('Vùng nguy hiểm');
    await danger.scrollIntoViewIfNeeded();
    await shot(BEFORE ? '0_truoc_vung_nguy_hiem' : '1_vung_nguy_hiem');
    if (BEFORE) continue;

    const open = page.getByRole('button', { name: /Xoá vĩnh viễn tài khoản và dữ liệu/ });
    check(`${vp} có nút "Xoá vĩnh viễn" cạnh "Vô hiệu hoá"`, await open.isVisible() && await page.getByRole('button', { name: /Vô hiệu hoá tài khoản/ }).isVisible());
    await open.click();
    const dlg = page.getByRole('dialog', { name: 'Xoá vĩnh viễn tài khoản' });
    await dlg.waitFor();
    check(`${vp} bước 1 nêu không hoàn tác được + thanh toán ẩn danh`, await dlg.getByText(/Không hoàn tác được/).isVisible() && await dlg.getByText(/thanh toán được giữ ở dạng ẩn danh/).isVisible());
    await shot('2_buoc1');
    check(`${vp} không tràn ngang (bước 1)`, await noHScroll(page));
    const small = await dlg.locator('button, input').evaluateAll(els => els
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44; })
      .map(e => (e.getAttribute('aria-label') || e.innerText).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().height)));
    check(`${vp} nút trong modal cao ≥ 44px (bước 1)`, small.length === 0, small.join(', '));
    await page.keyboard.press('Escape');
    check(`${vp} Esc đóng modal`, !(await dlg.isVisible()));
    await open.click();
    await dlg.getByRole('button', { name: 'Giữ tài khoản' }).click();
    check(`${vp} "Giữ tài khoản" đóng modal`, !(await dlg.isVisible()));

    await open.click();
    await dlg.getByRole('button', { name: /Tôi hiểu, tiếp tục/ }).click();
    const input = dlg.getByLabel(/Gõ chữ/);
    const submit = dlg.getByRole('button', { name: 'Xoá vĩnh viễn' });
    check(`${vp} bước 2: ô xác nhận được focus`, await input.evaluate(e => e === document.activeElement));
    check(`${vp} bước 2: nút đỏ tắt khi chưa gõ`, await submit.isDisabled());
    await input.fill('xoa tai khoan');
    check(`${vp} gõ sai → nút đỏ vẫn tắt`, await submit.isDisabled());
    await input.fill(email.toUpperCase());
    check(`${vp} gõ email (khác hoa thường) → nút bật`, await submit.isEnabled());
    await input.fill('xóa');
    check(`${vp} gõ "xóa" → nút bật`, await submit.isEnabled());
    await input.fill('XOÀ');
    check(`${vp} gõ "XOÀ" (máy chủ không nhận) → nút tắt`, await submit.isDisabled());
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    check(`${vp} Tab không thoát khỏi modal`, await dlg.evaluate(d => d.contains(document.activeElement)));
    await input.fill('xóa');

    // 400 từ máy chủ → hiện đúng câu của máy chủ, không đăng xuất
    await page.route('**/api/user/account/erase', r => r.fulfill({ status: 400, contentType: 'application/json',
      body: JSON.stringify({ success: false, message: 'Tài khoản quản trị không tự xoá vĩnh viễn được.' }) }), { times: 1 });
    await submit.click();
    await dlg.getByRole('alert').waitFor();
    check(`${vp} 400 → hiện message của máy chủ`, (await dlg.getByRole('alert').innerText()).includes('Tài khoản quản trị không tự xoá'));
    await shot('3_buoc2_loi_400');
    // Mất mạng → câu tiếng Việt
    await page.route('**/api/user/account/erase', r => r.abort('failed'), { times: 1 });
    await input.fill('XOÁ');
    await submit.click();
    await dlg.getByRole('alert').waitFor();
    const netMsg = await dlg.getByRole('alert').innerText();
    check(`${vp} mất mạng → câu tiếng Việt`, /lỗi mạng hoặc máy chủ/.test(netMsg), netMsg);
    check(`${vp} vẫn ở trang Hồ sơ sau lỗi`, page.url().includes('/dashboard/profile'));

    await input.fill('XOÁ');
    await shot('4_buoc2_go_xoa');
    check(`${vp} không tràn ngang (bước 2)`, await noHScroll(page));
    const respP = page.waitForResponse(r => r.url().endsWith('/api/user/account/erase') && r.request().method() === 'POST');
    await submit.click();
    const resp = await respP;
    const after = []; page.on('response', r => { if (r.status() >= 400) after.push(r.request().method() + ' ' + new URL(r.url()).pathname + ' ' + r.status()); });
    check(`${vp} POST /erase → 200`, resp.status() === 200, String(resp.status()));
    await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 15000 });
    await page.getByText('Đã xoá vĩnh viễn tài khoản', { exact: true }).first().waitFor({ timeout: 8000 });
    check(`${vp} về Landing + toast "Đã xoá vĩnh viễn tài khoản"`, true);
    await page.waitForTimeout(1500);
    check(`${vp} không bật modal đăng nhập đè toast`, !(await page.locator('input[type="password"]').isVisible()) && new URL(page.url()).pathname === '/', after.join(', '));
    await shot('5_landing_toast');
    const ls = await page.evaluate(() => Object.keys(localStorage));
    check(`${vp} localStorage không còn token/user/avatar/chat`, !ls.some(k => /accessToken|refreshToken|^user$|avatar_|coach_chat_|setupWizardAutoPrompted/.test(k)), ls.join(','));
    await page.goto(BASE + '/dashboard/profile'); await page.waitForTimeout(2500);
    check(`${vp} tải lại /dashboard/profile → không còn đăng nhập`, !page.url().includes('/dashboard'), page.url());
    const login = await fetch('http://localhost:8080/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) });
    check(`${vp} đăng nhập lại bằng email/mật khẩu cũ bị từ chối`, !login.ok, String(login.status));
    await page.context().close();
  }
  await browser.close();
  const txt = results.join('\n'); console.log(txt);
  if (!BEFORE) fs.writeFileSync(path.join(OUT, `ket-qua${WHICH === 'all' ? '' : '-' + WHICH}.txt`), txt + '\n');
})().catch(e => { console.error(e); console.log(results.join('\n')); process.exit(1); });
