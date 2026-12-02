-- V31__dish_recipe_and_quantity.sql
-- Chuyển nguyên nội dung V26__dish_recipe_and_quantity.sql của PR #7 (commit 80ffc15) sang auto/dev
-- với số phiên bản mới (auto/dev đã có V26 khác) — xem QUESTIONS Q07 (D00).
-- Dùng ADD COLUMN IF NOT EXISTS nên chạy được cả khi DB đã chạy migration cũ của PR #7.
--
-- (Tiêu đề gốc ở PR #7: V26__dish_recipe_and_quantity.sql)
-- Them du lieu cong thuc nau + khoi luong cho mon an (truoc day catalog chi co ten + anh + role).
-- Tat ca nullable -> khong anh huong du lieu/luong AI hien co; chi bo sung dan khi co du lieu.

-- Mon an: khoi luong 1 khau phan (gram) + cong thuc nau (luu JSON array cac buoc, dang TEXT).
ALTER TABLE dishes ADD COLUMN IF NOT EXISTS serving_weight_g INTEGER;
ALTER TABLE dishes ADD COLUMN IF NOT EXISTS recipe_steps TEXT;

-- Nguyen lieu cua mon: khoi luong tham chieu cho 1 khau phan (gram) de hien thi cong thuc.
-- Nullable; luong tinh calo per-user cua AI (PersonalizedMealItem.quantity_grams) khong doi.
ALTER TABLE dish_ingredients ADD COLUMN IF NOT EXISTS quantity_grams NUMERIC(10,2);
