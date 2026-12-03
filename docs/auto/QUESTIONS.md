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

## Q07 · D00 · PR #7 và auto/dev trùng số migration V25/V26 — không merge được cả hai như hiện tại (agent data, 03/12)
- **Việc:** PR #7 (`feat/exercise-media-dish-recipe`) có `V25__fix_exercise_media.sql` + `V26__dish_recipe_and_quantity.sql`. Nhánh `auto/dev` (PR #8) đã dùng V25 (`users_username_not_unique`) và V26 (`free_nutrition_log_6_per_day`), rồi tới V29. Hai file cùng số phiên bản thì Flyway dừng khởi động backend; còn nếu PR #7 lên main và chạy trên DB thật trước thì V25/V26 của auto/dev bị Flyway coi là sai checksum. Vì vậy hướng dẫn cũ ở D00 ("merge PR #7 trước PR auto/dev") không còn làm được mà không sửa migration.
- **Agent đã làm (D00):** chép **nguyên văn** 2 migration của PR #7 sang `auto/dev` thành `V30__fix_exercise_media.sql` và `V31__dish_recipe_and_quantity.sql` (chỉ UPDATE theo tên bài / ADD COLUMN IF NOT EXISTS, chạy lại không đổi kết quả), kèm 3 trường mới ở `Dish`/`DishIngredient` (giống hệt PR #7). Thêm test chặn trùng số migration. Không sửa nhánh PR #7, không sửa migration cũ.
- **Đức cần quyết định:** (a) **không merge PR #7**; merge PR #8 (auto/dev), phần còn lại của PR #7 agent chuyển dần sang auto/dev (D00b, D02, STD-02), xong thì đóng PR #7; hoặc (b) merge PR #7 trước — khi đó trong PR #7 đổi tên 2 file thành đúng `V30__fix_exercise_media.sql`/`V31__dish_recipe_and_quantity.sql` và chép y nguyên nội dung (cả chú thích) từ auto/dev để checksum khớp; không bỏ file nào khỏi auto/dev (DB đã chạy V30/V31 sẽ báo lỗi nếu file biến mất); hoặc (c) nếu DB thật **đã chạy** V25/V26 của PR #7 (ví dụ đã deploy nhánh đó), báo lại để agent viết hướng xử lý riêng (Flyway `repair`/baseline), không tự làm.
- **Lưu ý:** V30 ghi đè `image_url` của 97 bài theo tên, không lưu ảnh cũ. Nếu trên DB thật admin đã tự sửa ảnh các bài này thì nên xem trước khi deploy. Ảnh trỏ `free-exercise-db@main` (theo nhánh, không cố định commit) nên có thể đổi/mất → UX-15 (ảnh dự phòng).
- **Agent đang làm theo:** (a). Gợi ý của agent: (a), vì PR #8 đã có V25–V29 và nhiều việc phụ thuộc, còn phần PR #7 chuyển sang được mà không mất gì.

## Q08 · DEC-04b · Chế độ sáng: nút chính dùng màu gì? (agent ui, 03/12)
- **Việc:** DEC-04 đã thống nhất màu nhấn #D4FF00 cho nền tối (mặc định): nút chính Dinh dưỡng/Tập giờ là #D4FF00 chữ đen. Nhưng app còn **chế độ sáng** (nút mặt trời ở thanh trên), nơi màu nhấn đang là xanh lá `#16a34a` (logo, `.btn-acc`) còn nút chính Dinh dưỡng/Tập vẫn teal `#0f766e` (ảnh `audit/DEC-04/mobile_1_sau_sang_tapluyen.png`). STANDARDS X5 ghi "nút chính luôn dùng #D4FF00".
- **Đức cần quyết định:** (a) chế độ sáng cũng dùng #D4FF00 chữ đen cho nút chính (đúng X5 từng chữ; nút vàng chanh trên nền trắng hơi chói, viền nút gần như không thấy); (b) chế độ sáng dùng màu nhấn riêng xanh lá `#16a34a` chữ trắng cho mọi nút chính (đổi teal → xanh lá cho đồng bộ với logo sáng), X5 hiểu là "#D4FF00 ở nền tối"; (c) giữ nguyên teal.
- **Agent đang làm theo:** chưa đổi gì ở chế độ sáng (quy tắc không tự thiết kế lại nhận diện). Gợi ý của agent: (b).

## Q09 · QA-25 · EXP/điểm có nên cộng khi tập xong hoặc ghi bữa không? (agent data, 04/12)
- **Việc:** QA-25 đã sửa "Chuỗi duy trì" và "Tổng ngày hoạt động": giờ tính từ ngày (giờ VN) có tập xong, ghi bữa hoặc hoàn thành thử thách, không cộng trùng. Riêng EXP/cấp độ (`users.level_points`) và điểm đổi quà (`users.points`) vẫn **chỉ** cộng khi hoàn thành thử thách, mà gói FREE không tham gia được thử thách (QA-13) nên với họ EXP luôn 0. Điểm là "tiền" đổi quà ở Cửa hàng, nên tự đặt quy tắc phát điểm là quyết định sản phẩm.
- **Đức cần quyết định:** (a) giữ như hiện tại — EXP/điểm chỉ từ thử thách; Hồ sơ đã ghi rõ "EXP · cộng khi hoàn thành thử thách"; (b) cộng **EXP** (không cộng điểm đổi quà) từ hoạt động, đề xuất: +10 EXP cho ngày đầu tiên có buổi tập hoàn thành, +5 EXP cho ngày có ghi ít nhất 1 bữa, tối đa 15 EXP/ngày, tính lúc đọc hoặc ghi sổ có khoá chống cộng trùng; (c) cộng cả EXP và điểm theo quy tắc ở (b). Thêm: một bài lẻ COMPLETED trong buổi có nên tính là "ngày hoạt động" không (hiện có tính)?
- **Agent đang làm theo:** (a), và một bài lẻ cũng tính. Gợi ý của agent: (b) — người dùng FREE thấy tiến bộ mà không ảnh hưởng kinh tế điểm đổi quà.
