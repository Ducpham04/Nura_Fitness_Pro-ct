# A02 · Audit UI/UX (02/12/2026, agent ui)

Chạy `frontend/e2e/auto-audit.spec.ts` với hệ thống local thật (`scripts/auto/run-local.sh`): 22 màn × 2 khổ (1440×900, 390×844), 8/8 test đạt trong 7,8 phút. Luồng có thật: đăng nhập `user@viway.test`, hoàn tất onboarding bằng giao diện (Nam, 25 tuổi, 65 kg, 170 cm, Giảm mỡ, Vận động đều) → đánh giá cơ thể → chào mừng → 8 trang dashboard; `admin@viway.test` → `/admin`.

Ảnh: `<desktop|mobile>_<trang>.png` (chụp toàn trang, nên thanh điều hướng dưới và nút "Góp ý" cố định hiện ở giữa ảnh dài). Số liệu máy đo: `report.json`.

## Kết quả
| Kiểm tra | Kết quả |
|---|---|
| Tràn ngang | Không trang nào |
| Spinner còn quay sau 8 giây | Không trang nào |
| Bị đẩy về onboarding sau khi có hồ sơ | Không |
| Request /api lỗi | Chỉ `GET /api/goals` 400 (Onboarding, Sửa hồ sơ) → DATA-22 |
| Console error | Chỉ lỗi 400 ở trên, và tài nguyên ngoài bị chặn mạng trong cloud (Google Fonts, GTM, Unsplash) |
| Nút không có tên (a11y) | 7 loại nút icon → UX-10 |
| Vùng chạm < 44 px (mobile, chiều nào cũng tính) | 9–14 nút mỗi trang dashboard, 8–13 ở Landing/Đăng nhập → UX-11 |
| Ảnh hỏng | Ảnh Unsplash ở Landing/Thử thách (bị chặn trong cloud) → UX-12 |

Xem bằng mắt các ảnh mobile ra thêm UX-07 (mục tiêu tiếng Anh "Weight Loss"), UX-08 (màn Tập luyện khi chưa có kế hoạch hiện "Ngày phục hồi", "Tuần 1/1"), UX-09 (nút "Góp ý" che nội dung), UX-13 (nút trùng, "CALORIES ĐỐT").

## Chạy lại
```bash
scripts/auto/run-local.sh
cd frontend && set -a && source ../.env.auto && set +a
AUTO_AUDIT=1 npx playwright test e2e/auto-audit.spec.ts --workers=1 -c pw.auto-local.config.ts   # trong cloud của agent
AUTO_AUDIT=1 npx playwright test e2e/auto-audit.spec.ts --workers=1                               # máy có trình duyệt đúng phiên bản
```
`pw.auto-local.config.ts` chỉ để dùng Chromium cài sẵn trong máy cloud (bản Playwright của dự án đòi bản Chromium khác); nếu đường dẫn không tồn tại thì Playwright tự dùng trình duyệt mặc định.

Subagent soát lại ảnh và code ra thêm **DATA-23** (chọn "Giảm mỡ" mà Trang chủ tính như duy trì vì "Weight Loss" không khớp regex `resolveDir`) và **DATA-24** (đếm ngược thử thách là số giả "hôm nay + 7 ngày").

Trang chủ có 2 ảnh: `*_dashboard-home-modal-chao-mung.png` (lần đầu vào, modal SetupWizard mở) và `*_dashboard-home.png` (tải lại, không còn modal).

## Chưa kiểm tra trong lượt này
- Độ tương phản màu (cần `@axe-core/playwright`), chữ bị cắt bằng đo máy (mới xem bằng mắt), trạng thái lỗi khi API hỏng (đã thử riêng ở QA-01/02/04, DATA-05, STD-03).
- Trang Journey: route đang bị tắt (comment ở `App.tsx:100`) nên không audit.
- Spec chỉ chạy khi đặt `AUTO_AUDIT=1`, có `.env.auto` và `PLAYWRIGHT_BASE_URL` là localhost; nếu không thì tự bỏ qua (không ghi đè ảnh, không ghi hồ sơ lên máy chủ thật).
