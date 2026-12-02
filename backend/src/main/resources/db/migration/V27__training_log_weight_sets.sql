-- GYM-01: ghi mức tạ khi tập ở phòng gym.
-- weight_kg: mức tạ nặng nhất đã dùng trong bài (kg, NULL = tập trọng lượng cơ thể / không ghi).
-- set_details: chi tiết từng hiệp dạng JSON, VD [{"set":1,"reps":10,"kg":20},{"set":2,"reps":8,"kg":22.5}].
-- Chỉ thêm cột, không đổi/xoá dữ liệu cũ.
ALTER TABLE public.daily_training_logs ADD COLUMN IF NOT EXISTS weight_kg double precision;
ALTER TABLE public.daily_training_logs ADD COLUMN IF NOT EXISTS set_details TEXT;
