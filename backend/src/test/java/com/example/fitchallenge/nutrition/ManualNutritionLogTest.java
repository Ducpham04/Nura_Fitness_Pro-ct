package com.example.fitchallenge.nutrition;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.exception.QuotaExceededException;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.service.LogLimitService;
import com.example.fitchallenge.service.ManualNutritionLogService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * QA-20: ghi bữa ăn không cần AI — món có sẵn, nhập nhanh kcal, và Tổng quan cộng đúng.
 */
class ManualNutritionLogTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 2);

    private static Map<String, Object> body(Object... kv) {
        Map<String, Object> m = new HashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    // ── Danh sách món có sẵn ─────────────────────────────────────────────

    @Test
    void presets_haveUniqueCodes_andPassFourFourNineWithin10Percent() {
        Set<String> codes = new HashSet<>();
        for (QuickMealPresets.Preset p : QuickMealPresets.all()) {
            assertTrue(codes.add(p.code()), "trùng mã " + p.code());
            double macroKcal = 4 * p.protein() + 4 * p.carbs() + 9 * p.fat();
            double diff = Math.abs(macroKcal - p.calories()) / p.calories();
            assertTrue(diff <= 0.10, p.code() + ": 4-4-9 lệch " + Math.round(diff * 100) + "%");
            assertTrue(p.portionGrams() > 0);
            assertEquals(false, p.toMap().get("verified"));
        }
        assertTrue(QuickMealPresets.all().size() >= 30);
    }

    @Test
    void phoBo_isInRestaurantRange_R5() {
        double kcal = QuickMealPresets.find("pho_bo").orElseThrow().calories();
        assertTrue(kcal >= 450 && kcal <= 550, "1 tô phở bò ~450–550 kcal");
    }

    // ── Validate ─────────────────────────────────────────────────────────

    @Test
    void preset_ignoresClientNumbers_andScalesByServings() {
        ManualNutritionLogService.Entry e = ManualNutritionLogService.validate(
                body("presetCode", "pho_bo", "servings", "1,5", "calories", 1, "mealType", "breakfast"), TODAY);
        assertEquals(new BigDecimal("720"), e.calories());
        assertEquals(new BigDecimal("42.0"), e.protein());
        assertEquals("BREAKFAST", e.mealType());
        assertEquals("Phở bò × 1,5", e.mealName());
        assertEquals(TODAY, e.date());
    }

    @Test
    void preset_unknownOrServingsOutOfRange_rejected() {
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("presetCode", "khong_co"), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("presetCode", "pho_bo", "servings", 0), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("presetCode", "pho_bo", "servings", 6), TODAY));
    }

    @Test
    void quickKcal_onlyKcal_ok() {
        ManualNutritionLogService.Entry e = ManualNutritionLogService.validate(
                body("mealName", "  Cơm nhà  ", "calories", "650", "mealType", "LUNCH"), TODAY);
        assertEquals("Cơm nhà", e.mealName());
        assertEquals(new BigDecimal("650"), e.calories());
        assertEquals(0, e.protein().signum());
    }

    @Test
    void quickKcal_rejectsAbsurdValues() {
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", 99999), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", -5), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", 0), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", "abc"), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", 300, "protein", -1), TODAY));
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("calories", 300), TODAY), "thiếu tên món");
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x"), TODAY), "thiếu kcal");
        assertThrows(IllegalArgumentException.class,
                () -> ManualNutritionLogService.validate(body("mealName", "x", "calories", 300, "mealType", "BRUNCH"), TODAY));
    }

    @Test
    void quickKcal_macrosExceedingKcal_rejected_F4() {
        // 4·50 + 4·50 + 9·20 = 580 kcal > 300 × 1,1 + 20
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "protein", 50, "carbs", 50, "fat", 20), TODAY));
        // 4·20 + 4·40 + 9·10 = 330 ≤ 350 → được
        assertDoesNotThrow(() -> ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "protein", 20, "carbs", 40, "fat", 10), TODAY));
    }

    @Test
    void date_backfillWithin7Days_noFuture() {
        assertEquals(TODAY.minusDays(7), ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "date", "2026-11-25"), TODAY).date());
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "date", "2026-11-24"), TODAY));
        // Máy chủ chạy UTC chậm hơn giờ VN tới 7 tiếng → nhận ngày mai theo giờ máy chủ, không xa hơn
        assertEquals(TODAY.plusDays(1), ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "date", "2026-12-03"), TODAY).date());
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "date", "2026-12-04"), TODAY));
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.validate(
                body("mealName", "x", "calories", 300, "date", "02/12/2026"), TODAY));
    }

    // ── Lưu: validate trước, rồi mới tính lượt ───────────────────────────

    @Test
    void log_invalidBody_doesNotConsumeQuota() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        UserRepository users = mock(UserRepository.class);
        LogLimitService limits = mock(LogLimitService.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, users, limits);

        assertThrows(IllegalArgumentException.class, () -> svc.log(1L, body("mealName", "x", "calories", 99999)));
        verifyNoInteractions(limits, repo);
    }

    @Test
    void log_saves_withSourceManual_andConsumesNutritionQuota() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        UserRepository users = mock(UserRepository.class);
        LogLimitService limits = mock(LogLimitService.class);
        User u = new User();
        u.setId(1L);
        when(users.findById(1L)).thenReturn(Optional.of(u));
        when(repo.save(any(DailyNutritionLog.class))).thenAnswer(inv -> inv.getArgument(0));
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, users, limits);

        DailyNutritionLog saved = svc.log(1L, body("presetCode", "ca_phe_sua_da", "mealType", "SNACK"));
        assertEquals("MANUAL", saved.getSource());
        assertEquals(new BigDecimal("130"), saved.getCalories());
        assertEquals("Cà phê sữa đá", saved.getMealName());
        verify(limits).ensureAndConsume(1L, LogLimitService.LogType.NUTRITION);
    }

    @Test
    void log_quotaExceeded_notSaved() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        UserRepository users = mock(UserRepository.class);
        LogLimitService limits = mock(LogLimitService.class);
        doThrow(new QuotaExceededException("hết lượt")).when(limits).ensureAndConsume(any(), any());
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, users, limits);

        assertThrows(QuotaExceededException.class, () -> svc.log(1L, body("presetCode", "pho_bo")));
        verifyNoInteractions(repo);
    }

    // ── Xoá bữa ghi tay ──────────────────────────────────────────────────

    private static DailyNutritionLog owned(long ownerId, String source) {
        User u = new User();
        u.setId(ownerId);
        DailyNutritionLog l = new DailyNutritionLog();
        l.setUser(u);
        l.setSource(source);
        return l;
    }

    @Test
    void delete_onlyOwnManualRows() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), mock(LogLimitService.class));
        DailyNutritionLog mine = owned(1L, "MANUAL");
        when(repo.findById(10L)).thenReturn(Optional.of(mine));
        when(repo.findById(11L)).thenReturn(Optional.of(owned(2L, "MANUAL")));
        when(repo.findById(12L)).thenReturn(Optional.of(owned(1L, "PLAN")));
        when(repo.findById(13L)).thenReturn(Optional.empty());

        svc.delete(1L, 10L);
        verify(repo).delete(mine);
        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> svc.delete(1L, 11L));
        assertThrows(IllegalArgumentException.class, () -> svc.delete(1L, 12L));
        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> svc.delete(1L, 13L));
        verify(repo, times(1)).delete(any());
    }

    // ── Tổng quan: thực đơn + bữa ghi ngoài thực đơn ────────────────────

    private static DailyNutritionLog row(String source, int kcal) {
        DailyNutritionLog l = new DailyNutritionLog();
        l.setSource(source);
        l.setCalories(BigDecimal.valueOf(kcal));
        l.setProtein(BigDecimal.ONE);
        l.setCarbs(BigDecimal.ONE);
        l.setFat(BigDecimal.ONE);
        return l;
    }

    private static ConsumedNutrition.Totals plan(int kcal) {
        return new ConsumedNutrition.Totals(BigDecimal.valueOf(kcal), BigDecimal.TEN, BigDecimal.TEN, BigDecimal.TEN);
    }

    @Test
    void consumed_noPlanEaten_sumsAllLogs_likeBefore() {
        ConsumedNutrition.Totals t = ConsumedNutrition.combine(ConsumedNutrition.Totals.ZERO,
                List.of(row("MANUAL", 480), row(null, 200), row("PLAN", 300)));
        assertEquals(0, t.calories().compareTo(BigDecimal.valueOf(980)));
    }

    @Test
    void consumed_planEaten_addsManualAndAi_butNotPlanOrLegacyRows() {
        ConsumedNutrition.Totals t = ConsumedNutrition.combine(plan(500), List.of(
                row("PLAN", 500),      // cùng bữa tick → không cộng lại
                row(null, 999),        // dòng cũ trước V29 → bỏ
                row("MANUAL", 130),
                row("AI_SCAN", 200),
                row("AI_TEXT", 70)));
        assertEquals(0, t.calories().compareTo(BigDecimal.valueOf(900)));
        assertEquals(0, t.protein().compareTo(BigDecimal.valueOf(13)));
    }

    @Test
    void consumed_nullSafe() {
        assertEquals(0, ConsumedNutrition.combine(null, null).calories().signum());
    }
}
