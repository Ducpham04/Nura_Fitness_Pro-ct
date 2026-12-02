-- DEC-03 (Q03 = b, Đức quyết 02/12/2026): gói miễn phí được ghi dinh dưỡng 6 lần/ngày
-- (đủ 3 bữa chính + 3 bữa phụ), thay cho 3 lần đặt ở V14.
-- Chỉ NÂNG giới hạn: nếu admin đã đặt FREE từ 6 trở lên hoặc không giới hạn (-1) thì giữ nguyên.
-- Không đổi gói khác, không đổi dữ liệu người dùng.
UPDATE ai_packages
SET max_nutrition_log_per_day = 6
WHERE code = 'FREE'
  AND max_nutrition_log_per_day BETWEEN 0 AND 5;
