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

## Ba agent, ba làn (đọc kỹ để không giẫm chân nhau)
Lịch chạy cho bạn biết bạn là agent nào. Mỗi agent **chỉ lấy việc trong làn của mình**:
- **UI/UX** (`ui`): A01 nếu chưa xong, A02, mọi `UX-*`, D06, D07, và việc `[Đức]` thuộc về giao diện.
- **Dữ liệu** (`data`): A01 nếu chưa xong, A03, A04, A05, D01–D05, D08, mọi `DATA-*` và `STD-*`, và việc `[Đức]` thuộc về dữ liệu/công thức.
- **QA** (`qa`): **không sửa code sản phẩm.** Dựng app local, chạy các luồng chính như người dùng thật bằng Playwright (desktop + mobile), rồi ghi lỗi mới vào cuối `INBOX.md` với tiền tố `[QA]` (trang, cách tái hiện, mã tiêu chuẩn). Kiểm tra lại các việc đã đánh `[x]`: nếu thấy vẫn lỗi thì mở lại thành `[ ]` và ghi lý do. Được viết test e2e trong `frontend/e2e/` (Z01). Lượt cuối (tối 05/12) viết `docs/auto/REPORT.md` (Z02).
**Codex cũng nhận việc code (02/12):** việc nào trong BACKLOG ghi "GIAO CHO CODEX" thì agent Claude bỏ qua, không làm. Codex làm trên nhánh `codex/*` và mở PR vào `auto/dev`. Agent Claude được review và merge PR đó vào `auto/dev` nếu đã qua build và test.
Nếu A01 chưa xong thì agent nào chạy trước cũng làm A01. Nếu làn của mình hết việc thì lấy việc P2 của làn kia.
Các agent chạy so le nhau 2 tiếng trên cùng nhánh `auto/dev`. **Trước khi push luôn chạy `git pull --rebase origin auto/dev`**. Nếu xung đột ở file `docs/auto/*` thì giữ cả hai phần nội dung.

## Mỗi lượt chạy
0. **Báo lên dashboard ngay khi bắt đầu** (xem mục "Dashboard" bên dưới).
1. `git fetch origin auto/dev --depth=50 && git checkout auto/dev`. Nếu nhánh chưa có thì tạo từ `main`.
2. Đọc `docs/auto/PROGRESS.md` (5 mục cuối), `INBOX.md` và `BACKLOG.md`.
2b. **Xử lý review của Codex trước tiên.** Mở PR `auto/dev → main` và đọc các comment review chưa xử lý (`gh pr view --comments` hoặc GitHub API).
   - Comment hợp lý: sửa ngay trong lượt này, commit dạng `review: ...`, rồi trả lời comment là "Đã sửa ở <commit>".
   - Comment không đồng ý: trả lời kèm lý do và ghi vào QUESTIONS để Đức phân xử.
   - Nếu không có gì cần sửa, hoặc không đọc được comment, thì làm tiếp bước 3.
3. Nếu INBOX có mục chưa xử lý thì chuyển mục đó vào đầu phần "Sửa lỗi" của BACKLOG (ghi `[Đức]`), và đánh dấu đã chuyển trong INBOX.
4. Lấy **1 việc `[ ]` đầu tiên** để làm. Các lỗi P2 nhỏ cùng một trang có thể gộp tối đa 3 lỗi một lượt.
5. Sửa lỗi. Mọi thay đổi UI phải kiểm tra bằng Playwright ở **2 khổ màn hình**: desktop 1440×900 và mobile 390×844. Chụp ảnh trước/sau vào `docs/auto/audit/<mã-việc>/`.
5b. **Tự soát bằng subagent:** trước khi commit, gọi một subagent (Agent tool, loại `general-purpose`) **chưa thấy quá trình làm**. Đưa cho nó `git diff` cùng mã việc, và yêu cầu nó soát theo STANDARDS và mục "Không bao giờ", trả về danh sách lỗi P0/P1/P2. Sửa hết P0/P1 rồi mới commit.
6. Chạy kiểm tra trước khi commit:
   - `cd frontend && npm run typecheck && npm run lint && npx vite build`
   - Nếu có sửa backend: `cd backend && ./mvnw -q test`
   - Nếu có sửa luồng thao tác: chạy thử luồng đó thật (backend + Postgres local) bằng Playwright.
7. Đánh dấu `[x]` trong BACKLOG, ghi 2–5 dòng vào PROGRESS: thời gian, mã việc, đã sửa gì, kiểm tra bằng cách nào, còn lưu ý gì.
8. Commit dạng `UX-07: sửa form cân nặng không lưu`, rồi push lên `auto/dev` bằng `git -c push.negotiate=true push origin auto/dev`. Nếu chưa có PR `auto/dev → main` thì mở PR tên "Viway: sửa lỗi UI/UX tự động".

9. **Báo kết quả lên dashboard** (xem mục "Dashboard").

## Dashboard (Đức theo dõi ở đây)
Dashboard là artifact có slug `f9f78e3e-0585-4aa6-9567-5cb1423e9a41`. Ghi bằng tool `mcp__claude-artifacts__db_write`; nếu chưa có tool đó thì tải qua ToolSearch (`select:mcp__claude-artifacts__db_write,mcp__claude-artifacts__db_get`). Nếu hoàn toàn không có tool này thì bỏ qua mục này, ghi một dòng "không ghi được dashboard" vào PROGRESS, và vẫn làm việc bình thường.
- **Khi bắt đầu:** `set` document `runs/<agent>-<YYYYMMDD-HHmm theo UTC>` với `{agent:"ui"|"data"|"qa", task:"<mã việc>", title:"<tên ngắn>", status:"working", startedAt:"<ISO UTC>"}`. Giữ lại `version` mà lệnh ghi trả về.
- **Khi kết thúc:** đo token trước. Gọi Skill `explain-usage`; nó trả về JSON mức dùng của phiên, gồm `tokens:{input,cacheWrite,cacheRead,output}`. Chỉ lấy số đo, không cần vẽ biểu đồ hay giải thích. Tính `effective = input + 2×cacheWrite + 0,1×cacheRead + 5×output`.
  Rồi `update` document đó (dùng `ifVersion`) với `{status:"done"|"blocked"|"failed", finishedAt, summary:"<1–2 câu tiếng Việt>", commit:"<sha ngắn>", tokens:{input,cacheWrite,cacheRead,output,effective}}`. Nếu không có skill `explain-usage` thì bỏ trường `tokens`.
- **Backlog:** `db_get` `board/backlog` để lấy version, rồi `set` (dùng `ifVersion`) toàn bộ `{updatedAt, items:[{code,title,lane:"ui"|"data"|"qa"|"all",status:"todo"|"doing"|"done"|"blocked",priority}]}` cho khớp với BACKLOG.md. Không bỏ sót việc nào.
- **Câu hỏi:** nếu có ghi thêm vào QUESTIONS.md thì cũng `db_get`, rồi `set` `board/questions` = `{items:[{code,text,agent,at,resolved:false}]}`.
- Ghi từng lệnh một. Nếu bị từ chối vì sai version thì đọc lại rồi ghi lại.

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

## Code Review Rules (dành cho Codex khi review PR)
Vai trò của Codex là **người review độc lập**, không viết lại code của Claude. Khi review PR `auto/dev → main`:
- Đối chiếu thay đổi với `docs/auto/STANDARDS.md` và mục "Không bao giờ" ở trên. Ghi rõ mã tiêu chuẩn bị vi phạm.
- Ưu tiên tìm: (1) lỗi làm mất hoặc sai dữ liệu người dùng; (2) công thức dinh dưỡng/calo sai; (3) vi phạm an toàn nhóm H; (4) migration nguy hiểm hoặc sửa migration cũ; (5) lộ secret; (6) UI vỡ trên mobile, thiếu trạng thái loading/rỗng/lỗi.
- Bỏ qua các góp ý thuần phong cách code mà lint đã bắt.
- Mỗi comment ghi mức độ **P0/P1/P2** và cách sửa gợi ý cụ thể. Viết bằng tiếng Việt.
- Số liệu dinh dưỡng có `verified=false` là được phép. Chỉ báo lỗi khi con số phi lý (VD: sai quy tắc 4-4-9 quá 10%).
