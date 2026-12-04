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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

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
    /** QA-23: xem lại tối đa 31 ngày mỗi lần gọi; mặc định 7 ngày gần nhất. */
    static final int MAX_RANGE_DAYS = 31;
    static final int DEFAULT_RANGE_DAYS = 7;
    /** Thứ tự bữa trong ngày khi liệt kê. */
    private static final List<String> MEAL_ORDER = List.of("BREAKFAST", "LUNCH", "DINNER", "SNACK", "OTHER");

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
        DailyNutritionLog row = ownedManual(userId, logId, "Chỉ xoá được bữa ghi tay");
        logRepository.delete(row);
    }

    /**
     * QA-23 / U3: sửa một bữa đã ghi tay của chính mình. Body giống {@code POST /manual}
     * (món có sẵn × khẩu phần, hoặc tên + kcal + macro tuỳ chọn). Không gửi {@code date} hoặc gửi
     * đúng ngày cũ thì giữ ngày cũ (sửa được cả bữa cũ hơn 7 ngày); đổi sang ngày khác thì ngày mới
     * phải nằm trong khoảng ghi bù 7 ngày. Không gửi {@code mealType} thì giữ bữa cũ. Tên/kcal/macro được
     * thay toàn bộ (macro không gửi → 0). Không tính thêm lượt ghi (sửa không phải ghi mới).
     */
    @Transactional
    public DailyNutritionLog update(Long userId, Long logId, Map<String, Object> body) {
        DailyNutritionLog row = ownedManual(userId, logId, "Chỉ sửa được bữa ghi tay");
        Map<String, Object> copy = body == null ? new HashMap<>() : new HashMap<>(body);
        String rawDate = str(copy.get("date"));
        boolean keepDate = rawDate == null || rawDate.equals(String.valueOf(row.getTrackingDate()));
        if (keepDate) copy.remove("date");
        // Không gửi mealType thì giữ bữa cũ (không lặng lẽ thành OTHER).
        if (str(copy.get("mealType")) == null && row.getMealType() != null) copy.put("mealType", row.getMealType());
        Entry e = validate(copy, LocalDate.now());

        row.setTrackingDate(keepDate ? row.getTrackingDate() : e.date());
        row.setMealName(e.mealName());
        row.setMealType(e.mealType());
        row.setCalories(e.calories());
        row.setProtein(e.protein());
        row.setCarbs(e.carbs());
        row.setFat(e.fat());
        return logRepository.save(row);
    }

    /**
     * QA-23: mọi bữa đã ghi của chính người dùng trong khoảng ngày (ghi tay, quét AI, ghi bằng chữ,
     * tick trong thực đơn), gom theo ngày, ngày mới nhất trước. Chỉ trả ngày có ghi.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> listEntries(Long userId, String from, String to) {
        LocalDate[] range = parseRange(from, to, LocalDate.now());
        List<DailyNutritionLog> rows = logRepository.findByUser_IdAndTrackingDateBetween(userId, range[0], range[1]);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("from", range[0].toString());
        body.put("to", range[1].toString());
        body.put("days", groupByDay(rows));
        return body;
    }

    /**
     * Khoảng ngày cần xem. Không truyền gì → 8 ngày: 6 ngày trước tới "hôm nay" của máy chủ cộng 1 ngày (bữa sáng
     * 00:00–07:00 giờ VN có thể nằm ở ngày mai theo giờ máy chủ, xem {@link #validate}). Chỉ có
     * {@code from} hoặc {@code to} thì lấy 7 ngày tính từ mốc đó. Sai định dạng, from &gt; to, hay quá
     * 31 ngày → 400.
     */
    public static LocalDate[] parseRange(String from, String to, LocalDate today) {
        LocalDate f = parseDate(from, "Ngày bắt đầu");
        LocalDate t = parseDate(to, "Ngày kết thúc");
        if (f == null && t == null) {
            t = today.plusDays(1);
            f = t.minusDays(DEFAULT_RANGE_DAYS);
        } else if (f == null) {
            f = t.minusDays(DEFAULT_RANGE_DAYS - 1L);
        } else if (t == null) {
            t = f.plusDays(DEFAULT_RANGE_DAYS - 1L);
        }
        if (f.isAfter(t)) throw new IllegalArgumentException("Ngày bắt đầu phải trước ngày kết thúc");
        if (ChronoUnit.DAYS.between(f, t) + 1 > MAX_RANGE_DAYS) {
            throw new IllegalArgumentException("Chỉ xem được tối đa " + MAX_RANGE_DAYS + " ngày mỗi lần");
        }
        return new LocalDate[]{f, t};
    }

    /** Gom theo ngày (mới nhất trước); trong ngày xếp theo bữa sáng → trưa → tối → phụ → khác, rồi giờ ghi. */
    public static List<Map<String, Object>> groupByDay(List<DailyNutritionLog> rows) {
        Map<LocalDate, List<DailyNutritionLog>> byDate = new TreeMap<>(Comparator.reverseOrder());
        for (DailyNutritionLog l : rows) {
            if (l.getTrackingDate() == null) continue;
            byDate.computeIfAbsent(l.getTrackingDate(), k -> new ArrayList<>()).add(l);
        }
        Comparator<DailyNutritionLog> order = Comparator
                .comparingInt((DailyNutritionLog l) -> mealRank(l.getMealType()))
                .thenComparing(l -> l.getCreatedAt() == null ? null : l.getCreatedAt().toInstant(),
                        Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(l -> l.getId() == null ? Long.MAX_VALUE : l.getId());

        List<Map<String, Object>> days = new ArrayList<>();
        for (Map.Entry<LocalDate, List<DailyNutritionLog>> d : byDate.entrySet()) {
            List<DailyNutritionLog> list = d.getValue();
            list.sort(order);
            BigDecimal kcal = BigDecimal.ZERO, protein = BigDecimal.ZERO, carbs = BigDecimal.ZERO, fat = BigDecimal.ZERO;
            List<Map<String, Object>> entries = new ArrayList<>();
            for (DailyNutritionLog l : list) {
                kcal = kcal.add(nz(l.getCalories()));
                protein = protein.add(nz(l.getProtein()));
                carbs = carbs.add(nz(l.getCarbs()));
                fat = fat.add(nz(l.getFat()));
                entries.add(toEntryMap(l));
            }
            Map<String, Object> totals = new LinkedHashMap<>();
            totals.put("calories", kcal.setScale(0, RoundingMode.HALF_UP));
            totals.put("protein", protein.setScale(1, RoundingMode.HALF_UP));
            totals.put("carbs", carbs.setScale(1, RoundingMode.HALF_UP));
            totals.put("fat", fat.setScale(1, RoundingMode.HALF_UP));

            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", d.getKey().toString());
            day.put("totals", totals);
            day.put("entries", entries);
            days.add(day);
        }
        return days;
    }

    /**
     * Một bữa đã ghi cho client. {@code source}: MANUAL (ghi tay), AI_SCAN (quét ảnh), AI_TEXT (ghi bằng
     * chữ), PLAN (tick "đã ăn" trong thực đơn), UNKNOWN (dòng cũ trước V29). Chỉ bữa ghi tay sửa/xoá
     * được ở đây; bữa trong thực đơn thì bỏ tick ở thực đơn.
     */
    public static Map<String, Object> toEntryMap(DailyNutritionLog l) {
        String source = l.getSource() == null ? "UNKNOWN" : l.getSource();
        boolean manual = SOURCE_MANUAL.equals(source);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("date", l.getTrackingDate() == null ? null : l.getTrackingDate().toString());
        m.put("mealName", l.getMealName());
        m.put("mealType", l.getMealType() == null ? "OTHER" : l.getMealType().toUpperCase());
        m.put("calories", nz(l.getCalories()));
        m.put("protein", nz(l.getProtein()));
        m.put("carbs", nz(l.getCarbs()));
        m.put("fat", nz(l.getFat()));
        m.put("source", source);
        m.put("editable", manual);
        m.put("deletable", manual);
        m.put("createdAt", l.getCreatedAt() == null ? null : l.getCreatedAt().toOffsetDateTime().toString());
        return m;
    }

    /**
     * QA-23 / DATA-29 (giảm thiểu): chọn dòng PLAN cần xoá khi bỏ tick "đã ăn" — cùng tên món, cùng bữa,
     * cùng kcal, ghi gần nhất. Dòng PLAN chưa gắn {@code meal_detail_id} nên chỉ so được như vậy; các
     * dòng trùng khớp là bản sao như nhau nên xoá dòng nào cũng cho cùng tổng.
     */
    public static java.util.Optional<DailyNutritionLog> pickPlanRowToRemove(
            List<DailyNutritionLog> rows, String mealName, String mealType, BigDecimal calories) {
        return rows.stream()
                .filter(l -> SOURCE_PLAN.equals(l.getSource()))
                .filter(l -> java.util.Objects.equals(l.getMealName(), mealName))
                .filter(l -> (l.getMealType() == null ? "OTHER" : l.getMealType()).equalsIgnoreCase(mealType))
                .filter(l -> nz(l.getCalories()).compareTo(nz(calories)) == 0)
                .max(Comparator
                        .comparing((DailyNutritionLog l) -> l.getTrackingDate(), Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparing(l -> l.getCreatedAt() == null ? null : l.getCreatedAt().toInstant(),
                                Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparing(l -> l.getId() == null ? Long.MIN_VALUE : l.getId()));
    }

    private DailyNutritionLog ownedManual(Long userId, Long logId, String notManualMessage) {
        DailyNutritionLog row = logRepository.findById(logId)
                .filter(l -> l.getUser() != null && userId.equals(l.getUser().getId()))
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Không tìm thấy bữa ăn"));
        if (!SOURCE_MANUAL.equals(row.getSource())) {
            throw new IllegalArgumentException(notManualMessage);
        }
        return row;
    }

    private static int mealRank(String mealType) {
        int i = mealType == null ? -1 : MEAL_ORDER.indexOf(mealType.toUpperCase());
        return i < 0 ? MEAL_ORDER.size() : i;
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    private static LocalDate parseDate(String raw, String label) {
        String s = str(raw);
        if (s == null) return null;
        try {
            return LocalDate.parse(s);
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException(label + " không hợp lệ (định dạng yyyy-MM-dd)");
        }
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
