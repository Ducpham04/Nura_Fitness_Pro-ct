# A04 · Đối chiếu tiêu chuẩn (gap analysis)

Agent data, 01/12/2026. Chấm nhánh `auto/dev` ở commit `4f719c4`, có migration V1…V24. Cách làm: **đọc code**, không chạy app vì backend chưa build được trong cloud (Q01). PR #7 chưa merge nên **không tính điểm** cho nó, chỉ ghi nó sẽ cải thiện mục nào.

Mức chấm: **Đạt** · **Một phần** · **Chưa có**. Đường dẫn FE tính từ `frontend/src`, BE tính từ `backend/src/main/java/com/example/fitchallenge`.

**Tổng hợp:** có 1 mục Đạt (F2), 26 mục Một phần và 21 mục Chưa có, trên tổng 48 mục. Ba công thức nền (BMR, hệ số vận động, BMI) đã đúng, nhưng dữ liệu đầu vào và cách áp mục tiêu còn sai. Các chỗ yếu nhất là dữ liệu thực phẩm/món (F, R), tiện lợi khi ghi nhật ký (U), theo dõi theo thời gian (T), dữ liệu giả lập (S) và an toàn khi onboarding (H1, H3).

## 1. Dữ liệu thực phẩm (F)
| Mã | Mức | Bằng chứng |
|---|---|---|
| F1 | Chưa có | Bảng `foods` không có cột `data_source`/`verified` (`V1__baseline_schema.sql:446-470`). UI không có nhãn "ước tính". |
| F2 | Đạt | Lưu theo cột `*_per_100g` (V1:449-465). Riêng tên cột natri là `sodium_per_100mg` (V1:464), dễ hiểu sai đơn vị. |
| F3 | Một phần | Đủ bộ tối thiểu kcal/P/C/F/xơ/đường/natri. Thiếu béo bão hoà, Ca, Fe, K, vitamin C (`entity/Food.java`). Giá trị trong seed là dữ liệu tổng hợp (DATA-02). |
| F4 | Một phần | Tính lại 300 dòng V2: không dòng nào lệch quá 10%. Nhưng code không có bước kiểm tra nào bắt lỗi này. |
| F5 | Một phần | `serving_unit` chỉ có GRAM/PIECE (V1:469), `grams_per_piece` NULL ở cả 300 dòng. Không có bát, muỗng, ly. |
| F6 | Một phần | Có cột `prep_state` RAW/COOKED và `cooking_method` (V1:461,467-468). Danh mục seeder tách "Gạo tẻ" 360 kcal với "Cơm trắng chín" 130 kcal (`DataSeederServiceImpl.java:1434,1436`), nhưng danh mục này chỉ nạp qua seeder admin; seed Flyway V2 gắn `prep_state` tuỳ ý cho món tổng hợp (VD "Fresh Avocado 2" là COOKED). |
| F7 | Chưa có | `FoodRepository` không có truy vấn tìm kiếm. Không có cột tên không dấu hay tên gọi khác. Truy vấn LIKE duy nhất (kho đồ, `UserInventoryRepository.java:128`) không bỏ dấu. |
| F8 | Một phần | Có bảng `food_allergens` (V1:435, 96 dòng ở V2) nhưng chỉ được map trong entity (`Food.java:112-119`), **không dùng khi lọc**. Lọc dị ứng là so chuỗi `medical_history` tự do với **tên** món/thực phẩm (`NutritionSafetyResolver.java:28,116`, `SmartMealPlanService.java:173,264`). Không có nhãn chế độ ăn ngoài `is_vegan`, mà `is_vegan` cũng không dùng. PR #7 thêm `AllergenMatcher` mở rộng nhóm dị ứng và xét cả tên nguyên liệu. → STD-02 |

## 2. Món ăn & công thức (R)
| Mã | Mức | Bằng chứng |
|---|---|---|
| R1 | Một phần | Flyway không seed món nào. 23 món chỉ được tạo qua endpoint admin `POST /api/admin/data-seeder/import-all` (`DataSeederServiceImpl.java:1547+`). PR #7 nâng lên 62 món, vẫn qua seeder. |
| R2 | Một phần | Dinh dưỡng món tính từ nguyên liệu bằng bộ giải Java (`SmartMealPlanService.java:364-431`). `dish_ingredients` không có cột gram, không có hao hụt khi nấu/dầu hấp thụ. PR #7 thêm `quantity_grams` (V26). |
| R3 | Chưa có | `Dish.java` chỉ có tên, ảnh, vai trò, bữa, active. PR #7 thêm `recipe_steps`, `serving_weight_g`; vẫn thiếu thời gian, độ khó, dụng cụ, đổi số khẩu phần. |
| R4 | Một phần | Thực đơn cộng tiền từ `average_market_price_vnd` (`SmartMealPlanService.java:99-144`), nhưng giá V2 là NULL, không có giá/khẩu phần món và không ghi thời điểm giá. |
| R5 | Chưa có | Không có nhãn tiện lợi trong schema hay code. |
| R6 | Một phần | `swapMealDish` đổi sang món cùng vai trò và giải lại gram theo mục tiêu bữa (`SmartMealPlanService.java:150-222`), nhưng không đưa ra 2–3 lựa chọn ±10% cho người dùng. |

## 3. Ghi nhật ký & tiện lợi (U)
| Mã | Mức | Bằng chứng |
|---|---|---|
| U1 | Chưa có | Không có danh sách gần đây/yêu thích/chép bữa hôm qua. Gói miễn phí chỉ được ghi 3 lần dinh dưỡng/ngày (`LogLimitService` dòng 37-49) → Q03. |
| U2 | Chưa có | Không có ô nhập tay kcal/macro; chỉ có ghi món ngoài thực đơn bằng câu chữ qua AI (`MealViewEnhanced.tsx:496-520`). |
| U3 | Chưa có | `DailyNutritionLogController` chỉ có POST và GET, không có sửa/xoá, không nhận ngày nên không ghi bù được. Không có undo. → STD-07 |
| U4 | Một phần | Có 3 thanh macro (`HomePage.tsx:571-583`). Calo là thanh "đã nạp/mục tiêu", không phải vòng "còn lại". Nước uống có ở API (`userService.ts:422`) nhưng không hiển thị. |
| U5 | Một phần | Có đồng hồ nghỉ tự chạy (`TrainingView.tsx:543-554`). RPE chỉ hỏi một lần cho cả buổi. `DailyTrainingLog` không có trường kg, không tự điền buổi trước, không đánh dấu PR (đã có D07). |
| U6 | Một phần | `public/sw.js` chỉ cache vỏ app và file tĩnh. Không có hàng đợi gửi lại khi mất mạng. |
| U7 | Một phần | Chỉ 2 ô nhập có `inputMode` (`BodyCheckInModal.tsx:132,138`). Có nút 36 px (`LogbookPage.tsx:121`) và vài nút icon < 44 px. |
| U8 | Chưa có | `NotificationService.notifyReminder` không được gọi ở đâu. Không có cài đặt bật/tắt từng loại nhắc. |

## 4. Theo dõi theo thời gian (T)
| Mã | Mức | Bằng chứng |
|---|---|---|
| T1 | Chưa có | Cân nặng là sparkline 8 điểm số thô (`TrainingView.tsx:1643-1679`), không có EMA (D05). |
| T2 | Chưa có | TDEE tĩnh BMR × hệ số (`BodyMetricHistoryServiceImpl.java:86-87`) (D08). |
| T3 | Một phần | Đang hiển thị: calo 7 ngày, sparkline cân nặng, streak dạng số. Các component `TrendChart`, `GoalTimelineChart`, `MacroRadial`, `AdherenceCalendar`, `AnalyticsView`, `DailyGoals` đã viết nhưng không được import ở đâu. Không có khối lượng tập theo nhóm cơ, PR, vòng đo. |
| T4 | Chưa có | Cố định 7 ngày. Ngày thiếu dữ liệu tính là 0 và bị cộng vào trung bình (`TrainingView.tsx:1651-1676`); HomePage nối cả điểm 0 (`HomePage.tsx:189`). → STD-12 |
| T5 | Chưa có | DATA-10. |
| T6 | Chưa có | Xuất CSV chỉ có trong Admin (`AdminPanel.tsx:2659-2668`). |

## 5. Dữ liệu giả lập (S)
| Mã | Mức | Bằng chứng |
|---|---|---|
| S1 | Chưa có | Chưa có `scripts/auto/simulate/`. Seeder dùng `new Random()` không seed (`DataSeederServiceImpl.java:182`), controller không gắn `@Profile` (chỉ chặn bằng quyền ADMIN ở `SecurityConfig.java:128`) nên admin bấm nhầm trên production sẽ tạo người dùng giả. → STD-17 |
| S2 | Chưa có | Chưa có 3 nhân vật mẫu (D03). |
| S3 | Chưa có | Seeder ghi cân nặng và kcal ngẫu nhiên (`DataSeederServiceImpl.java:1099,1739`), không có mô hình xu hướng + nhiễu. |
| S4 | Chưa có | Test hiện có chỉ là `NutritionSafetyResolverTest`, `PersonalizationResolverTest`. |

## 6. Công thức & khuyến nghị (N)
| Mã | Mức | Bằng chứng |
|---|---|---|
| N1 | Một phần | Công thức đúng ở cả 3 tầng (A03), nhưng đầu vào sai: mức vận động bị mất ở onboarding (DATA-08, TDEE thấp ~13%) và FE thiếu biến thể hệ số (DATA-18). ai-service chuyển sang Katch-McArdle khi biết % mỡ (`analyzer.py:271`). |
| N2 | Một phần | Có sàn calo ở Dashboard (`DashboardServiceImpl.java:1253`), FE (`lib/bodyMetrics.ts:93`), AI (`analyzer.py:104-105`); thực đơn thì không (DATA-01). |
| N3 | Một phần | Béo ≥ 20% có ở ai-service (`analyzer.py:173`). Đạm sai (DATA-03). Không có mục tiêu chất xơ ở đâu. → STD-09 |
| N4 | Chưa có | Không có ngưỡng natri/đường tự do hằng ngày, không cảnh báo. → STD-09 |
| N5 | Một phần | Có công thức MET (`CaloriesCalculator.java:51,96,123`). Không cộng ~50% calo tập vào ngân sách. Lỗi phụ: DATA-15, DATA-16. → STD-10 |
| N6 | Một phần | "Vì sao kế hoạch này" chỉ có ở kế hoạch tập (`TrainingView.tsx:1953`). Mục tiêu calo/macro không có nút "Vì sao?". → STD-15 |

## 7. An toàn & đạo đức (H)
| Mã | Mức | Bằng chứng |
|---|---|---|
| H1 | Chưa có | Onboarding chỉ hỏi tuổi, cân nặng, chiều cao, giới tính, mục tiêu, vận động, và gửi cứng `injuryNotes:'none'`, `currentInjuries:'none'` (`Onboarding.tsx:188,193`). Mang thai/bệnh chỉ được nhận nếu nằm trong chữ tự do `medical_history`. → STD-01 |
| H2 | Một phần | Đọc code không thấy màu đỏ báo động khi ăn vượt, nhưng chưa xác minh trên UI thật (Q01); `DailyGoals.tsx:82-98` có lời lẽ tích cực nhưng component này không được dùng. Màu đỏ "vượt" chỉ dùng cho ngân sách tiền (`MealViewEnhanced.tsx:756`). |
| H3 | Chưa có | `goalWeightKg` được lưu không kiểm tra BMI (`HealthProfileServiceImpl.java:67`). Không phát hiện ăn quá ít nhiều ngày liền. → STD-01 |
| H4 | Một phần | Có miễn trừ ở thực đơn (`MealViewEnhanced.tsx:927`), khối cần bác sĩ (`TrainingView.tsx:1938`), TermsPage. Không có ở Onboarding và BodyAssessment. → STD-15 |
| H5 | Một phần | `DELETE /api/user/account` chỉ vô hiệu hoá, giữ dữ liệu (`UserAccountController.java:96-104`). Phần "không gửi bên thứ ba" chưa rà trong lượt này. → STD-04, Q02 |

## 8. Trải nghiệm & hiệu năng (X)
| Mã | Mức | Bằng chứng |
|---|---|---|
| X1 | Một phần | HomePage có skeleton + thử lại (`HomePage.tsx:340-347`). Thiếu ở nhiều chỗ: DATA-04/05/07/14, UX-03/04, cùng STD-03, STD-05. `EmptyState.tsx`, `LoadingState.tsx` có sẵn nhưng không dùng. |
| X2 | Một phần | Route đã lazy (`App.tsx:7-26`), có `manualChunks`. Tick món chờ server mới cập nhật, không phải optimistic UI. |
| X3 | Một phần | Lịch đã bắt đầu từ thứ Hai. Giá tiền thiếu `'vi-VN'` (DATA-19); số thập phân dùng `toFixed` ra dấu chấm "72.5 kg" (`TrainingView.tsx:2399`, `BodyCheckInModal.tsx:95`, `BodyAssessment.tsx:75,137`). → STD-18 |
| X4 | Chưa có | Toàn FE chỉ có 14 `aria-label`; TrainingView 35 nút mà có 2 nhãn. → STD-14 |
| X5 | Một phần | Màu lime trong code là `#CCFF00` (`tailwind.config.js:14`, `index.css:10`), STANDARDS ghi `#D4FF00`. Nút chính ở tab Dinh dưỡng/Tập dùng `bg-teal-600`. Hai giao diện nền tối/nền sáng song song. → STD-13, Q04 |

## Lỗ hổng mới đã thêm vào BACKLOG
STD-01…18 (phần "Sửa lỗi"). Mục nào trùng phạm vi D-xx thì ghi rõ "thuộc Dxx" để A05 gộp, không làm hai lần.
