package com.example.fitchallenge.user;

import com.example.fitchallenge.service.AccountErasureService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * DEC-02: xoá vĩnh viễn tài khoản — xoá đủ bảng, giữ + ẩn danh thanh toán, xác nhận bắt buộc.
 */
class AccountErasureServiceTest {

    private static final long UID = 42L;

    private JdbcTemplate jdbc;
    private AccountErasureService service;

    @BeforeEach
    void setUp() {
        jdbc = mock(JdbcTemplate.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        when(encoder.encode(anyString())).thenReturn("$2a$10$hashed-random");
        service = new AccountErasureService(jdbc, encoder);
    }

    private void givenUser(String email, String role) {
        Map<String, Object> row = new HashMap<>();
        row.put("email", email);
        row.put("role_name", role);
        when(jdbc.queryForList(anyString(), eq(UID))).thenReturn(List.of(row));
    }

    /** Mọi câu SQL ghi (update/delete) đã chạy, theo thứ tự. */
    private List<String> executedSql() {
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbc, atLeast(0)).update(sql.capture(), any(Object[].class));
        return sql.getAllValues();
    }

    @Test
    void xoaDuMoiBangCoDuLieuCaNhan_vaChiAnDanhThanhToan() {
        givenUser("an@viway.test", "USER");

        service.eraseAccount(UID, "XOÁ");

        List<String> sqls = executedSql();
        for (String table : AccountErasureService.DELETED_TABLES) {
            assertTrue(sqls.stream().anyMatch(s -> s.startsWith("DELETE FROM " + table + " ")),
                    "Chưa xoá bảng " + table);
        }
        // Bảng con của thực đơn cũng phải xoá
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("DELETE FROM personalized_meal_items ")));
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("DELETE FROM personalized_meal_details ")));

        // Báo cáo của người khác về bài của người này: chỉ bỏ liên kết, không xoá
        assertTrue(sqls.stream().anyMatch(s -> s.equals("DELETE FROM reports WHERE user_id = ?")));
        assertTrue(sqls.stream().noneMatch(s -> s.startsWith("DELETE FROM reports") && s.contains("user_challenge_id")));
        // Kế hoạch tập riêng (gắn qua tiêu đề, không có cột user_id)
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("DELETE FROM training_plans ")
                && s.contains("'" + AccountErasureService.OWN_PLAN_TITLE_PREFIX + "'")));
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("DELETE FROM training_plan_details ")));

        // Thanh toán: KHÔNG bao giờ bị xoá
        assertTrue(sqls.stream().noneMatch(s -> s.startsWith("DELETE FROM payment_requests")));
        assertTrue(sqls.stream().noneMatch(s -> s.startsWith("DELETE FROM transactions")));
        assertTrue(sqls.stream().noneMatch(s -> s.startsWith("DELETE FROM users")));
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("UPDATE payment_requests SET note = NULL, processed_note")));
        assertTrue(sqls.stream().anyMatch(s -> s.startsWith("UPDATE ai_token_log SET user_id = NULL")));

        // Câu cuối: dòng users bị ẩn danh (email/tên/ảnh/mã giới thiệu)
        String last = sqls.get(sqls.size() - 1);
        assertTrue(last.startsWith("UPDATE users SET email = ?"), last);
        assertTrue(last.contains("full_name = ?") && last.contains("link_image = NULL")
                && last.contains("referral_code = ?") && last.contains("is_active = 'inactive'"));
        ArgumentCaptor<Object[]> args = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).update(eq(last), args.capture());
        Object[] a = args.getValue();
        assertEquals("deleted-42@deleted.viway.invalid", a[0]);
        assertEquals("Tài khoản đã xoá", a[2]);
        assertEquals("$2a$10$hashed-random", a[3]);
        assertTrue(((String) a[4]).matches("DEL[0-9A-F]{9}"), String.valueOf(a[4]));
        assertEquals(UID, a[5]);
        assertFalse(Arrays.asList(a).contains("an@viway.test"));
    }

    @Test
    void bangConXoaTruocBangCha() {
        givenUser("an@viway.test", "USER");
        service.eraseAccount(UID, "XOÁ");
        List<String> sqls = executedSql();

        assertBefore(sqls, "UPDATE reports SET user_challenge_id", "DELETE FROM user_challenges ");
        assertBefore(sqls, "UPDATE reports SET ai_evaluation_log_id", "DELETE FROM ai_evaluation_logs ");
        assertBefore(sqls, "DELETE FROM daily_training_logs ", "DELETE FROM training_plans ");
        assertBefore(sqls, "DELETE FROM user_training ", "DELETE FROM training_plans ");
        assertBefore(sqls, "DELETE FROM training_plan_details ", "DELETE FROM training_plans ");
        assertBefore(sqls, "DELETE FROM reports ", "DELETE FROM ai_evaluation_logs ");
        assertBefore(sqls, "DELETE FROM ai_evaluation_logs ", "DELETE FROM user_challenges ");
        assertBefore(sqls, "DELETE FROM ai_model_events ", "DELETE FROM user_challenges ");
        assertBefore(sqls, "DELETE FROM personalized_meal_items ", "DELETE FROM personalized_meal_details ");
        assertBefore(sqls, "DELETE FROM personalized_meal_details ", "DELETE FROM personalized_nutrition_plans ");
        assertBefore(sqls, "DELETE FROM budget_tracking ", "DELETE FROM personalized_nutrition_plans ");
        assertBefore(sqls, "UPDATE plan_version_history SET parent_version_id", "DELETE FROM plan_version_history ");
    }

    @Test
    void moiThamSoCuaCauSqlDeuLaUserId() {
        givenUser("an@viway.test", "USER");
        service.eraseAccount(UID, "XOÁ");
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> args = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc, atLeastOnce()).update(sql.capture(), args.capture());
        for (int i = 0; i < sql.getAllValues().size(); i++) {
            String s = sql.getAllValues().get(i);
            if (s.startsWith("UPDATE users SET email")) continue;
            long placeholders = s.chars().filter(ch -> ch == '?').count();
            Object[] a = args.getAllValues().get(i);
            assertEquals(placeholders, a.length, "Số tham số lệch ở: " + s);
            for (Object o : a) assertEquals(UID, o, s);
        }
    }

    @Test
    void xacNhanSai_khongXoaGi() {
        givenUser("an@viway.test", "USER");
        for (String bad : new String[]{null, "", "  ", "xoá đi", "khác@viway.test", "OK"}) {
            assertThrows(IllegalArgumentException.class, () -> service.eraseAccount(UID, bad), String.valueOf(bad));
        }
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test
    void chapNhanXoaHoacEmail() {
        givenUser("An@Viway.test", "USER");
        for (String ok : new String[]{"XOÁ", "xoá", " XÓA ", "xoa", "an@viway.test", "XOÁ"}) {
            assertDoesNotThrow(() -> service.eraseAccount(UID, ok), ok);
        }
    }

    @Test
    void taiKhoanQuanTri_khongTuXoaDuoc() {
        givenUser("admin@viway.test", "ADMIN");
        assertThrows(IllegalStateException.class, () -> service.eraseAccount(UID, "XOÁ"));
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test
    void khongCoTaiKhoan() {
        when(jdbc.queryForList(anyString(), eq(UID))).thenReturn(List.of());
        assertThrows(IllegalStateException.class, () -> service.eraseAccount(UID, "XOÁ"));
    }

    /**
     * Chống quên bảng: mọi bảng trong migration có cột user_id phải nằm trong danh sách xoá
     * hoặc danh sách giữ. Thêm bảng mới mà quên cập nhật AccountErasureService thì test này đỏ.
     */
    @Test
    void moiBangCoUserIdTrongMigrationDeuDuocXuLy() throws IOException {
        Path dir = Paths.get("src/main/resources/db/migration");
        assertTrue(Files.isDirectory(dir), "Không thấy thư mục migration");
        Set<String> tablesWithUserId = new TreeSet<>();
        Pattern create = Pattern.compile(
                "CREATE TABLE (?:IF NOT EXISTS )?(?:public\\.)?(\\w+)\\s*\\((.*?)\\n\\);",
                Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
        Pattern addCol = Pattern.compile(
                "ALTER TABLE (?:ONLY )?(?:public\\.)?(\\w+)[^;]*?ADD COLUMN (?:IF NOT EXISTS )?user_id\\b",
                Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
        try (Stream<Path> files = Files.list(dir)) {
            for (Path f : files.filter(p -> p.toString().endsWith(".sql")).toList()) {
                String sql = Files.readString(f, StandardCharsets.UTF_8);
                Matcher m = create.matcher(sql);
                while (m.find()) {
                    if (Pattern.compile("(^|[\\s(,])user_id\\s", Pattern.CASE_INSENSITIVE).matcher(m.group(2)).find()) {
                        tablesWithUserId.add(m.group(1).toLowerCase(Locale.ROOT));
                    }
                }
                Matcher a = addCol.matcher(sql);
                while (a.find()) tablesWithUserId.add(a.group(1).toLowerCase(Locale.ROOT));
            }
        }
        assertTrue(tablesWithUserId.contains("daily_nutrition_logs"), "Regex đọc migration hỏng: " + tablesWithUserId);
        Set<String> handled = new HashSet<>(AccountErasureService.DELETED_TABLES);
        handled.addAll(AccountErasureService.KEPT_TABLES);
        Set<String> missing = new TreeSet<>(tablesWithUserId);
        missing.removeAll(handled);
        assertTrue(missing.isEmpty(), "Bảng có user_id chưa được xử lý khi xoá tài khoản: " + missing);
    }

    /** Tiêu đề kế hoạch tập riêng phải khớp chỗ tạo kế hoạch, nếu không bước xoá kế hoạch sẽ trượt im lặng. */
    @Test
    void tieuDeKeHoachRiengKhopNoiTao() throws IOException {
        String src = Files.readString(Paths.get(
                "src/main/java/com/example/fitchallenge/service/impl/AIGatewayServiceImpl.java"), StandardCharsets.UTF_8);
        assertTrue(src.contains("\"" + AccountErasureService.OWN_PLAN_TITLE_PREFIX + "\" + userId"),
                "Đổi tiêu đề kế hoạch tập riêng thì phải sửa AccountErasureService.OWN_PLAN_TITLE_PREFIX");
    }

    private static void assertBefore(List<String> sqls, String first, String then) {
        int i = indexOf(sqls, first), j = indexOf(sqls, then);
        assertTrue(i >= 0 && j >= 0 && i < j, "'" + first + "' phải chạy trước '" + then + "'");
    }

    private static int indexOf(List<String> sqls, String prefix) {
        for (int i = 0; i < sqls.size(); i++) if (sqls.get(i).startsWith(prefix)) return i;
        return -1;
    }
}
