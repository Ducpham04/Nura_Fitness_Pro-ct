# Quy tắc cho agent tự động (Claude & Codex)

Repo này là **Viway Fitness Pro** (tên chính thức; không gọi là "Nura"). Chủ dự án là Đức, đang đi ôn thi, nên agent tự sửa lỗi **UI/UX** và **dữ liệu/luồng thao tác chưa thực tế**. Đức chỉ duyệt PR vào buổi tối.

Tài liệu nên đọc khi cần: `frontend/PRODUCT.md` (định hướng thiết kế), `docs/local-development.md`, `docs/hieu-he-thong-deep-dive.md`.
**Thước đo chất lượng là `docs/auto/STANDARDS.md`.** Mọi audit và sửa lỗi đều đối chiếu với file này, và khi ghi lỗi phải kèm mã tiêu chuẩn bị vi phạm (VD: `vi phạm F4, T1`). Số liệu dinh dưỡng mà agent tự ước tính phải gắn `verified=false`. Không bịa nguồn trích dẫn.

Hồ sơ làm việc tự động nằm ở `docs/auto/`:
- `BACKLOG.md`: việc cần làm, theo thứ tự ưu tiên
- `INBOX.md`: lỗi Đức tự ghi lại. **Luôn ưu tiên xử lý mục ở đây trước.**
- `PROGRESS.md`: nhật ký từng lượt chạy
- `QUESTIONS.md`: chỗ cần Đức quyết định
- `audit/`: ảnh chụp và báo cáo audit

## Mỗi lượt chạy
1. `git fetch origin auto/dev --depth=50 && git checkout auto/dev`. Nếu nhánh chưa có thì tạo từ `main`.
2. Đọc `docs/auto/PROGRESS.md` (5 mục cuối), `INBOX.md` và `BACKLOG.md`.
2b. **Xử lý review của Codex trước tiên.** Mở PR `auto/dev → main` và đọc các comment review chưa xử lý (`gh pr view --comments` hoặc GitHub API).
   - Comment hợp lý: sửa ngay trong lượt này, commit dạng `review: ...`, rồi trả lời comment là "Đã sửa ở <commit>".
   - Comment không đồng ý: trả lời kèm lý do và ghi vào QUESTIONS để Đức phân xử.
   - Nếu không có gì cần sửa, hoặc không đọc được comment, thì làm tiếp bước 3.
3. Nếu INBOX có mục chưa xử lý thì chuyển mục đó vào đầu phần "Sửa lỗi" của BACKLOG (ghi `[Đức]`), và đánh dấu đã chuyển trong INBOX.
4. Lấy **1 việc `[ ]` đầu tiên** để làm. Các lỗi P2 nhỏ cùng một trang có thể gộp tối đa 3 lỗi một lượt.
5. Sửa lỗi. Mọi thay đổi UI phải kiểm tra bằng Playwright ở **2 khổ màn hình**: desktop 1440×900 và mobile 390×844. Chụp ảnh trước/sau vào `docs/auto/audit/<mã-việc>/`.
6. Chạy kiểm tra trước khi commit:
   - `cd frontend && npm run typecheck && npm run lint && npx vite build`
   - Nếu có sửa backend: `cd backend && ./mvnw -q test`
   - Nếu có sửa luồng thao tác: chạy thử luồng đó thật (backend + Postgres local) bằng Playwright.
7. Đánh dấu `[x]` trong BACKLOG, ghi 2–5 dòng vào PROGRESS: thời gian, mã việc, đã sửa gì, kiểm tra bằng cách nào, còn lưu ý gì.
8. Commit dạng `UX-07: sửa form cân nặng không lưu`, rồi push lên `auto/dev` bằng `git -c push.negotiate=true push origin auto/dev`. Nếu chưa có PR `auto/dev → main` thì mở PR tên "Viway: sửa lỗi UI/UX tự động".

## Không bao giờ
- Push, merge hoặc force-push vào `main`.
- Đụng vào repo khác, đặc biệt **không đụng vào `nghiahanhso`**.
- Sửa migration Flyway đã có. Cần đổi DB thì tạo migration mới `V<n>__...sql`, và không xoá dữ liệu.
- Sửa cấu hình deploy (`deploy/`, `infra/`, `docker-compose.prod.yml`, `render.yaml`, `.github/`) hoặc tự deploy.
- Đưa secret hay API key vào code. Gọi dịch vụ trả phí. Đăng ký tài khoản bên ngoài.
- Đổi nhận diện thương hiệu: nền tối, màu nhấn `#D4FF00`, font hiện có. Chỉ sửa cho nhất quán, không thiết kế lại.
- Xoá tính năng. Nếu thấy tính năng nên bỏ thì ghi vào QUESTIONS.

## "Dữ liệu thực tế" nghĩa là
- Không hiển thị số giả hay hardcode khi đã có API. Không dùng `Math.random()` cho số liệu người dùng. Không trộn mock data vào bản thật.
- Thao tác của người dùng phải lưu xuống DB và tải lại trang vẫn còn: log bữa ăn, log buổi tập, cân nặng/số đo, tham gia challenge, điểm thưởng.
- Công thức phải đúng chuẩn: BMI, BMR (Mifflin-St Jeor), TDEE, macro, calo đốt theo MET. Đơn vị (kg, cm, kcal) và định dạng số/ngày phải theo kiểu Việt Nam.
- Mọi màn hình phải có đủ trạng thái loading, rỗng và lỗi. Không để màn trắng hay spinner quay mãi.
- Validate đầu vào hợp lý (VD: cân nặng 25–300 kg, chiều cao 100–250 cm) ở cả FE và BE.

## Khi bị kẹt
Thử tối đa 2 cách. Nếu vẫn kẹt: đánh `[!]`, ghi vào QUESTIONS.md (việc gì, kẹt ở đâu, Đức cần quyết định gì), commit, rồi chuyển sang việc khác.
Không gọi được dịch vụ AI vì không có key là chuyện **bình thường**: dùng chế độ fallback/mock **chỉ ở môi trường dev**, và không coi đó là lỗi.

## Tiết kiệm token
Chỉ đọc file liên quan đến việc đang làm. Dùng `grep`/`rg` để tìm, không đọc cả thư mục. Không đọc các file báo cáo `.docx`.

## Review guidelines (dành cho Codex khi review PR)
Vai trò của Codex là **người review độc lập**, không viết lại code của Claude. Khi review PR `auto/dev → main`:
- Đối chiếu thay đổi với `docs/auto/STANDARDS.md` và mục "Không bao giờ" ở trên. Ghi rõ mã tiêu chuẩn bị vi phạm.
- Ưu tiên tìm: (1) lỗi làm mất hoặc sai dữ liệu người dùng; (2) công thức dinh dưỡng/calo sai; (3) vi phạm an toàn nhóm H; (4) migration nguy hiểm hoặc sửa migration cũ; (5) lộ secret; (6) UI vỡ trên mobile, thiếu trạng thái loading/rỗng/lỗi.
- Bỏ qua các góp ý thuần phong cách code mà lint đã bắt.
- Mỗi comment ghi mức độ **P0/P1/P2** và cách sửa gợi ý cụ thể. Viết bằng tiếng Việt.
- Số liệu dinh dưỡng có `verified=false` là được phép. Chỉ báo lỗi khi con số phi lý (VD: sai quy tắc 4-4-9 quá 10%).
