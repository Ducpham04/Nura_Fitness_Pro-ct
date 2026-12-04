// Chỉ dùng trong máy cloud của agent tự động: Playwright của dự án (1.61) đòi bản
// Chromium khác với bản cài sẵn ở /opt/pw-browsers. Nếu đường dẫn không có thì
// dùng trình duyệt mặc định của Playwright. Xem docs/auto/audit/A02/README.md.
import fs from 'fs';
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const CLOUD_CHROMIUM =
  '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';

export default defineConfig({
  ...base,
  reporter: 'line',
  projects: [
    {
      name: 'chromium',
      use: fs.existsSync(CLOUD_CHROMIUM) ? { launchOptions: { executablePath: CLOUD_CHROMIUM } } : {},
    },
  ],
});
