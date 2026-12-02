# Tiến độ


## 2026-12-01 11:20 (giờ VN) · agent ui · A01 Chạy được local → [!] một phần
- Thêm `scripts/auto/run-local.sh` (start/stop/status/seed/frontend/reset): Postgres bằng docker hoặc Postgres cài sẵn, backend profile `local` + Flyway, tạo `user@viway.test` / `admin@viway.test` (mật khẩu tự sinh trong `.env.auto`, gitignore), frontend vite. Cách dùng ở `docs/auto/README.md`.
- Kiểm tra: Postgres local lên được; 24 migration chạy sạch trên DB trống (4 role, 300 thực phẩm); frontend lên, `/login` chụp ở 1440×900 và 390×844 (`audit/A01/`).
- Kẹt: cloud không có docker daemon và proxy chặn `repo.maven.apache.org` (403) → không build được backend, chưa thử đăng nhập thật. Ghi Q01.
- Tự soát bằng subagent: không có P0; đã sửa P1 (script dùng DB riêng `viway_auto`, dừng nếu DB có bảng mà chưa có lịch sử Flyway) và phần lớn P2 (proxy vite, mã 400, jar rỗng, chọn đúng bản Postgres, giết đúng tiến trình, backend thoát sớm). Chưa làm: tạo JSON/SQL bằng `jq`/biến psql (mật khẩu tự sinh chỉ có chữ số nên an toàn).
- Kiểm tra frontend (không sửa FE): `vite build` OK; `typecheck` lỗi sẵn có 4 chỗ (AuthModal, MealViewEnhanced, AdminPanel ×2), `lint` lỗi sẵn có 312 → ghi UX-02.
- Phát hiện thêm UX-01 (P2): tab Đăng nhập/Đăng ký bị xuống dòng trên mobile.
- Không có PR auto/dev → main trước lượt này nên không có review Codex để xử lý.

## 2026-12-01 11:40 (giờ VN) · agent ui · review Codex PR #8
- Codex (P1): máy chỉ cài Docker thì không có `psql`, `pg_ready` luôn sai. Đã sửa: mọi lệnh SQL đi qua `pg_sql`, dùng psql trên máy nếu có, không thì `docker compose exec -T db psql`. Kiểm tra lại nhánh psql trên máy (start/reset); nhánh docker chưa thử được vì cloud không có docker daemon.

## 2026-12-01 13:20 (giờ VN) · agent data · A03 Audit dữ liệu & luồng thao tác → [x] (phần đọc code)
- Review Codex trên PR #8: comment P1 duy nhất đã được trả lời ở 640db61, không còn gì cần sửa.
- Audit bằng đọc code FE/BE/ai-service/seed. Chưa chạy luồng thật vì backend không build được (Q01), nên thêm A03b cho QA chạy lại khi có backend. Báo cáo ở `audit/A03-data.md`, thêm DATA-01…20 vào BACKLOG (4 P0: thực đơn dùng TDEE thô dưới sàn calo, log bữa từ quét AI không gửi token, onboarding/sửa hồ sơ báo thành công giả, log buổi tập ghi đè lịch sử tuần trước).
- Công thức BMR Mifflin-St Jeor, hệ số vận động, BMI đúng ở cả 3 tầng. Lỗi nằm ở mục tiêu/macro/ngày theo UTC/luồng lưu. 300 thực phẩm seed là dữ liệu tổng hợp ("Herb Apple 0"), giá NULL → gộp vào D01.
- Tự soát bằng subagent: đã sửa số ví dụ DATA-01 (1.547 kcal, thêm ca 1.052 kcal dưới sàn), mã tiêu chuẩn của DATA-04/11/12, ghi rõ mục nào thuộc D04/D05, thêm bước tái hiện cho P0.
- Chỉ sửa tài liệu, không đổi code, nên không chạy typecheck/build. Chưa làm D00 (PR #7); lượt data sau làm D00 trước D01/D02.

## 2026-12-01 15:20 (giờ VN) · agent ui · UX-02 Typecheck/lint → [x]
- Review Codex trên PR #8: không có comment mới. Maven Central vẫn bị proxy chặn (403) nên A01 giữ [!]; A02 cần backend để vào các trang sau đăng nhập, nên lượt này chọn UX-02 (gỡ chặn bước 6 cho cả 3 agent).
- Sửa 4 lỗi typecheck (import/biến thừa; `!!dashboard.userStats` trong AdminPanel) và 10 lỗi lint không phải `any` (catch rỗng có chú thích, bỏ biến catch thừa, toggle Set dùng if/else). Không đổi hành vi.
- Kiểm tra: `typecheck` sạch, `lint` 312 → 302 lỗi (còn lại 100% `no-explicit-any`, không lỗi mới), `vite build` OK; `/login` 1440×900 và 390×844 không có console error (`audit/UX-02/`).
- Tự soát bằng subagent: không P0/P1; 2 lỗi X1 có sẵn ghi thành UX-03, UX-04. Không ghi được dashboard (không có tool `mcp__claude-artifacts__db_write` trong phiên).

## 2026-12-01 17:40 (giờ VN) · agent data · A04 Đối chiếu tiêu chuẩn → [x]
- Review Codex trên PR #8: không có comment mới. Chọn A04 vì là việc `[ ]` đầu tiên của làn data (D00 làm ở lượt sau).
- Chấm 48 mã STANDARDS bằng đọc code: 1 Đạt (F2), 26 Một phần, 21 Chưa có → `audit/GAP.md`. Ghi kèm PR #7 sẽ cải thiện R1/R2/R3/F8 (thêm V25, V26; không đụng V1–V24).
- Thêm STD-01…18 vào BACKLOG, 3 P0 mới: onboarding không hỏi đối tượng đặc biệt + không chặn mục tiêu BMI < 18,5 (STD-01), lọc dị ứng chỉ theo tên món, `food_allergens` không dùng (STD-02), tick "đã ăn" lỗi bị nuốt (STD-03). Thêm Q02 (xoá dữ liệu khi xoá tài khoản), Q03 (giới hạn 3 log/ngày), Q04 (màu nhấn #CCFF00 hay #D4FF00).
- Tự soát bằng subagent: đối chiếu ~25 bằng chứng, đúng gần hết; đã sửa P1 (H2, N1, F6 hạ xuống "Một phần"; thêm "xong khi" cho 5 dòng STD; ghi rõ chỗ trùng D06/DATA-xx). Chỉ sửa tài liệu nên không chạy typecheck/build.

## 2026-12-01 19:20 (giờ VN) · agent ui · UX-01 Tab Đăng nhập/Đăng ký trên mobile → [x]
- Review Codex trên PR #8: không có comment mới. Maven Central vẫn bị chặn (403) nên A01 giữ [!], A02 vẫn cần backend; chọn UX-01. Mục Codex trong INBOX đã xử lý từ 640db61, chỉ đánh dấu.
- `AuthModal.tsx`: tab `whitespace-nowrap`, chữ 11px/`tracking-wide` trên mobile, cao 44px (từ `sm` trở lên giữ nguyên kích thước cũ); nút đóng 44×44 trên mobile; header/body `px-4` trên mobile; logo co lại được (`min-w-0 overflow-hidden`) và ẩn chữ "viway" dưới 380px (vẫn còn biểu tượng). Thêm `type="button"`, nhóm tab dùng `role="group"` + `aria-pressed`.
- Kiểm tra: Playwright đo 320/360/375/380/385/390/414/1440px, tab 1 dòng, không tràn header; ảnh trước/sau ở `audit/UX-01/` (desktop 1440×900, mobile 390×844, 360×740). `typecheck` sạch, lint 302 lỗi (không tăng), `vite build` OK. 3–4 console error trên `/login` có sẵn từ trước (không có backend), không đổi.
- Tự soát bằng subagent: không P0/P1; đã sửa 2 P2 (header sát mép ở 380–389px → logo co lại được; ARIA tab thiếu → đổi sang `aria-pressed`).

## 2026-12-01 20:40 (giờ VN) · agent qa · lượt QA đầu tiên (A03b một phần)
- Dựng local: Maven Central (và mọi mirror thử: google, spring, aliyun, jitpack, gradle) vẫn bị proxy chặn 403 → backend không build được; chỉ chạy `run-local.sh frontend`. Chạy Playwright 1440×900 và 390×844 qua 8 trang công khai + 11 trang cần đăng nhập (phiên giả, API trả 500), thử đăng ký, đăng nhập sai và hoàn tất onboarding. Ảnh ở `audit/QA-20261201/`.
- Lỗi mới ghi vào INBOX: QA-01 (P0, lỗi đăng nhập/đăng ký bị nuốt vì `App` unmount modal khi `isLoading`), QA-02 (P1, lỗi API hồ sơ đẩy người dùng cũ về onboarding), QA-03 (P1, tuổi 10–80 / cao 130–220 ở onboarding), QA-04 (P2, /welcome báo "đã sẵn sàng" khi chưa lưu gì), QA-05 (P2, mật khẩu 6 vs 8 ký tự). Xác nhận DATA-05 khi chạy thật (lưu hỏng vẫn tới /welcome).
- Kiểm tra lại việc [x]: UX-01 đạt (tab 1 dòng ở 390×844, `mobile_login.png`); UX-02 đạt (typecheck sạch, lint 302 lỗi toàn `no-explicit-any`); A03, A04 là tài liệu, không có gì để mở lại. Không mở lại việc nào.
- Tốt: không trang nào tràn ngang, không spinner quay mãi sau 9 giây, không có chữ tiếng Anh lọt ra. Console error duy nhất ngoài API là font/ảnh/analytics bên ngoài bị chặn mạng (chỉ ở cloud).
- Không sửa code sản phẩm. Luồng log tập/ăn/cân nặng/challenge/điểm chưa chạy được, chờ Q01.

## 2026-12-01 21:30 (giờ VN) · agent data · A05 Sắp xếp ưu tiên → [x]
- Review Codex trên PR #8: không có comment mới. Chuyển INBOX [QA] vào BACKLOG: QA-01 (P0), QA-02 (P1, gần P0), QA-04, QA-05 (P2) ghi "làn ui"; QA-03 gộp vào STD-01 (tuổi) và DATA-06 (chiều cao); xác nhận DATA-05 ghi vào dòng DATA-05.
- "Sửa lỗi" chia 3 nhóm theo thứ tự làm. P0: DATA-05 → QA-01 → STD-03 → DATA-04 → DATA-11 (lưu hỏng/mất dữ liệu) → DATA-01 (công thức) → STD-01 → STD-02 (an toàn, STD-02 sau D00). Rồi Giai đoạn 1 (D00 → D01 → D02 → D04 → D03 → D05 → D06/D07 → D08), rồi 23 việc P1 (QA-02, DATA-06, DATA-08 đầu tiên), rồi 11 việc P2. Gộp STD-18 vào DATA-19. Không mất mã việc nào.
- Tự soát bằng subagent: không P0; đã sửa 2 P1 (thêm ghi chú "làm sau P0" ở đầu Giai đoạn 1 để agent không lấy D01 trước P0; thêm tóm tắt PROGRESS này) và vài P2 (trỏ về INBOX cho ảnh/chi tiết, STD-01 thêm tuổi > 80 + N1, gộp ghi chú trùng ở STD-02). Chỉ sửa tài liệu nên không chạy typecheck/build.
- Lượt data sau: DATA-05 (P0 đầu tiên của làn data; QA-01 thuộc làn ui).

## 2026-12-01 23:30 (giờ VN) · agent ui · QA-01 Lỗi đăng nhập/đăng ký bị nuốt → [x]
- Review Codex trên PR #8: không có comment mới. Maven Central vẫn bị chặn nên A01/A02 chưa làm được; chọn QA-01 (P0 đầu tiên của làn ui).
- `useAuth.ts`: login/register/loginWithGoogle/logout không bật `isLoading` nữa (spinner toàn trang chỉ còn lúc kiểm tra phiên ban đầu), nên AuthModal không bị unmount. `authService.ts`: thêm `authErrorMessage` — lỗi mạng → "Không kết nối được máy chủ…", 5xx → "Máy chủ đang gặp sự cố…", câu tiếng Anh kỹ thuật (validate DTO, proxy) → câu tiếng Việt; giữ câu tiếng Việt của backend (401, 403, 409, 429). `AuthModal.tsx`: khối lỗi có `role="alert"`, đăng ký kiểm tra họ tên 2–100 ký tự trước khi gửi.
- Kiểm tra: Playwright giả lập API 401/500/mất mạng/409 ở 1440×900 và 390×844; trước sửa modal biến mất cả 8 ca, sau sửa modal ở lại và hiện đúng câu (ảnh `audit/QA-01/truoc_*`, `sau_*`). Typecheck sạch, lint 302 lỗi (không tăng), `vite build` OK. Chưa thử với backend thật (Q01).
- Tự soát bằng subagent: không P0; đã sửa 2 P1 (logout còn bật spinner toàn trang; lỗi validate 400 tiếng Anh lọt ra) và 2 P2. Ghi thêm UX-05 (nút Google không khoá khi đang gửi), UX-06 (apiClient không có timeout).

## 2026-12-02 01:20 (giờ VN) · agent data · DATA-05 Lưu hồ sơ hỏng vẫn báo thành công → [x]
- Review Codex trên PR #8: không có comment mới. Chọn DATA-05 (P0 đầu tiên của làn data).
- `userService.ts`: thêm `saveBodyProfile`/`saveHealthProfile` ném `ProfileSaveError` trừ khi backend xác nhận `success:true` (backend trả HTTP 200 + `{success:false}` khi lỗi; `apiClient` không ném). Câu lỗi tiếng Việt, không lộ "Error: …"/SQL. `updateBudgetLimit` cũng kiểm tra body. `Onboarding.tsx`: bỏ `bodyFat: 0, muscleMass: 0` (backend bỏ qua trường null), lưu hỏng thì ở lại trang, khối `role="alert"` + nút đổi thành "Thử lại" (cả 2 endpoint là upsert nên gửi lại an toàn). `ProfileEditPage.tsx`: gộp ngân sách vào cùng request, kiểm tra ngân sách > 0, lỗi hiện cố định cạnh nút Lưu, chặn bấm trùng.
- Kiểm tra: Playwright giả lập API (500 / 200+`success:false` / thành công) ở 1440×900 và 390×844 cho onboarding và sửa hồ sơ: trước sửa cả 6 ca onboarding đều tới `/assessment` và gửi `bodyFat`/`muscleMass`; sau sửa ca lỗi ở lại và hiện lỗi, ca thành công tới `/assessment`, không gửi 2 trường đó (ảnh `audit/DATA-05/truoc_*`, `sau_*`). Typecheck sạch, lint 302 → 300 lỗi, `vite build` OK. Chưa thử với backend thật (Q01).
- Tự soát bằng subagent: không P0; đã sửa 2 P1 (nút "Thử lại" trên toast gửi dữ liệu cũ của lần render trước → đổi sang khối lỗi cố định; HTTP 200 không phải JSON bị coi là đã lưu → đòi `success === true`) và các P2 (lộ "Error: …", lỗi hiện ở mọi bước, đọc lỗi 2 lần, ngân sách ≤ 0 bị bỏ im lặng). Phần còn lại ghi thành DATA-21.

## 2026-12-02 03:50 (giờ VN) · agent ui · QA-02 Lỗi tải hồ sơ bị coi là chưa onboarding → [x]
- Review Codex trên PR #8: không có comment mới. INBOX không có mục mới. A01 vẫn [!] (Maven bị chặn), A02 và D06/D07 cần backend chạy thật nên chọn QA-02 (P1 đầu tiên của làn ui, "gần P0", chỉ sửa frontend).
- `userService.loadBodyProfile()` trả `ok` / `empty` / `error`: chỉ `{success:false, message:"Body profile not found"}` (so khớp đúng chuỗi) hoặc HTTP 404 là chưa có hồ sơ; 5xx, mất mạng, `{success:false, message:"Error…"}`, phản hồi lạ là lỗi. `DashboardLayout.tsx`: lỗi → khối `role="alert"` "Không tải được hồ sơ" + nút "Thử lại" và "Đăng xuất" (44px, i18n vi/en), không chuyển `/onboarding`; kiểm tra chạy 1 lần cho mỗi người dùng (deps id + role, `navigate` giữ trong ref), có bộ đếm bỏ kết quả cũ. `getBodyProfile` cũ giữ nguyên cho các trang khác.
- Kiểm tra: Playwright giả lập API ở 1440×900 và 390×844, 5 ca (500, mất mạng, 200+Error, chưa có hồ sơ, có hồ sơ): trước sửa cả 4 ca không phải "có hồ sơ" đều bị đưa sang `/onboarding`; sau sửa 3 ca lỗi ở lại và hiện lỗi, "Thử lại" khi máy chủ hồi phục vào được trang, "Đăng xuất" về `/`, ca chưa có hồ sơ vẫn sang `/onboarding`, đổi trang con không gọi lại API và không nháy spinner (ảnh `audit/QA-02/truoc_*`, `sau_*`). Typecheck sạch, lint 300 → 299 lỗi, `vite build` OK. Chưa thử với backend thật (Q01).
- Tự soát bằng subagent: không P0; đã sửa 1 P1 (bản đầu chạy lại kiểm tra + spinner toàn màn hình mỗi lần đổi trang con vì `navigate` của react-router 7 đổi theo đường dẫn) và 2 P2 (thêm nút Đăng xuất để không bị kẹt; so khớp chính xác "Body profile not found"). Lưu ý: HomePage/ProfilePage/AICoachPage vẫn dùng `getBodyProfile` (lỗi = null) nhưng không chuyển trang, thuộc STD-05/QA khi rà lại. Không ghi được dashboard (không có tool `mcp__claude-artifacts__db_write` trong phiên).

## 2026-12-02 05:40 (giờ VN) · agent data · STD-03 Tick "đã ăn" lỗi bị nuốt → [x]
- Review Codex trên PR #8: không có comment mới. INBOX không có mục mới.
- `MealViewEnhanced.tsx`: bỏ `return` im lặng. Chỉ đổi trạng thái món sau khi `PUT /meals/{id}/feedback` thành công (cả HTTP lỗi và body `success:false`). Lỗi → toast tiếng Việt 8 giây có nút "Thử lại" (gửi lại đúng trạng thái muốn lưu, idempotent); 4xx nghiệp vụ không có "Thử lại"; phiên hết hạn không báo. Lần gửi mới đóng toast lỗi cũ của món đó. Khoá nút + spinner khi đang lưu (chống gửi 2 lần), nút check 40 → 44 px, có `aria-label`/`aria-pressed`.
- Kiểm tra: typecheck sạch, lint 299 lỗi toàn `no-explicit-any` (file này không thêm lỗi), `vite build` đạt. Playwright 1440×900 + 390×844 với API giả (feedback lần 1 trả 500, lần 2 OK): trước sửa không có thông báo, món vẫn chưa ăn; sau sửa hiện toast, bấm "Thử lại" → món thành đã ăn. Ảnh `audit/STD-03/` (truoc_*, sau_*_loi, sau_*_thulai). Chưa chạy với backend thật (Q01).
- Tự soát bằng subagent: 0 P0; sửa 1 P1 (toast lỗi cũ còn sau khi lưu thành công, "Thử lại" cũ có thể đè lựa chọn mới) và 2 P2 (không cho thử lại với 4xx/hết phiên, nhãn aria cố định). P2 còn lại tách thành STD-19.
- Lượt data sau: DATA-04 (P0, quét món AI lưu không gửi token).

## 2026-12-02 07:40 (giờ VN) · agent ui · QA-04 /welcome báo "đã sẵn sàng" khi chưa lưu hồ sơ → [x]
- Review Codex trên PR #8: không có comment mới. INBOX không có mục mới. Maven Central vẫn bị chặn (403) nên A01/A02 chưa làm được; chọn QA-04 (việc `[ ]` đầu tiên của làn ui làm được chỉ với frontend).
- `WelCome.tsx`: khi vào trang gọi `userService.loadBodyProfile()` (như DashboardLayout). Có hồ sơ đủ cao/nặng/tuổi → hiện lời chào "đã sẵn sàng" như cũ; chưa có hồ sơ → `/onboarding` (replace), nên `/assessment` thiếu state → `/welcome` → `/onboarding`; lỗi 5xx/mất mạng → khối `role="alert"` "Chưa kiểm tra được hồ sơ" + nút "Thử lại" và "Đăng xuất" (44px). Đang kiểm tra hiện spinner có `role="status"`. ADMIN bỏ qua kiểm tra (giống DashboardLayout). Có bộ đếm bỏ kết quả cũ.
- Kiểm tra: Playwright giả lập API ở 1440×900 và 390×844, 5 ca (có hồ sơ, chưa có hồ sơ, `/assessment` thiếu state, 500, mất mạng): trước sửa cả 5 ca đều hiện "đã sẵn sàng"; sau sửa chỉ ca có hồ sơ hiện, 2 ca chưa có sang `/onboarding`, 2 ca lỗi hiện lỗi và "Thử lại" khi máy chủ hồi phục thì hiện lời chào; không tràn ngang (ảnh `audit/QA-04/truoc_*`, `sau_*`). Typecheck sạch, lint 299 lỗi (không tăng), `vite build` OK. Chưa thử với backend thật (Q01).
- Tự soát bằng subagent: 0 P0, 0 P1; đã sửa P2 a11y (tiêu đề lỗi là `<h1>`, spinner `aria-hidden`). P2 còn lại: request treo thì spinner quay mãi (đã có UX-06), điều kiện "đã onboarding" lặp ở 2 file, ADMIN vẫn thấy câu "kế hoạch đã chuẩn bị" (hiếm khi vào). Không ghi được dashboard (không có tool `mcp__claude-artifacts__db_write` trong phiên).

## 2026-12-02 08:40 (giờ VN) · agent ui · A01 Chạy được local → [x]
- Review Codex trên PR #8: không có comment mới. INBOX không có mục mới. Q01 đã giải quyết (mở mạng Maven) nên làm A01 trước tiên theo BACKLOG.
- `scripts/auto/run-local.sh` chạy một lệnh trong cloud không cần sửa gì: Postgres 16 local (không có docker daemon), build backend bằng `./mvnw`, Flyway V1…V24 chạy trên DB riêng `viway_auto`, tạo `user@viway.test` + `admin@viway.test`, đăng nhập API OK, bật vite.
- Kiểm tra: Playwright đăng nhập qua `/login` ở 1440×900 và 390×844: user → `/onboarding` (chưa có hồ sơ, đúng), admin → `/admin` (bảng quản trị hiện số thật từ DB, không phải số giả). Ảnh `audit/A01/`. Chỉ sửa tài liệu (BACKLOG, README) nên không chạy typecheck/build.
- Tự soát bằng subagent: 0 P0, 0 P1; đã sửa 3 P2 tài liệu (dòng dẫn chiếu, cách gọi DB, bỏ con số dễ hiểu nhầm).
- Phát hiện: bảng `goals` trống trên DB mới → `GET /api/goals` trả 400 (onboarding dùng danh sách dự phòng). Ghi DATA-22 (P2, làn data). Không ghi được dashboard (không có tool `mcp__claude-artifacts__db_write` trong phiên).
- Lượt sau: A02 (audit UI/UX đầy đủ, nay đã có backend); QA chạy A03b.

## 2026-12-02 08:55 (giờ VN) · agent qa · lượt QA thứ 2 (A03b, chạy thật với backend)
- Dựng local bằng `scripts/auto/run-local.sh` (một lệnh, ~6 phút; Postgres 16 + backend Flyway + vite). Không có AI service (cổng 8001 cần khoá LLM). Playwright 1440×900 và 390×844: đăng ký → onboarding → đánh giá → 8 trang sau đăng nhập → cập nhật cân nặng → tham gia thử thách. Ảnh ở `audit/QA-20261202/`. Không trang nào tràn ngang.
- Lỗi mới ghi vào INBOX: **QA-06 (P0)** trùng họ tên thì không đăng ký được (username = họ tên, UNIQUE → 500); **QA-07 (P0)** modal "Tạo kế hoạch AI" xoá sạch Tủ lạnh kể cả khi tạo hỏng; QA-08 (P1) AI lỗi vẫn trừ credit, mở tab Tủ lạnh tự trừ 2 credit; QA-09 (P1) 3 con số calo mục tiêu khác nhau cho cùng người (1.961 / 1.212 / 2.211→1.711); QA-10 (P1) SetupWizard không đóng được và kẹt "AI Đang Xử Lý"; QA-11 (P1) lỗi AI tiếng Anh lộ URL nội bộ; QA-12 (P1) modal thực đơn là màn debug; QA-18 (P1) không có giả lập AI ở dev nên không test được log tập/ăn; QA-13…17 (P2).
- Kiểm tra lại việc [x] từ lượt trước, với backend thật: QA-01 đạt (sai mật khẩu → "Email hoặc mật khẩu không đúng", trùng email → "Email này đã được đăng ký!", modal ở lại, cả 2 khổ); QA-02 đạt (có hồ sơ vào được mọi trang, chưa có hồ sơ → /onboarding); QA-04 đạt (/welcome và /assessment chưa có hồ sơ → /onboarding); DATA-05 đạt (lưu thật thành công → /assessment, `bodyFat`/`muscleMass` = null); UX-01 đạt (tab cao 44px ở 390); A01 đạt. STD-03 chưa kiểm được với backend thật vì không tạo được thực đơn (QA-18). **Không mở lại việc nào.**
- Đạt thêm: cập nhật cân nặng lưu DB, tải lại còn (65 → 63,5 kg, BMI 22,0); tham gia thử thách lưu được (đã nâng tài khoản QA lên PLUS bằng SQL trên DB local để thử).
- Không sửa code sản phẩm.
## 2026-12-02 09:20 (giờ VN) · agent ui · A02 Audit UI/UX → [x]
- Lượt chạy thêm theo yêu cầu của Đức. A01 đã xong ở lượt 08:40 (cùng phiên), nên làm việc tiếp theo của làn ui. Review Codex trên PR #8: không có comment mới; INBOX không có mục mới.
- Thêm `frontend/e2e/auto-audit.spec.ts`: 22 màn × 2 khổ với backend thật, hoàn tất onboarding bằng giao diện, đo console error, API 4xx/5xx, tràn ngang, spinner > 8 giây, nút không tên, vùng chạm < 44 px, ảnh hỏng; ảnh + `report.json` + tóm tắt ở `audit/A02/`. Có chốt an toàn (chỉ chạy khi `AUTO_AUDIT=1` và trỏ localhost). Thêm `frontend/pw.auto-local.config.ts` để dùng Chromium cài sẵn trong cloud.
- Kết quả: không tràn ngang, không spinner quay mãi, không bị đẩy về onboarding. Ghi UX-07…UX-13 (2 P1: mục tiêu tiếng Anh "Weight Loss"; màn Tập luyện chưa có kế hoạch vẫn hiện "Ngày phục hồi"/"Tuần 1/1").
- Tự soát bằng subagent: 0 P0; sửa 2 P1 (bỏ sót lỗi tính toán → thêm DATA-23 "Giảm mỡ" bị tính như duy trì; đếm ngược thử thách là số giả → DATA-24) và các P2 (đo vùng chạm theo "hoặc", chụp Trang chủ không bị modal che, chốt an toàn cho spec, bổ sung UX-07/08/11/12/13). Chưa đo độ tương phản (ghi trong README audit).
- Kiểm tra: 8/8 test đạt (7,8 phút), typecheck sạch, lint 299 lỗi (không tăng, file mới sạch), `vite build` OK. Không ghi được dashboard (không có tool `mcp__claude-artifacts__db_write`).
- Lượt ui sau: UX-07 + DATA-23 cùng nguyên nhân (nên làm chung, cần thoả thuận với làn data) hoặc UX-08.

## 2026-12-02 09:40 (giờ VN) · agent data · QA-06 Đăng ký trùng họ tên bị 500 → [x]
- Review Codex trên PR #8: không có comment mới. Chuyển INBOX [QA] 02/12 vào BACKLOG (mục "Từ INBOX [QA] 02/12"): QA-06…14, QA-16, QA-18; QA-15 gộp UX-07, QA-17 gộp UX-08. Chọn QA-06 (P0, làn data).
- Migration mới V25 bỏ UNIQUE trên `users.username` (tìm ràng buộc theo cột, không theo tên; không đổi dữ liệu) + index thường; entity bỏ `unique=true`. `registerCustomer`: trùng email do 2 request song song → 409 tiếng Việt; lỗi khác không còn ghép `e.getMessage()` (SQL) vào response. Admin tạo/sửa user đổi tên trùng cũng hết 500 nhờ V25.
- Kiểm tra: `./mvnw -q test` xanh (cần `SPRING_DATASOURCE_URL=…/viway_auto`, vì `contextLoads` mặc định tìm DB `fit_challenge` không có trong cloud); `run-local.sh` áp V25 OK; API: 2 tài khoản "Người Thử QA" đều 200, email trùng → 409; Playwright đăng ký 2 tài khoản "Nguyễn Văn An" ở 1440×900 và 390×844 đều vào /onboarding (ảnh `audit/QA-06/`). Không sửa frontend nên không chạy typecheck/build.
- Tự soát bằng subagent: 0 P0/P1; đã sửa P2 (ràng buộc khác như trùng referral_code vẫn 409 thay vì bị bọc thành 500; comment lỗi thời; bỏ email khỏi log). Ghi DATA-25 (trùng email ở đường admin/hồ sơ trả 500, có từ trước). Lưu ý: DB dev cũ chạy `ddl-auto=update` không bật Flyway thì vẫn còn UNIQUE — chạy V25 tay hoặc bật `SPRING_FLYWAY_ENABLED=true` một lần. Unit test không chạy migration thật (repo chưa có Testcontainers); V25 được kiểm bằng chạy thật.
- Dashboard: ghi được qua tool ArtifactData.

## 2026-12-02 09:41 (giờ VN) · agent data · QA-07 "Tạo kế hoạch AI" xoá sạch Tủ lạnh → [x]
- Review Codex trên PR #8: không có comment mới. INBOX không có mục mới. Chọn QA-07 (P0 đầu tiên còn lại của làn data).
- `CyberpunkMealModal.tsx`: bỏ hẳn `POST /inventory/{id}/replace`. Modal tải sẵn tủ lạnh (món AVAILABLE — đúng tập backend dùng khi tạo thực đơn) và hiện "N món, kế hoạch sẽ ưu tiên dùng…", có trạng thái đang tải/trống/lỗi + "Thử lại". Món chọn thêm chỉ **cộng** vào tủ lạnh bằng `/add` (giống SetupWizard); thêm xong món nào bỏ khỏi danh sách chọn; thêm lỗi thì dừng, không gọi AI; lỗi mạng thì đọc lại tủ lạnh, nếu máy chủ đã lưu thì không cộng lần hai. Nút tạo khoá khi đang chạy.
- Quyết định: không ghi đè tủ lạnh từ modal này (chỉ cộng thêm) vì backend tự đọc tủ lạnh từ DB, và `replace` làm mất hạn dùng/trạng thái của món cũ.
- Kiểm tra: backend thật (`run-local.sh`), Playwright 1440×900 + 390×844: tủ lạnh có "Ức gà 300 g" → mở modal thấy món → "Generate" (AI không chạy nên lỗi) → `GET /api/inventory` vẫn "Ức gà 300 g" (trước sửa: `[]`, ảnh `audit/QA-20261202/QA07_*`); desktop chọn thêm 1 món → tủ lạnh thành 2 món, món cũ giữ nguyên. Không tràn ngang. Ảnh `audit/QA-07/`. Typecheck sạch, lint 299 lỗi (không tăng), `vite build` OK.
- Tự soát bằng subagent: 0 P0; sửa P1 cộng trùng khi mất mạng, P2 nút khoá không có kiểu mờ, hàng lỗi tràn trên màn hẹp. P1 nút −/+/× 32 px trong `FoodInventoryPicker` (có từ trước, dùng ở 3 màn) ghi thêm vào UX-11 (làn ui). Tách DATA-26 (endpoint `replace` vẫn còn, `/add` chưa chống gửi trùng ở InventoryView/SetupWizard).
- Lượt data sau: QA-08 (AI lỗi vẫn trừ lượt; tab Tủ lạnh tự gọi `suggest-shopping` 2 lần).

## 2026-12-02 09:51 (giờ VN) · agent data · DATA-04 Quét món AI: ghi bữa không lưu, lỗi im lặng → [x]
- Lượt chạy thêm theo yêu cầu của Đức (ưu tiên P0 làn data, rồi DEC-03, DEC-02). QA-07 đã xong ở lượt trước nên làm DATA-04, P0 tiếp theo. Review Codex trên PR #8: không có comment mới; INBOX không có mục mới.
- `AIFoodScanner.tsx`: "Ghi bữa này" dùng `apiClient` (có Bearer token, không còn `userId: '1'`); chỉ đóng máy quét và bắn `meal-logged` khi máy chủ lưu thật; lỗi → khung `role="alert"` tiếng Việt + "Thử lại" (hết lượt/hết phiên thì không có "Thử lại"); khoá nút khi đang lưu; không gửi ngày UTC. `MealViewEnhanced.tsx`: trước đây đóng máy quét ngay sau khi phân tích nên **không bao giờ bấm được nút ghi** → nay chỉ đóng sau khi ghi xong (`onMealLogged`).
- Quyết định: không đổi ngày ghi sang giờ VN riêng ở endpoint này (subagent chỉ ra Tổng quan, hạn mức log… vẫn đọc "hôm nay" theo giờ máy chủ → bữa ghi 00:00–07:00 sẽ biến khỏi hôm nay). Để DATA-10 đổi cả đọc lẫn ghi cùng lúc.
- Kiểm tra với backend thật, Playwright 1440×900 + 390×844 (giả lập thực đơn và kết quả quét vì local không có AI; lệnh ghi đi tới backend thật): ghi thành công → `GET /daily-nutrition/{id}/daily` tăng 450 kcal; máy chủ lỗi 500 → hiện lỗi, máy quét vẫn mở, không có bản ghi; hết 3 lượt/ngày → hiện câu hết lượt của backend. Trước sửa: không bấm tới được nút ghi (máy quét tự đóng). Ảnh `audit/DATA-04/`. Typecheck sạch, lint 299 lỗi (không tăng), `vite build` OK. Không sửa backend (đã thử rồi hoàn lại).
- Tự soát bằng subagent: P0 lệch ngày → hoàn lại thay đổi backend (xem trên); sửa P1 thiếu `meal-logged`, P1 màu chữ lỗi khó đọc, P2 reset "Thử lại". Ghi lại: lượt bị trừ trước khi lưu (thêm vào DATA-17), chữ tiếng Anh của máy quét (thêm vào UX-13). Phát hiện mới **DATA-27 (P1)**: backend không có `/api/auth/refresh` nên access token hết hạn là bị đăng xuất, thao tác đang làm bị mất.
- Lượt data sau: DEC-03 (6 lần ghi dinh dưỡng/ngày cho gói miễn phí) theo yêu cầu của Đức, rồi DEC-02.

## 2026-12-02 10:45 (giờ VN) · agent ui · QA-10 SetupWizard không đóng được, kẹt "AI Đang Xử Lý" → [x]
- Review Codex trên PR #8: không có comment mới; INBOX không có mục mới. Chọn QA-10 (P1 đầu tiên của làn ui trong mục "Từ INBOX [QA] 02/12").
- `SetupWizard.tsx`: khung chung `Shell` (role dialog, nút X 44 px nằm ngoài vùng cuộn, Esc, bấm nền khi không bận, khoá cuộn trang sau, focus về nút Đóng mỗi bước); nút "Để sau" ở bước chào mừng, ngân sách, tủ lạnh, tập luyện. Lỗi tạo thực đơn/kế hoạch tập → quay về bước trước, khung `role="alert"` tiếng Việt + "Thử lại" + "Để sau"; chữ kỹ thuật/URL từ máy chủ không hiện ra (QA-11 phía FE cho màn này). AI treo quá 90 giây → báo lỗi. Ngân sách/món đã lưu không gửi lại khi "Thử lại"; lưu ngân sách/món lỗi giờ báo lỗi (phần SetupWizard của DATA-21). `HomePage.tsx` thêm `onClose` (đóng không tải lại trang).
- Quyết định: đóng wizard giữa chừng thì dừng ở lần chờ kế tiếp, không gọi AI nữa (không tốn lượt). Nếu đóng lúc AI đang tạo thì kết quả (nếu thành công) chỉ thấy khi vào Dinh dưỡng/tải lại, không tự tải lại trang.
- Kiểm tra: backend thật (`run-local.sh`), Playwright 1440×900 + 390×844 với tài khoản mới (`audit/QA-10/qa10-check.cjs`): trước sửa kẹt "AI Đang Xử Lý" sau 8 giây ở cả 2 khổ; sau sửa 16/16 đạt (Esc, X, Để sau, lỗi tiếng Việt, Thử lại, không tràn ngang). Ảnh `audit/QA-10/`. Typecheck sạch, lint 299 lỗi (không tăng), `vite build` OK.
- Tự soát bằng subagent: 0 P0; sửa P1 đóng giữa chừng vẫn gọi AI; sửa P2 timeout, X đè tiêu đề ở 390 px, X cuộn mất, aria-label nút ±/ô ngân sách, câu lỗi sai ngữ cảnh, khoá cuộn nền, focus khi đổi bước, lọc món theo khoá. Chưa làm: focus trap, khoá picker khi đang lưu (ghi ở dòng QA-10).
