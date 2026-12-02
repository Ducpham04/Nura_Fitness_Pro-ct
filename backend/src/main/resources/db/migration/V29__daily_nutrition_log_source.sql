-- QA-20: ghi bữa ăn không cần AI. Đánh dấu nguồn của từng dòng log dinh dưỡng để Tổng quan
-- cộng đúng: bữa tick "đã ăn" trong thực đơn (PLAN) đã được tính từ thực đơn nên không cộng lại,
-- còn bữa ghi tay (MANUAL) và bữa ghi qua AI (AI_SCAN, AI_TEXT) thì cộng thêm.
-- Chỉ thêm cột cho phép NULL (dòng cũ = không rõ nguồn), không đổi/xoá dữ liệu cũ.
ALTER TABLE public.daily_nutrition_logs ADD COLUMN IF NOT EXISTS source VARCHAR(20);
