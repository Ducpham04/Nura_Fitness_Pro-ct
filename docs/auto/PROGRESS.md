# Tiến độ


## 2026-12-01 11:20 (giờ VN) · agent ui · A01 Chạy được local → [!] một phần
- Thêm `scripts/auto/run-local.sh` (start/stop/status/seed/frontend/reset): Postgres bằng docker hoặc Postgres cài sẵn, backend profile `local` + Flyway, tạo `user@viway.test` / `admin@viway.test` (mật khẩu tự sinh trong `.env.auto`, gitignore), frontend vite. Cách dùng ở `docs/auto/README.md`.
- Kiểm tra: Postgres local lên được; 24 migration chạy sạch trên DB trống (4 role, 300 thực phẩm); frontend lên, `/login` chụp ở 1440×900 và 390×844 (`audit/A01/`).
- Kẹt: cloud không có docker daemon và proxy chặn `repo.maven.apache.org` (403) → không build được backend, chưa thử đăng nhập thật. Ghi Q01.
- Tự soát bằng subagent: không có P0; đã sửa P1 (script dùng DB riêng `viway_auto`, dừng nếu DB có bảng mà chưa có lịch sử Flyway) và phần lớn P2 (proxy vite, mã 400, jar rỗng, chọn đúng bản Postgres, giết đúng tiến trình, backend thoát sớm). Chưa làm: tạo JSON/SQL bằng `jq`/biến psql (mật khẩu tự sinh chỉ có chữ số nên an toàn).
- Kiểm tra frontend (không sửa FE): `vite build` OK; `typecheck` lỗi sẵn có 4 chỗ (AuthModal, MealViewEnhanced, AdminPanel ×2), `lint` lỗi sẵn có 312 → ghi UX-02.
- Phát hiện thêm UX-01 (P2): tab Đăng nhập/Đăng ký bị xuống dòng trên mobile.
- Không có PR auto/dev → main trước lượt này nên không có review Codex để xử lý.
