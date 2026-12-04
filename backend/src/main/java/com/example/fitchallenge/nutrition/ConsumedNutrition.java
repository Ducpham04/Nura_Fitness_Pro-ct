package com.example.fitchallenge.nutrition;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.service.ManualNutritionLogService;

import java.math.BigDecimal;
import java.util.List;
import java.util.function.Function;

/**
 * QA-20: tổng kcal/macro đã nạp trong ngày = bữa đã tick "đã ăn" trong thực đơn + bữa ghi ngoài thực đơn.
 *
 * <p>Tick "đã ăn" cũng tạo một dòng {@code daily_nutrition_logs} (source = PLAN) cho lịch tuân thủ.
 * <ul>
 *   <li>Hôm đó thực đơn đang chạy có bữa đã tick: cộng thực đơn + các dòng có nguồn ngoài thực đơn
 *       (MANUAL, AI_SCAN, AI_TEXT). Bỏ dòng PLAN (đã nằm trong phần thực đơn) và dòng cũ trước V29
 *       (source = NULL, không phân biệt được với bữa tick) để không cộng trùng.</li>
 *   <li>Chưa tick bữa nào: cộng mọi dòng log của ngày, đúng như hành vi cũ (gồm cả bữa tick ở thực
 *       đơn cũ trước khi tạo thực đơn mới).</li>
 * </ul>
 */
public final class ConsumedNutrition {

    /** [kcal, đạm, carb, béo]. */
    public record Totals(BigDecimal calories, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {
        public static final Totals ZERO = new Totals(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

        Totals plus(Totals o) {
            return new Totals(calories.add(o.calories), protein.add(o.protein), carbs.add(o.carbs), fat.add(o.fat));
        }
    }

    private ConsumedNutrition() {}

    public static Totals combine(Totals fromPlan, List<DailyNutritionLog> todayLogs) {
        Totals plan = fromPlan == null ? Totals.ZERO : fromPlan;
        boolean planHasEaten = plan.calories().signum() > 0;
        List<DailyNutritionLog> extra = todayLogs == null ? List.of() : todayLogs.stream()
                .filter(l -> !planHasEaten
                        || (l.getSource() != null && !ManualNutritionLogService.SOURCE_PLAN.equals(l.getSource())))
                .toList();
        return plan.plus(new Totals(
                sum(extra, DailyNutritionLog::getCalories),
                sum(extra, DailyNutritionLog::getProtein),
                sum(extra, DailyNutritionLog::getCarbs),
                sum(extra, DailyNutritionLog::getFat)));
    }

    private static BigDecimal sum(List<DailyNutritionLog> logs, Function<DailyNutritionLog, BigDecimal> f) {
        return logs.stream().map(f).filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
