package com.example.fitchallenge.service;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.nutrition.QuickMealPresets;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.Set;

/**
 * QA-20: ghi bữa ăn không cần AI — chọn món có sẵn × số khẩu phần, hoặc nhập nhanh kcal (+ macro tuỳ chọn).
 *
 * <p>Validate trước rồi mới tính lượt ghi dinh dưỡng trong ngày (DEC-03: gói FREE 6 lần/ngày), để
 * request sai không làm mất lượt. Không gọi AI và không trừ credit AI.
 */
@Service
@RequiredArgsConstructor
public class ManualNutritionLogService {

    public static final String SOURCE_MANUAL = "MANUAL";
    public static final String SOURCE_PLAN = "PLAN";
    public static final String SOURCE_AI_SCAN = "AI_SCAN";
    public static final String SOURCE_AI_TEXT = "AI_TEXT";

    static final Set<String> MEAL_TYPES = Set.of("BREAKFAST", "LUNCH", "DINNER", "SNACK", "OTHER");
    static final double MAX_KCAL_PER_ENTRY = 3000;
    static final double MAX_MACRO_G_PER_ENTRY = 300;
    static final double MIN_SERVINGS = 0.25;
    static final double MAX_SERVINGS = 5;
    /** Ghi bù tối đa 7 ngày trước (U3). */
    static final int MAX_BACKFILL_DAYS = 7;
    static final int MAX_NAME_LENGTH = 100;

    private final DailyNutritionLogRepository logRepository;
    private final UserRepository userRepository;
    private final LogLimitService logLimitService;

    /** Kết quả đã validate, chưa lưu. Tách riêng để test không cần DB. */
    public record Entry(String mealName, String mealType, LocalDate date,
                        BigDecimal calories, BigDecimal protein, BigDecimal carbs, BigDecimal fat,
                        String presetCode, double servings) {}

    @Transactional
    public DailyNutritionLog log(Long userId, Map<String, Object> body) {
        Entry e = validate(body, LocalDate.now());
        logLimitService.ensureAndConsume(userId, LogLimitService.LogType.NUTRITION);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));
        DailyNutritionLog row = DailyNutritionLog.builder()
                .user(user)
                .trackingDate(e.date())
                .mealName(e.mealName())
                .mealType(e.mealType())
                .calories(e.calories())
                .protein(e.protein())
                .carbs(e.carbs())
                .fat(e.fat())
                .waterLiters(BigDecimal.ZERO)
                .cost(0)
                .source(SOURCE_MANUAL)
                .createdAt(java.time.ZonedDateTime.now())
                .build();
        return logRepository.save(row);
    }

    /**
     * Xoá một bữa đã ghi tay (U3: ghi nhầm thì xoá được). Chỉ xoá dòng của chính người dùng và
     * có nguồn MANUAL; bữa tick trong thực đơn bỏ tick ở thực đơn, bữa AI chưa hỗ trợ xoá ở đây.
     * Không hoàn lại lượt ghi trong ngày (tránh xoá–ghi lại để vượt hạn mức).
     */
    @Transactional
    public void delete(Long userId, Long logId) {
        DailyNutritionLog row = logRepository.findById(logId)
                .filter(l -> l.getUser() != null && userId.equals(l.getUser().getId()))
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Không tìm thấy bữa ăn"));
        if (!SOURCE_MANUAL.equals(row.getSource())) {
            throw new IllegalArgumentException("Chỉ xoá được bữa ghi tay");
        }
        logRepository.delete(row);
    }

    /**
     * Validate body. Có {@code presetCode} thì kcal/macro tính từ món có sẵn × {@code servings}
     * (bỏ qua số client gửi); không có thì cần {@code mealName} + {@code calories}.
     *
     * @throws IllegalArgumentException kèm câu tiếng Việt (GlobalExceptionHandler trả 400)
     */
    public static Entry validate(Map<String, Object> body, LocalDate today) {
        if (body == null) throw new IllegalArgumentException("Thiếu dữ liệu bữa ăn");

        String mealType = str(body.get("mealType"));
        mealType = mealType == null ? "OTHER" : mealType.toUpperCase();
        if (!MEAL_TYPES.contains(mealType)) {
            throw new IllegalArgumentException("Bữa ăn không hợp lệ (sáng, trưa, tối, phụ)");
        }

        LocalDate date = today;
        String rawDate = str(body.get("date"));
        if (rawDate != null) {
            try {
                date = LocalDate.parse(rawDate);
            } catch (DateTimeParseException ex) {
                throw new IllegalArgumentException("Ngày không hợp lệ (định dạng yyyy-MM-dd)");
            }
            // "Hôm nay" của máy chủ có thể chậm hơn giờ VN tới 7 tiếng (DATA-10 chưa đổi toàn hệ thống):
            // nhận cả ngày mai theo giờ máy chủ để bữa sáng 00:00–07:00 giờ VN không bị từ chối.
            // Muốn bữa hiện ngay ở Tổng quan thì client không gửi `date` cho bữa hôm nay.
            if (date.isAfter(today.plusDays(1))) {
                throw new IllegalArgumentException("Không ghi bữa ăn cho ngày trong tương lai");
            }
            if (date.isBefore(today.minusDays(MAX_BACKFILL_DAYS))) {
                throw new IllegalArgumentException("Chỉ ghi bù được trong " + MAX_BACKFILL_DAYS + " ngày gần nhất");
            }
        }

        String presetCode = str(body.get("presetCode"));
        if (presetCode != null) {
            QuickMealPresets.Preset p = QuickMealPresets.find(presetCode)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy món có sẵn"));
            double servings = body.get("servings") == null ? 1.0 : num(body.get("servings"), "Số khẩu phần");
            if (servings < MIN_SERVINGS || servings > MAX_SERVINGS) {
                throw new IllegalArgumentException("Số khẩu phần phải từ 0,25 đến 5");
            }
            String name = servings == 1.0 ? p.name()
                    : p.name() + " × " + formatServings(servings);
            return new Entry(name, mealType, date,
                    round(p.calories() * servings, 0), round(p.protein() * servings, 1),
                    round(p.carbs() * servings, 1), round(p.fat() * servings, 1),
                    p.code(), servings);
        }

        String name = str(body.get("mealName"));
        if (name == null) throw new IllegalArgumentException("Nhập tên món ăn");
        if (name.length() > MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("Tên món tối đa " + MAX_NAME_LENGTH + " ký tự");
        }
        if (body.get("calories") == null) throw new IllegalArgumentException("Nhập số kcal");
        double kcal = num(body.get("calories"), "Kcal");
        if (kcal <= 0 || kcal > MAX_KCAL_PER_ENTRY) {
            throw new IllegalArgumentException("Kcal mỗi lần ghi phải lớn hơn 0 và không quá 3.000");
        }
        double protein = macro(body.get("protein"), "Đạm");
        double carbs = macro(body.get("carbs"), "Carb");
        double fat = macro(body.get("fat"), "Chất béo");
        // F4: năng lượng từ macro không được vượt quá kcal đã nhập (cho phép lệch 10% + 20 kcal làm tròn).
        double macroKcal = 4 * protein + 4 * carbs + 9 * fat;
        if (macroKcal > kcal * 1.10 + 20) {
            throw new IllegalArgumentException(
                    "Đạm/carb/béo đã nhập tương đương khoảng " + Math.round(macroKcal)
                            + " kcal, nhiều hơn số kcal của món. Kiểm tra lại số liệu.");
        }
        return new Entry(name, mealType, date,
                round(kcal, 0), round(protein, 1), round(carbs, 1), round(fat, 1), null, 1.0);
    }

    private static double macro(Object raw, String label) {
        if (raw == null || (raw instanceof String s && s.isBlank())) return 0;
        double v = num(raw, label);
        if (v < 0 || v > MAX_MACRO_G_PER_ENTRY) {
            throw new IllegalArgumentException(label + " phải từ 0 đến 300 g");
        }
        return v;
    }

    /** Nhận số hoặc chuỗi số, chấp nhận dấu phẩy thập phân kiểu Việt Nam ("63,5"). */
    static double num(Object raw, String label) {
        if (raw instanceof Number n) {
            double v = n.doubleValue();
            if (Double.isNaN(v) || Double.isInfinite(v)) throw new IllegalArgumentException(label + " không hợp lệ");
            return v;
        }
        String s = str(raw);
        if (s == null) throw new IllegalArgumentException(label + " không hợp lệ");
        try {
            double v = Double.parseDouble(s.replace(',', '.'));
            if (Double.isNaN(v) || Double.isInfinite(v)) throw new NumberFormatException();
            return v;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException(label + " không hợp lệ");
        }
    }

    private static String str(Object raw) {
        if (raw == null) return null;
        String s = raw.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private static BigDecimal round(double v, int scale) {
        return BigDecimal.valueOf(v).setScale(scale, RoundingMode.HALF_UP);
    }

    private static String formatServings(double s) {
        BigDecimal b = BigDecimal.valueOf(s).stripTrailingZeros();
        return b.toPlainString().replace('.', ',');
    }
}
