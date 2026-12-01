# A03 · Audit dữ liệu & luồng thao tác (agent data, 01/12/2026)

**Phạm vi và giới hạn:** đây là audit **đọc code**. Chưa chạy thử các luồng thật vì backend không build được trong cloud (proxy chặn Maven Central, xem Q01). Các lỗi về luồng (DATA-04, 05, 07, 11) đã được xác nhận bằng cách đọc đường đi của dữ liệu, chưa tái hiện trên trình duyệt. Agent QA hoặc Đức nên chạy lại khi có backend local.

Các phần đã rà: `frontend/src` (lưu dữ liệu, ngày, validate, số giả), backend Spring Boot (công thức, ngày, validate, streak/điểm), `ai-service` (`analyzer.py`, `integrated_planner.py`), seed Flyway `V2__seed_master_data.sql`.

Ba công thức nền **đúng ở cả 3 tầng (FE/BE/AI)**: BMR Mifflin-St Jeor, hệ số vận động 1,2–1,9 và BMI. Lỗi nằm ở chỗ áp mục tiêu, macro, ngày và luồng lưu dữ liệu.

Các mục DATA-01, 03, 09, 15, 18, 20 thuộc phạm vi D04 (công thức & an toàn). DATA-10 trùng ý T5 của D05. Khi làm A05 thì gộp lại, không làm hai lần.

## P0 (mất dữ liệu, sai người dùng hoặc sai mục tiêu an toàn)

| Mã | Chỗ lỗi | Vấn đề | Ví dụ | Tiêu chuẩn |
|---|---|---|---|---|
| DATA-01 | `SmartMealPlanService.java:638`, `SmartMealPlanTransactionService.java:274` | Kế hoạch ăn lấy `recommendedCalories` làm mục tiêu. Nhưng giá trị này chỉ là **TDEE** (`UserBodyProfileServiceImpl:90`), chưa trừ/cộng theo mục tiêu và không có sàn calo. | Nữ 60 kg, 160 cm, 30 tuổi, chọn ít vận động, giảm cân → BMR 1.289 × 1,2 = 1.547 kcal, không có thâm hụt (Tổng quan và AI báo 1.200). Ca nguy hiểm hơn: nữ 40 kg, 150 cm, 60 tuổi → BMR 876,5 × 1,2 ≈ 1.052 kcal, **dưới sàn 1.200** mà thực đơn vẫn dùng. | N2 |
| DATA-04 | `AIFoodScanner.tsx:393-415` | "Log bữa này" gọi `fetch` thô: không gửi token, gửi header `userId` mặc định là `'1'` khi chưa có user. Khi lỗi thì im lặng. Ngày lấy theo UTC. | Phiên hết hạn → 401 → bữa ăn không được lưu và người dùng không được báo. | "Dữ liệu thực tế", T5, X1 |
| DATA-05 | `Onboarding.tsx:184-210`, `ProfileEditPage.tsx:85-101` | `apiClient` không ném lỗi mà trả `{success:false}`/`null`. Hai trang này bỏ qua kết quả trả về, vẫn chuyển trang hoặc báo "Đã cập nhật hồ sơ". Onboarding còn lưu `bodyFat: 0, muscleMass: 0` như số thật. | Mất mạng khi bấm hoàn tất onboarding → hồ sơ không được lưu nhưng app vẫn sang trang đánh giá. | X1 |
| DATA-11 | `DailyTrainingLogServiceImpl.java:250,312` | Log buổi tập upsert theo (plan, dayNumber, exercise) và ghi đè `trainingDate` thành hôm nay. | Tập lại "Ngày 1" ở tuần 2 → log tuần 1 bị ghi đè, biểu đồ tuần trước mất buổi đó. | "Dữ liệu thực tế" (mất log) |

## P1 (sai dữ liệu)

| Mã | Chỗ lỗi | Vấn đề | Tiêu chuẩn |
|---|---|---|---|
| DATA-02 | `V2__seed_master_data.sql` | Cả 300 thực phẩm là dữ liệu tổng hợp ("Herb Apple 0", "Sour Mushroom VN 1", "Fresh Avocado 2" 786 kcal/100 g), giá `NULL`, natri phi lý (táo 437 mg/100 g). Quy tắc 4-4-9 thì không lệch quá 10% món nào. Vì giá NULL nên ràng buộc ngân sách của thực đơn vô tác dụng. Gộp vào D01, làm tiếp trên PR #7 (D00). | F1, F3, F6, F7, R4 |
| DATA-03 | `bodyMetrics.ts:98`, `ai-service/app/core/analyzer.py:145`, `DashboardServiceImpl.java:1277` | Đạm khi giảm mỡ là 2,4 g/kg **tổng** cân nặng; khi giữ cân là 1,6 g/kg. VD: người 150 kg giảm mỡ → 360 g đạm/ngày (~58% năng lượng). `analyzer.py:168-176` có nhánh `if carb < 0` không bao giờ chạy, nên macro có thể vượt mục tiêu. | N3 |
| DATA-06 | `ProfileEditPage.tsx:76,150`, `BodyCheckInModal.tsx:35-38`, `Onboarding.tsx:318-320`, BE (không có `@Min/@Max` nào) | Validate thiếu hoặc sai. ProfileEdit chỉ kiểm tra rỗng (0 kg, 1000 kg đều lưu được). Check-in cho 20–400 kg, vòng eo và % mỡ không giới hạn. Onboarding lại giới hạn picker 30–150 kg, nên người trên 150 kg không nhập được cân thật. Backend nhận mọi giá trị. | N1, H3 |
| DATA-07 | `TrainingView.tsx:245,491` | Đọc token từ `localStorage 'token'/'authToken'`, trong khi app lưu ở `'accessToken'`, nên "tạo lại kế hoạch cá nhân hoá" luôn bị 401 và lỗi bị nuốt. | X1 |
| DATA-08 | `Onboarding.tsx:184`, `UserBodyProfileServiceImpl.java:127` | Mức vận động bị mất: FE chỉ gửi `experienceLevel`, BE map `beginner` → `sedentary`. Người chọn "vận động nhẹ" bị tính TDEE ×1,2 thay vì ×1,375 (thấp ~13%). | N1 |
| DATA-09 | `bodyMetrics.ts:resolveDir`, `DashboardServiceImpl:1248`, `AIGatewayServiceImpl:258`, `analyzer.py` | Ba tầng xử lý mục tiêu khác nhau. "Strength": FE +300, AI +250, Dashboard +0. "Endurance": FE 0, BE/AI +200. Chuỗi chứa "weight" bị coi là giảm cân, nên "Gain Weight" → −500 kcal. | N2, N3 |
| DATA-10 | FE: `TrainingView.tsx:116,1649`, `userService.ts:307,372`, `trainingService.ts:240`, `MealViewEnhanced.tsx:309`, `LogbookPage.tsx:71`; BE: mọi `LocalDate.now()` không truyền zone (`DailyNutritionLogController:51`, `DailyTrainingLogServiceImpl:291,312`, `LogLimitService:62`, `DashboardServiceImpl`, `UserServiceImpl`, `LeaderboardServiceImpl`) | "Hôm nay" tính theo UTC hoặc giờ máy chủ. Từ 00:00 đến 07:00 giờ VN, bữa ăn và buổi tập bị ghi vào hôm qua, và hạn mức log reset lúc 07:00. | T5 |
| DATA-12 | `UserServiceImpl.java:571-590`, `LeaderboardServiceImpl ~155` | Streak bị ngắt khi có 2 challenge hoàn thành cùng ngày. VD: 2 hôm nay + 1 hôm qua → streak 1 (đúng là 2). | "Dữ liệu thực tế" |
| DATA-13 | `UserChallengeImp.java:418-434` | Cộng điểm kiểu đọc-sửa-ghi, không khoá. Hai lần nộp đồng thời có thể cùng được cộng điểm, hoặc ghi đè lần trừ điểm đổi quà. | — |
| DATA-14 | `ChallengesView.tsx:332-350` | API lỗi hoặc rỗng → hiện challenge giả ("100 Hít đất", 342 người, `joined: true`, 500 điểm) và cộng vào "Điểm có thể giành". | "Dữ liệu thực tế" |
| DATA-15 | `ai-service/.../integrated_planner.py:88-95,281-292` | Calo tập dùng 4,5–7 kcal/phút cố định, không theo cân nặng (BE thì dùng MET × kg × giờ). Ngày tập cộng calo vào mục tiêu nhưng macro không cộng theo, nên tổng macro ≠ mục tiêu. | N5 |
| DATA-16 | `UserServiceImpl.java:649` | Tóm tắt hoạt động là số giả: mỗi chi tiết kế hoạch tính 30 phút và 200 kcal, dù chưa tập. | "Dữ liệu thực tế" |
| DATA-17 | `DailyTrainingLogController:192`, `DailyNutritionLogController:54` | Calo/macro do client gửi được lưu nguyên, không validate (99.999 kcal, số âm đều được). Hạn mức bị trừ trước khi validate. | — |

## P2

| Mã | Chỗ lỗi | Vấn đề | Tiêu chuẩn |
|---|---|---|---|
| DATA-18 | `bodyMetrics.ts:5,83`, `HomePage.tsx:270` | `ACTIVITY_FACTOR` không nhận `extra/very_active/lightly_active` (mặc định 1,55; BE mặc định 1,2). Giới tính chỉ nhận `'male'`. HomePage không `.toLowerCase()` mức vận động. | N1 |
| DATA-19 | `MealViewEnhanced.tsx:168,209`, `AdminPanel.tsx`, `ProfilePage.tsx:89-105`, `AnalyticsView.tsx`/`TrendChart.tsx`/`GoalTimelineChart.tsx` | Giá tiền dùng `toLocaleString()` không truyền `'vi-VN'`. Avatar chỉ lưu base64 trong localStorage. Còn component chết chứa số giả (24 buổi tập, streak 7), chưa dùng nhưng dễ bị dùng lại. | X3 |
| DATA-20 | `SmartMealPlanService.java:643-645`, `WorkoutWeekGenerationService.java:203` | Sàn macro (80 g đạm / 40 g béo / 120 g carb) đẩy tổng vượt mục tiêu (80 kg, 1.300 kcal → 1.416). Calo kế hoạch tập tính với cân nặng `null`, nên ai cũng là 70 kg. | N3, N5 |

Ghi chú: `Math.random()` ở `MealViewEnhanced.tsx:44` và `LogbookPage.tsx:70` chỉ dùng làm React key dự phòng, không dùng để xoá/sửa, nên không xếp thành lỗi riêng. `HomePage.tsx:92` là hiệu ứng pháo giấy.
