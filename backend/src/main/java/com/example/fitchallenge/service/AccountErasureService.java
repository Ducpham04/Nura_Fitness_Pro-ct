package com.example.fitchallenge.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * DEC-02 (Q02 = a): người dùng tự xoá vĩnh viễn tài khoản.
 *
 * <p>Xoá mọi dữ liệu cá nhân/sức khoẻ: log tập, log dinh dưỡng, số đo, hồ sơ sức khoẻ,
 * thực đơn và kế hoạch cá nhân, tủ lạnh, thử thách đã tham gia, thông báo, góp ý...
 * Bản ghi thanh toán ({@code payment_requests}, {@code transactions}) được GIỮ để đối soát
 * nhưng chỉ còn trỏ tới một dòng {@code users} đã ẩn danh (không còn tên, email, ảnh,
 * mã giới thiệu; mật khẩu ngẫu nhiên không ai biết) — nên không còn liên kết với người thật.
 * Không hoàn tác được.</p>
 *
 * <p>Dùng SQL trực tiếp, theo thứ tự con → cha, trong 1 giao dịch: lỗi ở bất kỳ bước nào
 * thì không xoá gì cả. Danh sách bảng phải khớp schema — {@code AccountErasureServiceTest}
 * đọc toàn bộ migration và báo lỗi nếu có bảng mới có cột {@code user_id} chưa được xử lý.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountErasureService {

    /** Chữ người dùng phải gõ lại (hoặc gõ lại email). */
    public static final String CONFIRM_WORD = "XOÁ";

    /** Bảng có cột user_id mà dòng của người dùng bị XOÁ HẲN (xoá các bảng con trước, xem {@link #STEPS}). */
    public static final List<String> DELETED_TABLES = List.of(
            "reports", "ai_evaluation_logs", "ai_model_events", "user_challenges",
            "budget_tracking", "personalized_nutrition_plans", "plan_version_history",
            "body_metric_history", "daily_nutrition_logs", "daily_training_logs",
            "health_profile", "information_body_user", "user_body_profile",
            "notifications", "personalized_plan_detail", "reward_redemptions",
            "user_inventory", "user_preferences", "user_training_sessions", "user_training",
            "program_templates", "user_feedback", "password_reset_tokens");

    /** Bảng có cột user_id được GIỮ (thanh toán, thống kê token) — chỉ ẩn danh hoặc giữ trỏ tới dòng users đã ẩn danh. */
    public static final List<String> KEPT_TABLES = List.of("payment_requests", "transactions", "ai_token_log", "users");

    private static final String UC = "(SELECT uc_id FROM user_challenges WHERE user_id = ?)";
    private static final String AEL = "(SELECT ael_id FROM ai_evaluation_logs WHERE user_id = ? OR user_challenge_id IN " + UC + ")";
    private static final String PNP = "(SELECT pnp_id FROM personalized_nutrition_plans WHERE user_id = ?)";
    /** Tiêu đề kế hoạch tập riêng — phải khớp AIGatewayServiceImpl ("AI Neural Protocol - User " + userId). */
    public static final String OWN_PLAN_TITLE_PREFIX = "AI Neural Protocol - User ";
    private static final String OWN_TP = "(SELECT tp_id FROM training_plans WHERE title = '"
            + OWN_PLAN_TITLE_PREFIX + "' || CAST(? AS TEXT))";
    private static final String PMD = "(SELECT pmd_id FROM personalized_meal_details WHERE pnp_id IN " + PNP + ")";

    /** Câu SQL theo đúng thứ tự chạy, kèm số lần cần truyền userId. */
    record Step(String sql, int userIdParams) { }

    static final List<Step> STEPS = List.of(
            // Báo cáo/khiếu nại: của người này hoặc gắn với bài nộp/đánh giá AI của người này
            // Báo cáo/khiếu nại do chính người này gửi → xoá
            new Step("DELETE FROM reports WHERE user_id = ?", 1),
            // Báo cáo của NGƯỜI KHÁC về bài nộp/đánh giá AI của người này → giữ báo cáo, bỏ liên kết
            new Step("UPDATE reports SET user_challenge_id = NULL WHERE user_challenge_id IN " + UC, 1),
            new Step("UPDATE reports SET ai_evaluation_log_id = NULL WHERE ai_evaluation_log_id IN " + AEL, 2),
            // Admin được giao xử lý báo cáo (nếu chính người này) → bỏ gán, giữ báo cáo của người khác
            new Step("UPDATE reports SET assigned_to_user_id = NULL WHERE assigned_to_user_id = ?", 1),
            new Step("DELETE FROM ai_evaluation_logs WHERE user_id = ? OR user_challenge_id IN " + UC, 2),
            new Step("DELETE FROM ai_model_events WHERE user_id = ? OR uc_id IN " + UC, 2),
            new Step("DELETE FROM user_challenges WHERE user_id = ?", 1),
            // Thực đơn cá nhân: món → ngày → ngân sách → kế hoạch
            new Step("DELETE FROM personalized_meal_items WHERE pmd_id IN " + PMD, 1),
            new Step("DELETE FROM personalized_meal_details WHERE pnp_id IN " + PNP, 1),
            new Step("DELETE FROM budget_tracking WHERE user_id = ? OR pnp_id IN " + PNP, 2),
            new Step("DELETE FROM personalized_nutrition_plans WHERE user_id = ?", 1),
            // Lịch sử phiên bản kế hoạch có tự tham chiếu (parent_version_id)
            new Step("UPDATE plan_version_history SET parent_version_id = NULL WHERE parent_version_id IN "
                    + "(SELECT pvh_id FROM plan_version_history WHERE user_id = ?)", 1),
            new Step("DELETE FROM plan_version_history WHERE user_id = ?", 1),
            // Log & số đo & hồ sơ sức khoẻ
            new Step("DELETE FROM body_metric_history WHERE user_id = ?", 1),
            new Step("DELETE FROM daily_nutrition_logs WHERE user_id = ?", 1),
            new Step("DELETE FROM daily_training_logs WHERE user_id = ?", 1),
            new Step("DELETE FROM health_profile WHERE user_id = ?", 1),
            new Step("DELETE FROM information_body_user WHERE user_id = ?", 1),
            new Step("DELETE FROM user_body_profile WHERE user_id = ?", 1),
            // Kế hoạch tập cá nhân, tủ lạnh, sở thích, thông báo, đổi quà, góp ý
            new Step("DELETE FROM personalized_plan_detail WHERE user_id = ?", 1),
            new Step("DELETE FROM user_training_sessions WHERE user_id = ?", 1),
            new Step("DELETE FROM user_training WHERE user_id = ?", 1),
            new Step("DELETE FROM program_templates WHERE user_id = ?", 1),
            // Kế hoạch tập AI/cơ bản riêng của người này: training_plans không có cột user_id,
            // gắn qua tiêu đề "AI Neural Protocol - User <id>" (AIGatewayServiceImpl). Xoá sau khi đã xoá
            // daily_training_logs + user_training của người này (2 bảng đó tham chiếu tp_id).
            new Step("DELETE FROM training_plan_details WHERE tp_id IN " + OWN_TP, 1),
            new Step("DELETE FROM training_plans WHERE tp_id IN " + OWN_TP, 1),
            new Step("DELETE FROM user_inventory WHERE user_id = ?", 1),
            new Step("DELETE FROM user_preferences WHERE user_id = ?", 1),
            new Step("DELETE FROM notifications WHERE user_id = ?", 1),
            new Step("DELETE FROM reward_redemptions WHERE user_id = ?", 1),
            new Step("DELETE FROM user_feedback WHERE user_id = ?", 1),
            new Step("DELETE FROM password_reset_tokens WHERE user_id = ?", 1),
            // Giữ số liệu token AI cho thống kê chi phí nhưng bỏ liên kết với người dùng
            new Step("UPDATE ai_token_log SET user_id = NULL WHERE user_id = ?", 1),
            // Người được người này giới thiệu: bỏ liên kết "giới thiệu bởi"
            new Step("UPDATE users SET referred_by_id = NULL WHERE referred_by_id = ?", 1),
            // Thanh toán: giữ để đối soát, xoá ghi chú tự do (có thể chứa tên/SĐT)
            // Ghi chú admin gõ tay cũng có thể chứa tên/SĐT; ghi chú tự động của SePay (mã giao dịch, số tiền) giữ để đối soát
            new Step("UPDATE payment_requests SET note = NULL, processed_note = CASE WHEN processed_note LIKE 'SePay auto-activate%' "
                    + "THEN processed_note ELSE NULL END WHERE user_id = ?", 1)
    );

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    /**
     * Xoá vĩnh viễn tài khoản {@code userId}.
     *
     * @param confirmation chữ người dùng gõ lại: "XOÁ" (chấp nhận "XÓA"/"XOA", không phân biệt hoa thường) hoặc đúng email tài khoản
     * @throws IllegalArgumentException xác nhận sai (→ 400, không xoá gì)
     * @throws IllegalStateException tài khoản quản trị / không tồn tại (→ 400, không xoá gì)
     */
    @Transactional
    public void eraseAccount(Long userId, String confirmation) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT u.email, r.role_name FROM users u LEFT JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ?",
                userId);
        if (rows.isEmpty()) {
            throw new IllegalStateException("Không tìm thấy tài khoản.");
        }
        String email = (String) rows.get(0).get("email");
        String role = (String) rows.get(0).get("role_name");
        if (!isConfirmed(confirmation, email)) {
            throw new IllegalArgumentException(
                    "Xác nhận chưa đúng. Hãy gõ chữ " + CONFIRM_WORD + " hoặc email của tài khoản để xoá vĩnh viễn.");
        }
        if (role != null && ("ADMIN".equalsIgnoreCase(role.trim()) || "EDITOR".equalsIgnoreCase(role.trim()))) {
            throw new IllegalStateException(
                    "Tài khoản quản trị không tự xoá vĩnh viễn được. Hãy nhờ quản trị viên khác hạ quyền trước.");
        }

        int total = 0;
        for (Step step : STEPS) {
            Object[] args = new Object[step.userIdParams()];
            java.util.Arrays.fill(args, userId);
            total += jdbc.update(step.sql(), args);
        }

        // Dòng users cuối cùng: ẩn danh thay vì xoá, vì payment_requests/transactions (giữ lại) trỏ tới nó.
        String tombstoneEmail = "deleted-" + userId + "@deleted.viway.invalid";
        jdbc.update("UPDATE users SET email = ?, username = ?, full_name = ?, password = ?, link_image = NULL, "
                        + "referral_code = ?, referred_by_id = NULL, referral_count = 0, "
                        + "signup_source = NULL, signup_campaign = NULL, points = 0, level_points = 0, streak_count = 0, "
                        + "last_login_at = NULL, is_active = 'inactive', updated_at = now() WHERE user_id = ?",
                tombstoneEmail, "deleted-" + userId, "Tài khoản đã xoá",
                passwordEncoder.encode(UUID.randomUUID().toString() + UUID.randomUUID()),
                // referral_code là NOT NULL + UNIQUE: thay bằng mã 12 ký tự ngẫu nhiên không đoán được
                // (mã thật dài 8 ký tự nên không trùng), để mã cũ không còn trỏ tới tài khoản này.
                "DEL" + UUID.randomUUID().toString().replace("-", "").substring(0, 9).toUpperCase(Locale.ROOT),
                userId);

        log.info("[EraseAccount] Đã xoá vĩnh viễn dữ liệu userId={} ({} dòng xoá/ẩn danh)", userId, total);
    }

    /** "XOÁ"/"XÓA"/"XOA" (không phân biệt hoa thường, bỏ khoảng trắng 2 đầu) hoặc đúng email. */
    static boolean isConfirmed(String confirmation, String email) {
        if (confirmation == null) return false;
        String c = Normalizer.normalize(confirmation.trim(), Normalizer.Form.NFC);
        if (c.isEmpty()) return false;
        if (email != null && c.equalsIgnoreCase(email.trim())) return true;
        String upper = c.toUpperCase(Locale.ROOT);
        return upper.equals("XOÁ") || upper.equals("XÓA") || upper.equals("XOA");
    }
}
