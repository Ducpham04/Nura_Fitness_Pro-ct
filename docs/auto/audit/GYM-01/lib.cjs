// Tiện ích chung cho script GYM-01
const fs = require('fs'); const path = require('path');
const BASE = 'http://localhost:5173';
async function registerAndOnboard(browser, vp, tag) {
  const email = `gym-${tag}-${Date.now()}@viway.test`, pw = 'GymTest12345!';
  const r = await fetch('http://localhost:8080/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Người Thử Gym', email, password: pw }) });
  if (!r.ok) throw new Error('register ' + r.status);
  const mobile = vp.width < 500;
  const ctx = await browser.newContext({ viewport: vp, locale: 'vi-VN', hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage(); page.setDefaultTimeout(20000);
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
  return { ctx, page, email, pw };
}
async function buttons(page) {
  return page.$$eval('button, a, input', (els) => els
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
    .map((e) => {
      const r = e.getBoundingClientRect();
      const label = (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.type || '').replace(/\s+/g, ' ').slice(0, 50);
      const extra = e.tagName === 'INPUT' ? ' type=' + e.type + ' inputmode=' + (e.inputMode || '') : '';
      return e.tagName + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' [' + label + ']' + extra;
    }));
}
module.exports = { BASE, registerAndOnboard, buttons };
