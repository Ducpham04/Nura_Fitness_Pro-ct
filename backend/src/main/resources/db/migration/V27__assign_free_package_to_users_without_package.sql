-- V27: User chưa gán gói (ai_package_id NULL — mọi tài khoản đăng ký trước khi đăng ký mới tự gán FREE)
-- → gán gói FREE. GIỮ NGUYÊN ai_quota hiện tại để không ai bị giảm lượt đang có.
-- Lý do: nhiều service xử lý "không có gói" bằng hằng số riêng thay vì giới hạn của gói FREE
-- (vd giới hạn log tập 3/ngày trong khi FREE không giới hạn → lỗi 429 từ bài thứ 4).
UPDATE users
SET ai_package_id = (SELECT id FROM ai_packages WHERE code = 'FREE' LIMIT 1)
WHERE ai_package_id IS NULL
  AND EXISTS (SELECT 1 FROM ai_packages WHERE code = 'FREE');
