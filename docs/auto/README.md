# Chạy Viway local cho agent và cho Đức

Một lệnh dựng toàn bộ hệ thống (Postgres + backend + frontend + 2 tài khoản test):

```bash
scripts/auto/run-local.sh          # start
scripts/auto/run-local.sh status   # xem cái gì đang chạy
scripts/auto/run-local.sh stop     # tắt (giữ dữ liệu)
scripts/auto/run-local.sh reset    # tắt + xoá database riêng viway_auto (không đụng fit_challenge)
scripts/auto/run-local.sh seed     # tạo lại tài khoản test khi backend đang chạy
scripts/auto/run-local.sh frontend # chỉ bật frontend (khi không build được backend)
```

Script làm gì:
- **Database riêng `viway_auto`**: không dùng `fit_challenge` để không chạy Flyway/sửa dữ liệu trên DB dev sẵn có. Nếu `viway_auto` đã có bảng mà chưa có lịch sử Flyway thì script dừng, không ghi đè.
- **Postgres**: dùng docker (`docker-compose.local.yml`, service `db`) nếu docker daemon chạy được. Không bắt buộc cài `psql` trên máy: nếu thiếu, script chạy `psql` bên trong container `db`. Nếu không có docker thì dùng Postgres cài sẵn trên máy, dữ liệu nằm ở `.auto-local/pgdata` (đã bị gitignore).
- **Backend**: build jar (`./mvnw`, nếu lỗi thì dùng `mvn`), chạy profile `local`, **bật Flyway** để có schema và dữ liệu seed (V1…Vn: vai trò, 300 thực phẩm, challenge…). Health: http://localhost:8080/actuator/health. Không bật dịch vụ AI; app dùng fallback ở dev.
- **Tài khoản test**: đăng ký `user@viway.test` và `admin@viway.test` qua `POST /api/auth/register`, rồi nâng `admin@viway.test` lên role `ADMIN` bằng SQL trên DB local. Sau đó thử đăng nhập cả hai.
- **Frontend**: `vite` ở http://localhost:5173 với `VITE_API_URL=''`, nên trình duyệt gọi `/api` tương đối và vite proxy sang 8080 (không dính CORS).

Mật khẩu tài khoản test nằm trong `.env.auto` ở gốc repo. File này **tự sinh ngẫu nhiên lần đầu** và bị `.gitignore` chặn, không commit. Nếu sửa mật khẩu trong file sau khi đã tạo tài khoản thì chạy `reset` (xoá DB `viway_auto`, cần Postgres đang chạy) rồi `start` lại.

Log nằm ở `.auto-local/` (`backend.log`, `frontend.log`, `postgres.log`, `backend-build.log`).

## Dùng trong Playwright

```ts
// đọc .env.auto (hoặc export trước khi chạy test)
await page.goto('http://localhost:5173/login');
await page.getByPlaceholder('your@email.com').fill(process.env.AUTO_USER_EMAIL!);
await page.locator('input[type="password"]').fill(process.env.AUTO_USER_PASSWORD!);
await page.getByRole('button', { name: /Đăng nhập/ }).last().click();
```

Chạy test với biến môi trường: `set -a; source .env.auto; set +a; cd frontend && npx playwright test`.

## Giới hạn trong môi trường cloud của agent (01/12/2026)

Máy cloud của agent **không có docker daemon** và **bị chặn mạng tới Maven Central** (`repo.maven.apache.org` trả 403 từ proxy). Vì vậy ở đó:
- Postgres local chạy được (đã thử: cả 24 migration V1…V24 chạy sạch bằng psql trên Postgres 16 trống, có 4 role và 300 thực phẩm).
- Backend **không build được**, nên chưa thử được bước tạo tài khoản và đăng nhập thật.
- Frontend chạy được (`run-local.sh frontend`); trang đăng nhập hiển thị đúng ở 1440×900 và 390×844 (ảnh ở `audit/A01/`).

Trên máy của Đức (có mạng và docker) thì chạy `scripts/auto/run-local.sh` là đủ. Xem câu hỏi Q01 trong `QUESTIONS.md`.
