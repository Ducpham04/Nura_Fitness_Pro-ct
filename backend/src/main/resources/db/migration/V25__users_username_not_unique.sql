-- QA-06: bỏ ràng buộc UNIQUE trên users.username.
-- Lý do: khi đăng ký, username = họ tên (tên hiển thị ở bảng xếp hạng, thử thách...).
-- Hai người trùng họ tên (rất phổ biến: "Nguyễn Văn An") thì người sau bị lỗi SQL 23505 → HTTP 500.
-- Định danh tài khoản là email (vẫn UNIQUE). Không xoá hay sửa dữ liệu nào, chỉ bỏ ràng buộc.
-- Tên ràng buộc có thể khác giữa các DB (baseline sinh bởi Hibernate), nên tìm theo cột thay vì theo tên.
DO $$
DECLARE
    con RECORD;
BEGIN
    FOR con IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attname = 'username'
        WHERE n.nspname = current_schema()
          AND t.relname = 'users'
          AND c.contype = 'u'
          AND c.conkey = ARRAY[a.attnum]::smallint[]
    LOOP
        EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', con.conname);
    END LOOP;
END $$;

-- Giữ tra cứu/tìm kiếm theo username nhanh như trước (index thường, không unique).
CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
