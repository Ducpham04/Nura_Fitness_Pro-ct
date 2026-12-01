# Backlog tự động — Viway Fitness Pro

Ký hiệu: `[ ]` chưa làm · `[x]` xong · `[!]` kẹt (xem QUESTIONS.md). Ưu tiên: **P0** chặn luồng chính/mất dữ liệu · **P1** sai dữ liệu hoặc UX khó dùng · **P2** thẩm mỹ, nhất quán.

## Giai đoạn 0 · Chuẩn bị & audit (làm trước tiên, theo thứ tự)
- [ ] **A01 Chạy được local** — Viết `scripts/auto/run-local.sh`: Postgres bằng docker, backend chạy với profile dev, frontend chạy `vite`. Tạo sẵn 2 tài khoản test là `user@viway.test` và `admin@viway.test` (qua seed SQL dev hoặc API đăng ký; mật khẩu để trong `.env` local, không commit). *Xong khi:* chạy một lệnh là lên được cả hệ thống, và Playwright đăng nhập được bằng cả hai tài khoản. Ghi cách chạy vào `docs/auto/README.md`.
- [ ] **A02 Audit UI/UX** — Viết `frontend/e2e/auto-audit.spec.ts` đi qua mọi trang (Landing, Đăng ký/Đăng nhập, Onboarding, BodyAssessment, Home/Dashboard, Journey, Logbook, AI Coach, Profile, Admin) ở khổ desktop và mobile. Chụp ảnh vào `docs/auto/audit/A02/`. Ghi lại console error, request 4xx/5xx, chữ tràn hoặc bị cắt, layout vỡ trên mobile, nút không phản hồi, thiếu trạng thái loading/rỗng/lỗi, chữ chưa dịch, độ tương phản kém. Mỗi lỗi thành một dòng `UX-xx` trong phần "Sửa lỗi" bên dưới, có P0/P1/P2, trang bị lỗi và cách tái hiện.
- [ ] **A03 Audit dữ liệu & luồng thao tác** — Tìm dữ liệu giả (grep `mock`, `Math.random`, mảng hardcode, `VITE_USE_MOCK_API`), các màn chưa nối API, thao tác không lưu hoặc tải lại thì mất, công thức tính sai (BMI/BMR/TDEE/macro/calo/streak/điểm), đơn vị và định dạng sai, validate thiếu. Chạy thật từng luồng: onboarding → đánh giá cơ thể → nhận kế hoạch → log buổi tập → log bữa ăn → cập nhật cân nặng → tham gia challenge → nhận điểm. Mỗi lỗi thành một dòng `DATA-xx` trong phần "Sửa lỗi".
- [ ] **A04 Sắp xếp ưu tiên** — Sắp xếp lại phần "Sửa lỗi": việc `[Đức]` lên đầu, sau đó P0 → P1 → P2. Gộp lỗi trùng. Thêm tóm tắt vào PROGRESS.md.

## Sửa lỗi
<!-- Agent điền từ A02/A03 và INBOX. Mỗi dòng: - [ ] **UX-01 (P1) [Trang]** mô tả — cách tái hiện — xong khi: ... -->

## Cuối đợt
- [ ] **Z01 Test hồi quy** — Thêm hoặc cập nhật Playwright e2e cho các luồng đã sửa, chạy được bằng `npm run test:e2e` khi có backend local.
- [ ] **Z02 Báo cáo cho Đức** — Viết `docs/auto/REPORT.md`: đã sửa gì (kèm ảnh trước/sau tiêu biểu), còn tồn đọng gì, các câu hỏi chờ quyết định. Ngắn gọn, đọc trong 5 phút.
