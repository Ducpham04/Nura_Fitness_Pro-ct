# Câu hỏi chờ Đức quyết định

## Q01 · A01 · Backend không build được trong môi trường cloud của agent (agent ui, 01/12)
- **Việc:** A01 cần chạy backend để tạo tài khoản test và để Playwright đăng nhập.
- **Kẹt ở đâu:** máy cloud của agent không có docker daemon, và proxy mạng chặn `repo.maven.apache.org` (HTTP 403 "no rule allows this host"), nên `./mvnw` và `mvn` đều không tải được thư viện Spring Boot. Agent không được tự đi đường vòng.
- **Đức cần quyết định:** (a) mở quyền mạng tới `repo.maven.apache.org` (và `repo1.maven.org`) trong cài đặt môi trường của phiên tự động, để agent QA và UI test được luồng có đăng nhập; hoặc (b) chấp nhận agent chỉ audit phần giao diện không cần backend (Landing, Đăng nhập/Đăng ký), còn luồng có dữ liệu thì Đức tự chạy `scripts/auto/run-local.sh` trên máy.
- **Agent đang làm theo:** (b) cho đến khi có thay đổi.

