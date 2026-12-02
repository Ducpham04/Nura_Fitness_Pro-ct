/**
 * A02 · Audit UI/UX tự động (agent ui).
 *
 * Đi qua mọi trang ở desktop 1440×900 và mobile 390×844, chụp ảnh toàn trang vào
 * docs/auto/audit/A02/ và ghi báo cáo report.json cùng thư mục:
 *   - console error / pageerror
 *   - request /api trả 4xx/5xx
 *   - tràn ngang (scrollWidth > viewport)
 *   - spinner còn quay sau 8 giây
 *   - nút/link không có tên đọc được (a11y)
 *   - vùng chạm < 44px trên mobile (chỉ đếm, ghi 5 ví dụ)
 *   - ảnh hỏng
 *
 * Cần hệ thống local đang chạy (scripts/auto/run-local.sh) và biến môi trường
 * từ .env.auto:
 *   set -a; source ../.env.auto; set +a
 *   AUTO_AUDIT=1 npx playwright test e2e/auto-audit.spec.ts --workers=1 --reporter=line
 * (máy cloud của agent: thêm `-c pw.auto-local.config.ts`). Không có AUTO_AUDIT=1
 * thì spec tự bỏ qua, nên `npm run test:e2e` không ghi đè ảnh trong docs.
 *
 * Lưu ý: test hoàn tất onboarding bằng giao diện cho user@viway.test (lưu hồ sơ
 * thật xuống DB local; endpoint là upsert nên chạy lại vẫn an toàn).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173';
const OUT = path.resolve(process.cwd(), '..', 'docs', 'auto', 'audit', 'A02');
const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
} as const;
type VpName = keyof typeof VIEWPORTS;

const PUBLIC_ROUTES = [
  ['landing', '/'],
  ['login', '/login'],
  ['register', '/register'],
  ['forgot-password', '/forgot-password'],
  ['reset-password', '/reset-password'],
  ['privacy', '/privacy'],
  ['terms', '/terms'],
  ['payment-result', '/payment/result'],
] as const;

const DASHBOARD_ROUTES = [
  ['home', '/dashboard'],
  ['workout', '/dashboard/workout'],
  ['diet', '/dashboard/diet'],
  ['challenges', '/dashboard/challenges'],
  ['coach', '/dashboard/coach'],
  ['logbook', '/dashboard/logbook'],
  ['profile', '/dashboard/profile'],
  ['profile-edit', '/dashboard/profile/edit'],
] as const;

type PageReport = {
  page: string;
  viewport: VpName;
  url: string;
  consoleErrors: string[];
  apiErrors: string[];
  horizontalOverflowPx: number;
  spinnerAfter8s: boolean;
  unnamedControls: string[];
  smallTapTargets: { count: number; examples: string[] };
  brokenImages: string[];
};

const report: PageReport[] = [];

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Thiếu biến môi trường ${name} (source .env.auto trước khi chạy)`);
  return v;
}

/** Gắn bộ thu lỗi vào page; trả về hàm audit + chụp ảnh. */
function attach(page: Page, viewport: VpName) {
  let consoleErrors: string[] = [];
  let apiErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith('/api/') && r.status() >= 400) {
      apiErrors.push(`${r.status()} ${r.request().method()} ${u.pathname}`);
    }
  });

  return async function audit(name: string) {
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(8000); // đủ lâu để thấy spinner quay mãi
    const m = await page.evaluate((isMobile) => {
      const visible = (el: Element) => {
        const r = (el as HTMLElement).getBoundingClientRect();
        const s = getComputedStyle(el as HTMLElement);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      const label = (el: Element) =>
        (el.tagName.toLowerCase() + ' ' + ((el as HTMLElement).innerText || el.getAttribute('aria-label') || el.getAttribute('href') || '')
          .trim().replace(/\s+/g, ' ')).slice(0, 60);
      const controls = Array.from(document.querySelectorAll('button, a[href], [role="button"]')).filter(visible);
      const unnamed = controls
        .filter((el) => {
          const txt = ((el as HTMLElement).innerText || '').trim();
          const aria = el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('aria-labelledby');
          const img = el.querySelector('img[alt]:not([alt=""])');
          return !txt && !aria && !img;
        })
        .map((el) => el.outerHTML.replace(/\s+/g, ' ').slice(0, 120));
      const small = isMobile
        ? controls.filter((el) => {
            // Link nằm trong đoạn văn không tính (WCAG cho phép mục tiêu nội dòng).
            if (el.tagName === 'A' && el.closest('p, li')) return false;
            const r = el.getBoundingClientRect();
            return r.width < 44 || r.height < 44;
          })
        : [];
      const spinner = Array.from(document.querySelectorAll('.animate-spin, [role="progressbar"]')).some(visible);
      const broken = Array.from(document.images)
        .filter((i) => i.complete && i.naturalWidth === 0 && visible(i))
        .map((i) => i.src.slice(0, 120));
      return {
        overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        unnamed: unnamed.slice(0, 10),
        small: { count: small.length, examples: small.slice(0, 5).map(label) },
        spinner,
        broken,
      };
    }, viewport === 'mobile');

    report.push({
      page: name,
      viewport,
      url: page.url().replace(BASE, ''),
      consoleErrors: [...new Set(consoleErrors)],
      apiErrors: [...new Set(apiErrors)],
      horizontalOverflowPx: m.overflow,
      spinnerAfter8s: m.spinner,
      unnamedControls: m.unnamed,
      smallTapTargets: m.small,
      brokenImages: m.broken,
    });
    await page.screenshot({ path: path.join(OUT, `${viewport}_${name}.png`), fullPage: true });
    consoleErrors = [];
    apiErrors = [];
  };
}

async function newPage(browser: Browser, viewport: VpName) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS[viewport], locale: 'vi-VN' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  return { ctx, page, audit: attach(page, viewport) };
}

async function login(page: Page, email: string, password: string) {
  await page.goto(BASE + '/login');
  await page.getByPlaceholder('your@email.com').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
  await page.waitForURL((u) => u.pathname !== '/login' && u.pathname !== '/', { timeout: 20000 });
}

test.describe.configure({ mode: 'serial' });
// Chốt an toàn: chỉ chạy khi bật AUTO_AUDIT=1, có tài khoản test và trỏ vào máy local
// (spec hoàn tất onboarding = ghi hồ sơ, không được chạy trên staging/prod).
test.skip(
  process.env.AUTO_AUDIT !== '1' || !process.env.AUTO_USER_EMAIL || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(BASE),
  'Chỉ chạy audit với AUTO_AUDIT=1, .env.auto và hệ thống local (scripts/auto/run-local.sh)',
);
test.setTimeout(10 * 60 * 1000);

test.beforeAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
});

test.afterAll(() => {
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
});

for (const vp of Object.keys(VIEWPORTS) as VpName[]) {
  test(`${vp}: trang công khai`, async ({ browser }) => {
    const { ctx, page, audit } = await newPage(browser, vp);
    for (const [name, route] of PUBLIC_ROUTES) {
      await page.goto(BASE + route);
      await audit(name);
    }
    await ctx.close();
  });

  test(`${vp}: onboarding → đánh giá → chào mừng (user)`, async ({ browser }) => {
    const { ctx, page, audit } = await newPage(browser, vp);
    await login(page, env('AUTO_USER_EMAIL'), env('AUTO_USER_PASSWORD'));
    await page.goto(BASE + '/onboarding');
    await audit('onboarding-1-co-the');
    await page.getByRole('button', { name: /Nam/ }).first().click();
    await page.getByRole('button', { name: /Tiếp tục/ }).click();
    await audit('onboarding-2-muc-tieu');
    await page.getByRole('button', { name: /Giảm mỡ/ }).first().click();
    await page.getByRole('button', { name: /Tiếp tục/ }).click();
    await audit('onboarding-3-van-dong');
    await page.getByRole('button', { name: /Vận động đều/ }).click();
    await page.getByRole('button', { name: /Tạo kế hoạch cho tôi/ }).click();
    await page.waitForURL(/\/assessment/, { timeout: 20000 });
    await audit('assessment');
    await page.getByRole('button', { name: /Bắt đầu sử dụng/ }).click();
    await page.waitForURL(/\/welcome/, { timeout: 20000 });
    await audit('welcome');
    await ctx.close();
  });

  test(`${vp}: các trang trong dashboard (user)`, async ({ browser }) => {
    const { ctx, page, audit } = await newPage(browser, vp);
    await login(page, env('AUTO_USER_EMAIL'), env('AUTO_USER_PASSWORD'));
    for (const [name, route] of DASHBOARD_ROUTES) {
      await page.goto(BASE + route);
      if (name === 'home') {
        // Lần đầu vào Trang chủ có modal SetupWizard (mở 1 lần cho mỗi tài khoản):
        // chụp riêng, rồi tải lại để audit trang không bị modal che.
        await audit('dashboard-home-modal-chao-mung');
        await page.reload();
      }
      await audit('dashboard-' + name);
      expect(new URL(page.url()).pathname, `${route} không được đẩy về onboarding`).not.toBe('/onboarding');
    }
    await ctx.close();
  });

  test(`${vp}: trang quản trị (admin)`, async ({ browser }) => {
    const { ctx, page, audit } = await newPage(browser, vp);
    await login(page, env('AUTO_ADMIN_EMAIL'), env('AUTO_ADMIN_PASSWORD'));
    await page.goto(BASE + '/admin');
    await audit('admin');
    await ctx.close();
  });
}
