-- STD-01 (H1): đối tượng cần thận trọng khi đặt mục tiêu calo.
-- Người dùng tự khai ở onboarding; true thì Viway chỉ tính mức giữ cân (không thâm hụt)
-- và khuyên hỏi bác sĩ. Dưới 18 tuổi suy ra từ cột age, không cần cột riêng.
-- Chỉ thêm cột với mặc định FALSE, không đổi/xoá dữ liệu cũ.
ALTER TABLE public.user_body_profile ADD COLUMN IF NOT EXISTS pregnant_or_breastfeeding BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.user_body_profile ADD COLUMN IF NOT EXISTS chronic_condition BOOLEAN NOT NULL DEFAULT FALSE;
