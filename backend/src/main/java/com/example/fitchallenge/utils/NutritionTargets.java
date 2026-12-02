package com.example.fitchallenge.utils;

import com.example.fitchallenge.Entity.UserBodyProfile;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Mục tiêu calo + macro/ngày — MỘT nguồn dùng chung cho Tổng quan (vòng calo),
 * kế hoạch ăn (SmartMealPlanService / SmartMealPlanTransactionService) và
 * mục tiêu người dùng (UserGoalsDTO).
 *
 * Trước DATA-01: kế hoạch ăn lấy thẳng {@code recommendedCalories} (TDEE thô,
 * không ± mục tiêu, không sàn an toàn) → người nhỏ con ít vận động bị kê
 * thực đơn dưới 1.200 kcal trong khi Tổng quan báo 1.200.
 *
 * Quy tắc (giữ nguyên như Tổng quan đã dùng, đồng bộ với FE lib/bodyMetrics.ts
 * và ai-service GOAL_ADJUSTMENTS):
 * <ul>
 *   <li>BMR Mifflin-St Jeor × hệ số vận động ({@link ActivityLevelUtil}) = TDEE (N1)</li>
 *   <li>Giảm cân −500, tăng cơ +300, sức bền +200, còn lại 0</li>
 *   <li>Sàn an toàn 1.200 kcal (nữ) / 1.500 kcal (nam) (N2)</li>
 *   <li>Đạm 2,2 / 2,0 / 1,6 g/kg (giảm / tăng / còn lại; trần N3 2,2 g/kg). BMI &gt; 25 thì
 *       tính theo cân nặng tham chiếu ở BMI 25 để đạm không chiếm gần hết calo.</li>
 *   <li>Béo 30% khi giảm, 25% còn lại; nếu carb &lt; 100 g thì hạ béo về 20% (sàn N3).
 *       Carb = phần calo còn lại (không âm).</li>
 * </ul>
 * Nhóm cần thận trọng (dưới 18 tuổi, mang thai/cho con bú, bệnh mạn tính — H1,
 * STD-01) luôn tính như giữ cân, xem {@link #needsMedicalCaution}.
 * Bảng mục tiêu chi tiết hơn (strength, "gain weight"…) và mức thâm hụt theo %
 * TDEE là phạm vi DATA-09/D04 — đổi ở đây thì mọi màn đổi theo.
 */
public final class NutritionTargets {

    private NutritionTargets() {}

    public static final BigDecimal DEFAULT_CALORIES = BigDecimal.valueOf(2000);
    public static final int FLOOR_FEMALE = 1200;
    public static final int FLOOR_MALE = 1500;

    /** Mục tiêu/ngày đã làm tròn: kcal, đạm g, carb g, béo g. */
    public record Targets(BigDecimal calories, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {}

    /** Hướng mục tiêu từ chuỗi goal lưu trong hồ sơ. */
    public enum Direction { DEFICIT, SURPLUS, ENDURANCE, MAINTAIN }

    public static Direction direction(String rawGoal) {
        String goal = rawGoal != null ? rawGoal.toLowerCase() : "";
        if (goal.contains("weight") || goal.contains("giảm") || goal.contains("lose")) return Direction.DEFICIT;
        if (goal.contains("muscle") || goal.contains("tăng")) return Direction.SURPLUS;
        if (goal.contains("endurance") || goal.contains("bền")) return Direction.ENDURANCE;
        return Direction.MAINTAIN;
    }

    /** Dưới tuổi này là người chưa thành niên (H1). */
    public static final int ADULT_AGE = 18;

    /**
     * STD-01 (H1): người dưới 18 tuổi, đang mang thai/cho con bú, hoặc có bệnh mạn
     * tính thì KHÔNG đặt thâm hụt (cũng không đặt dư calo): chỉ tính mức giữ cân
     * và khuyên hỏi bác sĩ. Mục tiêu người dùng chọn vẫn được lưu nguyên.
     */
    public static boolean needsMedicalCaution(UserBodyProfile profile) {
        if (profile == null) return false;
        boolean minor = profile.getAge() != null && profile.getAge() < ADULT_AGE;
        // Cờ mang thai/cho con bú chỉ tính khi giới tính không phải nam (đổi giới tính
        // sau onboarding không để cờ cũ khoá mãi ở mức giữ cân).
        boolean pregnant = Boolean.TRUE.equals(profile.getPregnantOrBreastfeeding())
                && !"MALE".equalsIgnoreCase(profile.getGender());
        return minor
                || pregnant
                || Boolean.TRUE.equals(profile.getChronicCondition());
    }

    /** BMI thấp nhất được phép đặt làm cân nặng mục tiêu (H3). */
    public static final BigDecimal MIN_GOAL_BMI = new BigDecimal("18.5");

    /**
     * Cân nặng mục tiêu thấp nhất (kg, làm tròn LÊN 0,1 kg) để BMI mục tiêu không dưới
     * 18,5 — H3, STD-01. Chiều cao không hợp lệ → null (không kiểm được).
     */
    public static BigDecimal minGoalWeightKg(BigDecimal heightCm) {
        if (heightCm == null || heightCm.compareTo(BigDecimal.ZERO) <= 0) return null;
        BigDecimal m = heightCm.divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP);
        return MIN_GOAL_BMI.multiply(m).multiply(m).setScale(1, RoundingMode.CEILING);
    }

    /** true khi cân nặng mục tiêu cho BMI &lt; 18,5 với chiều cao đã biết. */
    public static boolean isGoalWeightTooLow(BigDecimal goalWeightKg, BigDecimal heightCm) {
        BigDecimal min = minGoalWeightKg(heightCm);
        return goalWeightKg != null && min != null && goalWeightKg.compareTo(min) < 0;
    }

    /** Hướng thực sự dùng để tính calo/macro: nhóm cần thận trọng luôn là giữ cân. */
    public static Direction effectiveDirection(UserBodyProfile profile) {
        if (profile == null) return Direction.MAINTAIN;
        return needsMedicalCaution(profile) ? Direction.MAINTAIN : direction(profile.getGoal());
    }

    private static boolean isFemale(String gender) {
        if (gender == null) return false;
        String g = gender.toLowerCase().trim();
        return g.startsWith("f") || g.contains("nữ");
    }

    /**
     * Calo mục tiêu/ngày. Tính tươi từ cân nặng/chiều cao/tuổi/giới tính (không tin
     * recommendedCalories lưu sẵn — từng bị lưu với hệ số 1,2 cho mọi người).
     * Thiếu dữ liệu → recommendedCalories đã lưu → 2.000.
     */
    public static BigDecimal caloriesGoal(UserBodyProfile profile) {
        if (profile == null) return DEFAULT_CALORIES;

        if (profile.getWeight() != null && profile.getHeight() != null
                && profile.getAge() != null && profile.getGender() != null) {
            BigDecimal bmr = BodyMetricsCalculator.calculateBMR(
                    profile.getWeight(), profile.getHeight(), profile.getAge(), profile.getGender());
            if (bmr.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal tdee = bmr.multiply(ActivityLevelUtil.factor(profile.getActivityLevel()));
                int delta = switch (effectiveDirection(profile)) {
                    case DEFICIT -> -500;
                    case SURPLUS -> 300;
                    case ENDURANCE -> 200;
                    case MAINTAIN -> 0;
                };
                int floor = isFemale(profile.getGender()) ? FLOOR_FEMALE : FLOOR_MALE;
                return tdee.add(BigDecimal.valueOf(delta))
                        .max(BigDecimal.valueOf(floor))
                        .setScale(0, RoundingMode.HALF_UP);
            }
        }

        // Thiếu dữ liệu để tính tươi: dùng giá trị lưu sẵn nhưng vẫn giữ sàn an toàn
        // (chưa rõ giới tính → sàn 1.200).
        if (profile.getRecommendedCalories() != null) {
            int floor = profile.getGender() == null || isFemale(profile.getGender()) ? FLOOR_FEMALE : FLOOR_MALE;
            return profile.getRecommendedCalories().max(BigDecimal.valueOf(floor));
        }
        return DEFAULT_CALORIES;
    }

    /**
     * Macro [đạm, carb, béo] (g) cho mức calo đã chọn. Chưa có cân nặng → tỷ lệ
     * 25/50/25 theo năng lượng.
     */
    public static Targets targets(UserBodyProfile profile, BigDecimal caloriesGoal) {
        if (profile != null && profile.getWeight() != null
                && profile.getWeight().compareTo(BigDecimal.ZERO) > 0) {
            Direction dir = effectiveDirection(profile);
            BigDecimal proteinPerKg = dir == Direction.DEFICIT ? new BigDecimal("2.2")
                    : dir == Direction.SURPLUS ? new BigDecimal("2.0") : new BigDecimal("1.6");
            BigDecimal proteinG = proteinWeight(profile).multiply(proteinPerKg)
                    .setScale(0, RoundingMode.HALF_UP);

            BigDecimal fatPct = dir == Direction.DEFICIT ? new BigDecimal("0.30") : new BigDecimal("0.25");
            BigDecimal proteinCal = proteinG.multiply(new BigDecimal("4"));
            BigDecimal carbCal = caloriesGoal.subtract(proteinCal).subtract(caloriesGoal.multiply(fatPct));
            if (carbCal.compareTo(MIN_CARB_KCAL) < 0) {
                fatPct = new BigDecimal("0.20");
            }
            BigDecimal fatCal = caloriesGoal.multiply(fatPct);
            BigDecimal fatG = fatCal.divide(new BigDecimal("9"), 0, RoundingMode.HALF_UP);

            carbCal = caloriesGoal.subtract(proteinCal).subtract(fatCal);
            BigDecimal carbG = carbCal.max(BigDecimal.ZERO)
                    .divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP);

            return new Targets(caloriesGoal, proteinG, carbG, fatG);
        }

        return new Targets(
                caloriesGoal,
                caloriesGoal.multiply(new BigDecimal("0.25")).divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP),
                caloriesGoal.multiply(new BigDecimal("0.50")).divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP),
                caloriesGoal.multiply(new BigDecimal("0.25")).divide(new BigDecimal("9"), 0, RoundingMode.HALF_UP));
    }

    /** Carb dưới mức này (100 g) thì hạ béo về 20%. */
    private static final BigDecimal MIN_CARB_KCAL = new BigDecimal("400");

    /** Cân nặng để tính đạm: BMI &gt; 25 → cân nặng ở BMI 25 (theo chiều cao). */
    static BigDecimal proteinWeight(UserBodyProfile profile) {
        BigDecimal w = profile.getWeight();
        BigDecimal h = profile.getHeight();
        if (h == null || h.compareTo(BigDecimal.ZERO) <= 0) return w;
        BigDecimal m = h.divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
        BigDecimal ref = new BigDecimal("25").multiply(m).multiply(m);
        return w.min(ref);
    }

    /** Hồ sơ đủ để tính tươi, hoặc có giá trị đã lưu — tức không phải số mặc định 2.000. */
    public static boolean hasRealGoal(UserBodyProfile profile) {
        if (profile == null) return false;
        boolean complete = profile.getWeight() != null && profile.getHeight() != null
                && profile.getAge() != null && profile.getGender() != null;
        return complete || profile.getRecommendedCalories() != null;
    }

    /** Calo + macro theo hồ sơ. */
    public static Targets targets(UserBodyProfile profile) {
        return targets(profile, caloriesGoal(profile));
    }
}
