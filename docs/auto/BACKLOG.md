# Backlog tự động — Viway Fitness Pro

Ký hiệu: `[ ]` chưa làm · `[x]` xong · `[!]` kẹt (xem QUESTIONS.md). Ưu tiên: **P0** chặn luồng chính/mất dữ liệu · **P1** sai dữ liệu hoặc UX khó dùng · **P2** thẩm mỹ, nhất quán.

## Giai đoạn 0 · Chuẩn bị & audit (làm trước tiên, theo thứ tự)
- [!] **A01 Chạy được local** *(01/12, ui: đã có script + README; Postgres và frontend chạy được, backend chưa build được trong cloud vì bị chặn Maven Central — xem Q01. Lượt nào có mạng Maven thì chạy `scripts/auto/run-local.sh` để kiểm tra đăng nhập và đổi thành [x].)* — Viết `scripts/auto/run-local.sh`: Postgres bằng docker, backend chạy với profile dev, frontend chạy `vite`. Tạo sẵn 2 tài khoản test là `user@viway.test` và `admin@viway.test` (qua seed SQL dev hoặc API đăng ký; mật khẩu để trong `.env` local, không commit). *Xong khi:* chạy một lệnh là lên được cả hệ thống, và Playwright đăng nhập được bằng cả hai tài khoản. Ghi cách chạy vào `docs/auto/README.md`.
- [ ] **A02 Audit UI/UX** — Viết `frontend/e2e/auto-audit.spec.ts` đi qua mọi trang (Landing, Đăng ký/Đăng nhập, Onboarding, BodyAssessment, Home/Dashboard, Journey, Logbook, AI Coach, Profile, Admin) ở khổ desktop và mobile. Chụp ảnh vào `docs/auto/audit/A02/`. Ghi lại console error, request 4xx/5xx, chữ tràn hoặc bị cắt, layout vỡ trên mobile, nút không phản hồi, thiếu trạng thái loading/rỗng/lỗi, chữ chưa dịch, độ tương phản kém. Mỗi lỗi thành một dòng `UX-xx` trong phần "Sửa lỗi" bên dưới, có P0/P1/P2, trang bị lỗi và cách tái hiện.
- [ ] **A03 Audit dữ liệu & luồng thao tác** — Tìm dữ liệu giả (grep `mock`, `Math.random`, mảng hardcode, `VITE_USE_MOCK_API`), các màn chưa nối API, thao tác không lưu hoặc tải lại thì mất, công thức tính sai (BMI/BMR/TDEE/macro/calo/streak/điểm), đơn vị và định dạng sai, validate thiếu. Chạy thật từng luồng: onboarding → đánh giá cơ thể → nhận kế hoạch → log buổi tập → log bữa ăn → cập nhật cân nặng → tham gia challenge → nhận điểm. Mỗi lỗi thành một dòng `DATA-xx` trong phần "Sửa lỗi".
- [ ] **A04 Đối chiếu tiêu chuẩn (gap analysis)** — Chấm app theo từng mã trong `docs/auto/STANDARDS.md` (F, R, U, T, S, N, H, X): **Đạt / Một phần / Chưa có**, kèm bằng chứng (file, ảnh chụp). Ghi vào `docs/auto/audit/GAP.md`. Mỗi mục "Chưa có" hoặc "Một phần" quan trọng thành một dòng `STD-xx` trong phần "Sửa lỗi".
- [ ] **A05 Sắp xếp ưu tiên** — Sắp xếp lại phần "Sửa lỗi" theo thứ tự: `[Đức]` → P0 (chặn luồng/mất dữ liệu/vi phạm H an toàn) → các việc ở Giai đoạn 1 bên dưới → P1 → P2. Gộp lỗi trùng. Thêm tóm tắt vào PROGRESS.md.

## Giai đoạn 1 · Nâng chuẩn dữ liệu (theo STANDARDS.md)
- [ ] **D00 [Đức] Làm tiếp trên PR #7, không làm lại** — PR #7 ("Mâm cơm Việt 4 món, ảnh bài tập public domain, sửa lượng dầu và lọc dị ứng") đang mở và đụng tới D01/D02. Trước khi làm D01/D02, agent Dữ liệu phải đọc diff của PR #7 (`git fetch origin pull/7/head:pr7 --depth=50`), ghi tóm tắt vào PROGRESS rồi làm tiếp trên đó: dùng lại bảng và dữ liệu PR #7 đã thêm, không tạo trùng, không sửa nhánh của PR #7. Nếu PR #7 có migration thì migration mới phải đánh số sau nó, và ghi rõ trong QUESTIONS rằng cần merge PR #7 trước PR auto/dev.
- [ ] **D01 Kiểm tra DB thực phẩm (F1–F7)** — Viết script kiểm tra 300 thực phẩm trong seed: thiếu trường, sai quy tắc 4-4-9 (F4), giá trị phi lý, tên trùng. Xuất báo cáo `docs/auto/audit/D01-foods.md`. Sửa bằng **migration mới**: thêm cột `data_source`, `verified`, `name_unaccented`, khẩu phần đời thường (F5). Không bịa nguồn: giá trị nào không chắc thì để `verified=false`.
- [ ] **D02 Món Việt & công thức (R1–R6)** — Bảng `dishes`/`dish_ingredients` đang trống. Seed ≥ 60 món Việt phổ biến với nguyên liệu theo gram, các bước làm, thời gian, độ khó, dụng cụ, giá VND/khẩu phần, nhãn tiện lợi. Dinh dưỡng của món tính từ nguyên liệu (R2), có test kiểm tra phép tính. Đánh dấu `verified=false`.
- [ ] **D03 Bộ dữ liệu giả lập 90 ngày (S1–S4)** — Script có seed cố định, tạo 3 nhân vật mẫu, chỉ chạy ở profile dev/demo. Có test khẳng định tốc độ đổi cân nặng nằm trong giới hạn S3.
- [ ] **D04 Công thức & an toàn (N1–N5, H1–H3)** — Rà và sửa các chỗ tính BMR/TDEE/macro/calo tập. Thêm sàn calo an toàn, câu hỏi đối tượng đặc biệt ở onboarding, chặn mục tiêu BMI < 18,5. Viết unit test cho từng công thức.
- [ ] **D05 Biểu đồ xu hướng (T1, T3, T4, T5)** — Cân nặng có đường EMA, ngày thiếu dữ liệu hiện khoảng trống, ngày tính theo giờ VN. Kiểm tra bằng dữ liệu của D03.
- [ ] **D06 Log nhanh (U1–U4)** — Có danh sách gần đây/yêu thích, chép bữa hôm qua, log nhanh chỉ nhập kcal, undo 5 giây, khẩu phần đời thường khi chọn món.
- [ ] **D07 Ghi buổi tập kiểu Hevy (U5)** — Tự điền lại số của buổi trước, đồng hồ nghỉ giữa set, đánh dấu PR.
- [ ] **D08 TDEE thích nghi (T2)** — Ước tính TDEE thực từ ≥ 14 ngày dữ liệu, có test dùng dữ liệu D03. *Làm nếu còn thời gian.*

## Sửa lỗi
<!-- Agent điền từ A02/A03 và INBOX. Mỗi dòng: - [ ] **UX-01 (P1) [Trang]** mô tả — cách tái hiện — xong khi: ... -->
- [ ] **UX-01 (P2) [Đăng nhập/Đăng ký]** Ở khổ 390×844, hai nút tab "ĐĂNG NHẬP" / "ĐĂNG KÝ" trong modal bị xuống 2 dòng, trông chật — mở `/login` trên mobile (ảnh `audit/A01/login-mobile.png`) — xong khi: chữ tab nằm trên 1 dòng ở 360–390px, không tràn, vẫn đủ vùng chạm ≥ 44px.
- [ ] **UX-02 (P1) [Toàn frontend]** `npm run typecheck` đang lỗi sẵn 4 chỗ (`AuthModal.tsx` import thừa `AlertTriangle`, `MealViewEnhanced.tsx` biến thừa `needShoppingCount`, `AdminPanel.tsx:1526,1552` render giá trị `unknown`) và `npm run lint` báo 312 lỗi, nên bước 6 của quy trình không thể xanh — xong khi: typecheck sạch; lint không tăng lỗi mới (ghi số lỗi còn lại vào PROGRESS).

## Cuối đợt
- [ ] **Z01 Test hồi quy** — Thêm hoặc cập nhật Playwright e2e cho các luồng đã sửa, chạy được bằng `npm run test:e2e` khi có backend local.
- [ ] **Z02 Báo cáo cho Đức** — Viết `docs/auto/REPORT.md`: đã sửa gì (kèm ảnh trước/sau tiêu biểu), còn tồn đọng gì, các câu hỏi chờ quyết định. Ngắn gọn, đọc trong 5 phút.
