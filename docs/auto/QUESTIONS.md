# Câu hỏi chờ Đức quyết định

## Q01 · ĐÃ GIẢI QUYẾT 02/12 · Backend không build được trong môi trường cloud của agent (agent ui, 01/12)
- **Đức đã chọn (a):** mở mạng tới `repo.maven.apache.org` và `repo1.maven.org`. Đã kiểm tra: tải được (HTTP 200).
- **Việc:** A01 cần chạy backend để tạo tài khoản test và để Playwright đăng nhập.
- **Kẹt ở đâu:** máy cloud của agent không có docker daemon, và proxy mạng chặn `repo.maven.apache.org` (HTTP 403 "no rule allows this host"), nên `./mvnw` và `mvn` đều không tải được thư viện Spring Boot. Agent không được tự đi đường vòng.
- **Đức cần quyết định:** (a) mở quyền mạng tới `repo.maven.apache.org` (và `repo1.maven.org`) trong cài đặt môi trường của phiên tự động, để agent QA và UI test được luồng có đăng nhập; hoặc (b) chấp nhận agent chỉ audit phần giao diện không cần backend (Landing, Đăng nhập/Đăng ký), còn luồng có dữ liệu thì Đức tự chạy `scripts/auto/run-local.sh` trên máy.
- **Agent đang làm theo:** (b) cho đến khi có thay đổi.


## Q02 · ĐÃ QUYẾT 02/12: (a) · STD-04 · Xoá tài khoản có xoá luôn dữ liệu không? (agent data, 01/12)
- **Việc:** STANDARDS H5 yêu cầu người dùng xoá được tài khoản cùng toàn bộ dữ liệu. Hiện `DELETE /api/user/account` chỉ vô hiệu hoá và giữ dữ liệu.
- **Đức cần quyết định:** (a) thêm lựa chọn "xoá vĩnh viễn" (xoá log, số đo, hồ sơ sức khoẻ; giữ bản ghi thanh toán ẩn danh nếu luật kế toán cần); hoặc (b) giữ như cũ.
- **Agent đang làm theo:** chưa sửa, vì xoá dữ liệu là việc không hoàn tác được.

## Q03 · ĐÃ QUYẾT 02/12: (b) nâng lên 6 lần/ngày · STD-08 · Gói miễn phí chỉ ghi được 3 lần dinh dưỡng/ngày (agent data, 01/12)
- **Việc:** `LogLimitService` giới hạn 3 lần ghi dinh dưỡng/ngày cho gói miễn phí, nên người ăn 3 bữa + 1 bữa phụ không ghi đủ (mâu thuẫn U1).
- **Đức cần quyết định:** (a) bỏ giới hạn cho log thủ công, chỉ giới hạn các lần gọi AI (quét ảnh, ghi bằng câu chữ); (b) nâng lên ~6 lần/ngày; (c) giữ nguyên vì là mô hình kinh doanh.
- **Agent đang làm theo:** giữ nguyên cho đến khi Đức chọn. Gợi ý của agent: (a).

## Q04 · ĐÃ QUYẾT 02/12: #D4FF00 · STD-13 · Màu nhấn chính là #CCFF00 hay #D4FF00? (agent data, 01/12)
- **Việc:** code (tailwind, `index.css`) dùng `#CCFF00`, còn AGENTS.md và STANDARDS X5 ghi `#D4FF00`. Nút chính ở tab Dinh dưỡng/Tập lại dùng màu teal.
- **Đức cần quyết định:** màu nào là chuẩn, và có muốn đổi nút teal sang màu nhấn không.
- **Agent đang làm theo:** không đổi màu (quy tắc không đổi nhận diện thương hiệu).

## Q05 · QA-20 · Bữa ghi tay (không AI) có tính vào hạn mức 6 lần ghi dinh dưỡng/ngày của gói miễn phí không? (agent data, 02/12)
- **Việc:** API ghi bữa không cần AI (`POST /api/daily-nutrition/manual`) mới làm xong. Theo Q03 gói FREE được ghi dinh dưỡng 6 lần/ngày. Tick "đã ăn" trong thực đơn thì không bị tính lượt.
- **Đức cần quyết định:** (a) ghi tay tính chung 6 lần/ngày như bữa quét AI; (b) ghi tay không giới hạn (chỉ giới hạn các đường dùng AI); (c) ghi tay có hạn mức riêng (VD 10 lần/ngày).
- **Agent đang làm theo:** (a), vì Q03 nói "ghi dinh dưỡng" chung. Lần thứ 7 trả 429. Nếu chọn (b) chỉ cần bỏ 1 dòng `ensureAndConsume` trong `ManualNutritionLogService`. Gợi ý của agent: (b), vì 3 bữa + vài lần cà phê/ăn vặt dễ vượt 6 và ghi tay không tốn chi phí AI.

## Q06 · DEC-02 · Xoá vĩnh viễn: có cần nhập mật khẩu, và người đã "vô hiệu hoá" xoá bằng cách nào? (agent data, 03/12)
- **Việc:** API xoá vĩnh viễn đã xong (`POST /api/user/account/erase`), chỉ cần đang đăng nhập + gõ "XOÁ" hoặc email. Ba điểm chưa rõ: (1) ai lấy được token (máy mượn, lộ token) là xoá được — có nên bắt nhập mật khẩu (tài khoản Google không có mật khẩu thì vẫn gõ email)? (2) tài khoản đã "vô hiệu hoá" không đăng nhập được nên không tự xoá vĩnh viễn được nữa; (3) file ngoài DB (ảnh đại diện, video bài nộp trên S3/`/uploads`, dữ liệu sở thích của ai-service) chưa xoá (DATA-31).
- **Đức cần quyết định:** (1) có/không bắt mật khẩu; (2) (a) admin xoá hộ theo yêu cầu qua email, (b) cho đăng nhập tài khoản đã vô hiệu hoá chỉ để kích hoạt lại hoặc xoá, (c) để vậy; (3) có làm DATA-31 trong đợt này không.
- **Agent đang làm theo:** (1) chưa bắt mật khẩu, (2) để vậy, (3) ghi DATA-31 (P2). Gợi ý của agent: (1) có, với tài khoản đăng ký email; (2) (b); (3) có, vì ảnh bài nộp là dữ liệu cá nhân.
