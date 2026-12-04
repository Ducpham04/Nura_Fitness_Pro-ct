# Tiêu chuẩn chất lượng cao cấp — Viway Fitness Pro

Đây là thước đo để audit và sửa app. Mốc so sánh là các app hàng đầu: MacroFactor và Cronometer (dinh dưỡng), Hevy và Strong (tập luyện), Apple Health và Google Fit (theo dõi theo thời gian). Mỗi tiêu chuẩn có mã để agent tham chiếu khi ghi lỗi, ví dụ `vi phạm N3`.

---

## 1. Dữ liệu thực phẩm (F)
- **F1 Nguồn gốc rõ ràng:** mỗi thực phẩm có trường `data_source`. Nguồn ưu tiên là *Bảng thành phần thực phẩm Việt Nam* (Viện Dinh dưỡng), sau đó đến USDA FoodData Central. Giá trị do agent ước tính phải có `verified = false` và hiển thị nhãn "ước tính" trên UI.
- **F2 Đơn vị chuẩn:** mọi giá trị dinh dưỡng tính **trên 100 g phần ăn được** (hoặc 100 ml với đồ uống).
- **F3 Đủ chỉ số:** tối thiểu phải có kcal, protein, carb, fat, chất xơ, đường, natri. Nên có thêm chất béo bão hoà, canxi, sắt, kali, vitamin C.
- **F4 Nhất quán năng lượng:** `kcal ≈ 4·P + 4·C + 9·F (+ 7·cồn)`, sai số cho phép ≤ 10%. Lệch hơn thì đánh dấu lỗi dữ liệu.
- **F5 Khẩu phần đời thường:** ngoài gram, phải có các đơn vị quen thuộc như bát/chén cơm (~150 g), muỗng canh, quả trứng (~50 g), lát, hộp, ly. Mỗi đơn vị có quy đổi ra gram.
- **F6 Sống/chín:** phân biệt rõ gạo sống và cơm chín, thịt sống và thịt đã nấu, vì cùng 100 g nhưng calo chênh nhau nhiều lần.
- **F7 Tên tìm kiếm được:** có tên tiếng Việt có dấu, tên không dấu và tên gọi khác (VD: "heo/lợn", "thơm/dứa"). Tìm kiếm phải chịu được lỗi gõ và gõ không dấu.
- **F8 Dị ứng và chế độ ăn:** gắn nhãn dị ứng (sữa, trứng, hải sản, đậu phộng, gluten...) và chế độ ăn (chay, keto, halal...). Nếu người dùng khai báo dị ứng thì gợi ý **không bao giờ** được chứa thực phẩm đó.

## 2. Món ăn & công thức (R)
- **R1 Món Việt phổ biến:** có tối thiểu 60 món thường ngày, chia theo bữa: sáng (phở, bánh mì, xôi, bún bò...), trưa/tối (cơm tấm, canh chua, cá kho, rau muống xào...), ăn vặt và đồ uống (trà sữa, cà phê sữa đá...).
- **R2 Dinh dưỡng tính từ nguyên liệu:** món ăn gồm danh sách nguyên liệu theo gram, dinh dưỡng của món **tự tính** từ nguyên liệu, không nhập tay. Có tính hao hụt khi nấu và lượng dầu ăn hấp thụ.
- **R3 Công thức đầy đủ:** nguyên liệu, các bước làm, thời gian chuẩn bị và nấu, độ khó (dễ/vừa/khó), dụng cụ cần (chảo, nồi chiên không dầu, lò vi sóng...), số khẩu phần. Đổi số khẩu phần thì lượng nguyên liệu tự nhân theo.
- **R4 Chi phí:** giá ước tính theo VND/khẩu phần (giá chợ/siêu thị tại TP.HCM, ghi rõ thời điểm), dùng để lập thực đơn theo ngân sách.
- **R5 Tiện lợi:** gắn nhãn "≤ 15 phút", "không cần bếp", "mang đi làm (meal prep)", "mua ngoài hàng quán". Món mua ngoài phải có khẩu phần chuẩn của hàng quán, VD: 1 tô phở bò ~ 450–550 kcal.
- **R6 Thay thế tương đương:** mỗi món gợi ý 2–3 món thay thế có calo/macro tương đương (±10%) để người dùng đổi món mà không lệch kế hoạch.

## 3. Ghi nhật ký & tiện lợi khi dùng (U)
- **U1 Log một bữa ≤ 3 thao tác:** có danh sách gần đây, món yêu thích, "chép bữa hôm qua", "chép cả ngày".
- **U2 Log nhanh:** chỉ nhập kcal/macro mà không cần chọn món. Có sẵn khẩu phần mặc định để không phải gõ số gram.
- **U3 Sửa/xoá được mọi bản ghi**, có hoàn tác (undo) trong 5 giây. Ghi bù cho ngày trước được.
- **U4 Tổng quan trong ngày:** vòng calo còn lại, 3 thanh macro, nước uống. Nhìn 2 giây là hiểu.
- **U5 Ghi buổi tập như Hevy/Strong:** mỗi set có số kg × số rep (và RPE nếu muốn), tự điền lại số của buổi trước, đồng hồ nghỉ giữa set tự chạy, đánh dấu PR (kỷ lục cá nhân).
- **U6 Dùng được offline hoặc mạng yếu:** khi mất mạng vẫn lưu tạm, có mạng lại thì tự đồng bộ, không mất dữ liệu.
- **U7 Mobile-first:** vùng chạm ≥ 44 px, các nút chính nằm trong tầm ngón cái, bàn phím số cho ô nhập số.
- **U8 Nhắc nhở thông minh:** nhắc ghi bữa hoặc buổi tập theo thói quen của chính người dùng. Không spam, tắt được từng loại.

## 4. Theo dõi theo thời gian (T)
- **T1 Cân nặng xu hướng:** hiển thị **đường trung bình trượt** (EMA ~ 7–10 ngày) bên cạnh số đo hằng ngày, vì cân nặng dao động ±0,5–1,5 kg/ngày do nước và muối. Mọi nhận xét về tiến độ dựa trên xu hướng, không dựa trên số đo của một ngày.
- **T2 TDEE thích nghi:** sau ≥ 14 ngày có dữ liệu, ước tính lại TDEE thực tế từ calo nạp vào và xu hướng cân nặng (cách MacroFactor làm). Khi lệch thì gợi ý chỉnh mục tiêu calo.
- **T3 Đủ loại biểu đồ:** cân nặng/vòng đo, calo nạp vào so với mục tiêu, macro theo tuần, tổng khối lượng tập (sets × reps × kg) theo nhóm cơ, PR theo thời gian, chuỗi ngày (streak), mức tuân thủ (% ngày đạt mục tiêu).
- **T4 Khoảng thời gian:** xem theo 7 ngày, 30 ngày, 90 ngày, 1 năm và toàn bộ. Ngày không có dữ liệu hiện là **khoảng trống**, không được hiện là 0.
- **T5 Múi giờ:** "ngày" tính theo giờ Việt Nam (UTC+7). Bữa ăn lúc 23:30 không được nhảy sang ngày hôm sau.
- **T6 Xuất dữ liệu:** xuất CSV các log. Người dùng sở hữu dữ liệu của mình.

## 5. Dữ liệu giả lập để demo và test (S)
- **S1 Script sinh dữ liệu:** `scripts/auto/simulate/` dùng **seed cố định** để chạy lại ra đúng cùng một bộ dữ liệu. Chỉ nạp vào profile `dev` hoặc `demo`, **không bao giờ** vào production và không trộn với người dùng thật.
- **S2 Ít nhất 3 nhân vật mẫu, mỗi người 90 ngày:**
  - (a) Nữ 24 tuổi, giảm mỡ, 58 → 54 kg, nhân viên văn phòng, ngân sách thấp.
  - (b) Nam 28 tuổi, tăng cơ, 65 → 69 kg, tập gym 4 buổi/tuần.
  - (c) Nam 40 tuổi, giữ cân, theo dõi sức khoẻ, tuân thủ kém.
- **S3 Giống người thật:**
  - Cân nặng = xu hướng + nhiễu ±0,3–1 kg. Tốc độ giảm ≤ 1% trọng lượng/tuần, tăng ≤ 0,5%/tuần.
  - Có ngày bỏ ghi (10–25%), cuối tuần ăn nhiều hơn, có giai đoạn chững cân.
  - Bài tập tăng tải dần: +2,5 kg hoặc +1 rep khi đạt mục tiêu, có tuần giảm tải.
  - Bữa ăn lấy từ món Việt trong DB, với khẩu phần hợp lý.
- **S4 Dùng để kiểm thử:** dùng chính bộ dữ liệu này để kiểm tra biểu đồ, TDEE thích nghi và báo cáo tuần. Có test khẳng định các con số tính ra đúng.

## 6. Công thức & khuyến nghị (N)
- **N1 BMR:** dùng công thức Mifflin-St Jeor. TDEE = BMR × hệ số vận động (1,2 / 1,375 / 1,55 / 1,725 / 1,9).
- **N2 Mục tiêu an toàn:**
  - Thâm hụt calo mặc định là 10–25% TDEE, tốc độ giảm 0,5–1% trọng lượng/tuần.
  - Calo mục tiêu **không bao giờ** dưới ~1.200 kcal (nữ) hoặc ~1.500 kcal (nam) và không dưới BMR, trừ khi có ghi chú cần bác sĩ theo dõi.
  - Dư calo khi tăng cơ là 5–10%.
- **N3 Đạm:** 1,6–2,2 g/kg khi tăng cơ hoặc giảm mỡ, 1,0–1,2 g/kg khi giữ cân. Chất béo ≥ 20% năng lượng, phần còn lại là carb. Chất xơ 25–30 g/ngày.
- **N4 Giới hạn sức khoẻ:** natri < 2.000 mg/ngày (~5 g muối) và đường tự do < 10% năng lượng, theo khuyến nghị của WHO. Vượt ngưỡng thì cảnh báo nhẹ nhàng.
- **N5 Calo khi tập:** tính theo MET × cân nặng × thời gian. Khi cộng vào ngân sách calo thì chỉ cộng **khoảng 50%** để bù sai số ước tính (hoặc để người dùng chọn).
- **N6 Không có số thần kỳ:** mọi con số khuyến nghị phải có nút "Vì sao?" giải thích công thức (minh bạch AI, đúng PRODUCT.md).

## 7. An toàn & đạo đức (H)
- **H1 Hỏi đối tượng đặc biệt khi onboarding:** dưới 18 tuổi, mang thai/cho con bú, bệnh mạn tính. Nếu có thì không đặt thâm hụt calo, chỉ gợi ý giữ cân và khuyên hỏi bác sĩ.
- **H2 Ngôn ngữ tích cực:** không dùng ngôn từ chê bai hay "phạt" khi ăn vượt. Không hiển thị màu đỏ báo động vì ăn nhiều hơn một ngày.
- **H3 Chặn mục tiêu cực đoan:** không cho đặt cân nặng mục tiêu với BMI < 18,5. Phát hiện ghi chép bất thường kéo dài (rất ít calo nhiều ngày liền) thì nhẹ nhàng gợi ý nghỉ ngơi và tìm hỗ trợ.
- **H4 Tuyên bố miễn trừ:** app không thay thế tư vấn y tế. Hiển thị ở onboarding và các màn khuyến nghị.
- **H5 Quyền riêng tư:** dữ liệu sức khoẻ không gửi cho bên thứ ba ngoài dịch vụ AI đã công bố. Người dùng xoá được tài khoản cùng toàn bộ dữ liệu.

## 8. Trải nghiệm & hiệu năng (X)
- **X1 Trạng thái màn hình:** mọi màn đều có loading (skeleton), trạng thái rỗng có hướng dẫn bước tiếp theo, và trạng thái lỗi có nút thử lại.
- **X2 Tốc độ:** LCP < 2,5 s trên 4G. Thao tác log phản hồi < 100 ms (optimistic UI).
- **X3 Định dạng Việt Nam:** số `1.234,5`, ngày `dd/MM/yyyy`, tiền `125.000 ₫`, tuần bắt đầu từ thứ Hai.
- **X4 Accessibility:** đạt WCAG 2.1 AA, điều hướng được bằng bàn phím, có nhãn cho trình đọc màn hình, không truyền tải thông tin chỉ bằng màu.
- **X5 Nhất quán:** dùng chung một bộ component, khoảng cách và kiểu chữ; nút chính luôn dùng màu `#D4FF00`.
