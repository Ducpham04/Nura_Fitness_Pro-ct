package com.example.fitchallenge.nutrition;

import com.example.fitchallenge.Entity.UserBodyProfile;
import com.example.fitchallenge.service.SmartMealPlanService;
import com.example.fitchallenge.service.SmartMealPlanTransactionService;
import com.example.fitchallenge.utils.NutritionTargets;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.lang.reflect.Method;
import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * DATA-01: thực đơn phải dùng cùng mục tiêu calo/macro với Tổng quan
 * (TDEE ± mục tiêu, sàn 1.200 nữ / 1.500 nam), không dùng TDEE thô
 * recommendedCalories. Số kỳ vọng tính tay theo Mifflin-St Jeor (N1, N2).
 */
class NutritionTargetsTest {

    private static UserBodyProfile profile(double kg, double cm, int age, String gender,
                                           String activity, String goal) {
        UserBodyProfile p = new UserBodyProfile();
        p.setWeight(BigDecimal.valueOf(kg));
        p.setHeight(BigDecimal.valueOf(cm));
        p.setAge(age);
        p.setGender(gender);
        p.setActivityLevel(activity);
        p.setGoal(goal);
        return p;
    }

    @Test
    void nuNhoConItVanDongGiamCan_khongDuoiSan1200() {
        // BMR = 400 + 937,5 − 300 − 161 = 876,5; × 1,2 = 1.051,8; − 500 = 551,8 → sàn 1.200
        UserBodyProfile p = profile(40, 150, 60, "FEMALE", "sedentary", "weight_loss");
        p.setRecommendedCalories(new BigDecimal("1052")); // TDEE thô lưu sẵn — không được dùng
        assertEquals(0, new BigDecimal("1200").compareTo(NutritionTargets.caloriesGoal(p)));
    }

    @Test
    void namTangCo_TdeeCong300() {
        // BMR = 800 + 1.125 − 150 + 5 = 1.780; × 1,55 = 2.759; + 300 = 3.059
        UserBodyProfile p = profile(80, 180, 30, "MALE", "moderate", "muscle_gain");
        assertEquals(0, new BigDecimal("3059").compareTo(NutritionTargets.caloriesGoal(p)));
    }

    @Test
    void namGiamCan_khongDuoiSan1500() {
        // BMR = 550 + 1.000 − 350 + 5 = 1.205; × 1,2 = 1.446; − 500 = 946 → sàn 1.500
        UserBodyProfile p = profile(55, 160, 70, "MALE", "sedentary", "lose");
        assertEquals(0, new BigDecimal("1500").compareTo(NutritionTargets.caloriesGoal(p)));
    }

    @Test
    void giuCan_bangTdee() {
        // BMR = 650 + 1.062,5 − 125 − 161 = 1.426,5; × 1,375 = 1.961,4 → 1.961
        UserBodyProfile p = profile(65, 170, 25, "FEMALE", "light", "maintain");
        assertEquals(0, new BigDecimal("1961").compareTo(NutritionTargets.caloriesGoal(p)));
    }

    @Test
    void thieuDuLieu_dungGiaTriLuuSanRoi2000() {
        UserBodyProfile p = new UserBodyProfile();
        assertEquals(0, new BigDecimal("2000").compareTo(NutritionTargets.caloriesGoal(p)));
        p.setRecommendedCalories(new BigDecimal("1800"));
        assertEquals(0, new BigDecimal("1800").compareTo(NutritionTargets.caloriesGoal(p)));
        assertEquals(0, new BigDecimal("2000").compareTo(NutritionTargets.caloriesGoal(null)));
    }

    @Test
    void macro_khopQuyTac449() {
        UserBodyProfile p = profile(40, 150, 60, "FEMALE", "sedentary", "weight_loss");
        NutritionTargets.Targets t = NutritionTargets.targets(p);
        assertEquals(0, new BigDecimal("88").compareTo(t.protein()));  // 2,2 g/kg (trần N3)
        assertEquals(0, new BigDecimal("40").compareTo(t.fat()));      // 30% × 1.200 / 9
        assertEquals(0, new BigDecimal("122").compareTo(t.carbs()));   // (1.200 − 352 − 360) / 4
        double kcal = t.protein().doubleValue() * 4 + t.carbs().doubleValue() * 4 + t.fat().doubleValue() * 9;
        assertTrue(Math.abs(kcal - 1200) / 1200 < 0.02, "4-4-9 lệch: " + kcal);
    }

    @Test
    void nguoiNangCanGiamCan_damTheoCanNangThamChieu_carbKhongMat() {
        // Nữ 90 kg/155 cm/50t ít vận động giảm cân.
        // BMR = 900 + 968,75 − 250 − 161 = 1.457,75; × 1,2 = 1.749,3; − 500 = 1.249
        UserBodyProfile p = profile(90, 155, 50, "FEMALE", "sedentary", "weight_loss");
        NutritionTargets.Targets t = NutritionTargets.targets(p);
        assertEquals(0, new BigDecimal("1249").compareTo(t.calories()));
        // Đạm theo cân nặng ở BMI 25: 25 × 1,55² = 60,06 kg × 2,2 = 132 g (trước: 216 g, carb ≈ 3 g)
        assertEquals(0, new BigDecimal("132").compareTo(t.protein()));
        // Carb với béo 30% chỉ còn ~86 g < 100 g → béo hạ về 20%: 249,8 / 9 = 28 g
        assertEquals(0, new BigDecimal("28").compareTo(t.fat()));
        assertTrue(t.carbs().intValue() >= 100, "carb quá thấp: " + t.carbs());
        double kcal = t.protein().doubleValue() * 4 + t.carbs().doubleValue() * 4 + t.fat().doubleValue() * 9;
        assertTrue(Math.abs(kcal - 1249) / 1249 < 0.02, "4-4-9 lệch: " + kcal);
        double perKg = t.protein().doubleValue() / 90;
        assertTrue(perKg <= 2.2, "đạm vượt 2,2 g/kg: " + perKg);
    }

    @Test
    void thieuGioiTinh_dungGiaTriLuuNhungGiuSan() {
        UserBodyProfile p = new UserBodyProfile();
        p.setWeight(BigDecimal.valueOf(45));
        p.setRecommendedCalories(new BigDecimal("1000"));
        assertEquals(0, new BigDecimal("1200").compareTo(NutritionTargets.caloriesGoal(p)));
        assertTrue(NutritionTargets.hasRealGoal(p));
        assertTrue(!NutritionTargets.hasRealGoal(new UserBodyProfile()));
    }

    @Test
    void thucDonVaKeHoachAi_dungCungMucTieuVoiTongQuan() throws Exception {
        UserBodyProfile p = profile(40, 150, 60, "FEMALE", "sedentary", "weight_loss");
        p.setRecommendedCalories(new BigDecimal("1052"));
        NutritionTargets.Targets expected = NutritionTargets.targets(p);

        // SmartMealPlanService.targetMacros (thực đơn món Việt + giải định lượng)
        SmartMealPlanService meal = Mockito.mock(SmartMealPlanService.class);
        Method m = SmartMealPlanService.class.getDeclaredMethod("targetMacros", UserBodyProfile.class);
        m.setAccessible(true);
        SmartMealPlanService.MacroTarget mt = (SmartMealPlanService.MacroTarget) m.invoke(meal, p);
        assertEquals(1200.0, mt.calories(), 0.001);
        assertEquals(expected.protein().doubleValue(), mt.protein(), 0.001);
        assertEquals(expected.carbs().doubleValue(), mt.carbs(), 0.001);
        assertEquals(expected.fat().doubleValue(), mt.fat(), 0.001);

        // SmartMealPlanTransactionService (kế hoạch ăn AI lưu targetCalories/macro)
        SmartMealPlanTransactionService tx = Mockito.mock(SmartMealPlanTransactionService.class);
        assertEquals(1200.0, invokeDouble(tx, "targetCalories", p), 0.001);
        assertEquals(expected.protein().doubleValue(), invokeDouble(tx, "targetProtein", p), 0.001);
        assertEquals(expected.carbs().doubleValue(), invokeDouble(tx, "targetCarbs", p), 0.001);
        assertEquals(expected.fat().doubleValue(), invokeDouble(tx, "targetFat", p), 0.001);
    }

    private static double invokeDouble(Object target, String name, UserBodyProfile p) throws Exception {
        Method m = SmartMealPlanTransactionService.class.getDeclaredMethod(name, UserBodyProfile.class);
        m.setAccessible(true);
        return (double) m.invoke(target, p);
    }
}
