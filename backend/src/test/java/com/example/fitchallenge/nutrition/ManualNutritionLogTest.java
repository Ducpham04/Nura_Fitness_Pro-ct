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

    // ── QA-23: xem lại và sửa bữa đã ghi ─────────────────────────────────

    private static DailyNutritionLog entry(long id, LocalDate date, String mealType, String source, int kcal, int minute) {
        DailyNutritionLog l = owned(1L, source);
        l.setId(id);
        l.setTrackingDate(date);
        l.setMealType(mealType);
        l.setMealName("Món " + id);
        l.setCalories(BigDecimal.valueOf(kcal));
        l.setProtein(new BigDecimal("10.04"));
        l.setCarbs(BigDecimal.ZERO);
        l.setFat(null);
        l.setCreatedAt(java.time.ZonedDateTime.of(2026, 12, 1, 8, minute, 0, 0, java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
        return l;
    }

    @Test
    void parseRange_defaultsAndLimits() {
        LocalDate[] def = ManualNutritionLogService.parseRange(null, " ", TODAY);
        assertEquals(TODAY.plusDays(1), def[1], "gồm cả ngày mai theo giờ máy chủ (bữa sáng giờ VN)");
        assertEquals(TODAY.minusDays(6), def[0]);

        LocalDate[] onlyFrom = ManualNutritionLogService.parseRange("2026-11-01", null, TODAY);
        assertEquals(LocalDate.of(2026, 11, 7), onlyFrom[1]);
        LocalDate[] onlyTo = ManualNutritionLogService.parseRange(null, "2026-11-07", TODAY);
        assertEquals(LocalDate.of(2026, 11, 1), onlyTo[0]);

        LocalDate[] month = ManualNutritionLogService.parseRange("2026-11-01", "2026-12-01", TODAY);
        assertEquals(LocalDate.of(2026, 11, 1), month[0], "31 ngày tính cả 2 đầu là được");
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.parseRange("2026-11-01", "2026-12-02", TODAY));
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.parseRange("2026-12-02", "2026-12-01", TODAY));
        assertThrows(IllegalArgumentException.class, () -> ManualNutritionLogService.parseRange("02/12/2026", null, TODAY));
    }

    @Test
    @SuppressWarnings("unchecked")
    void groupByDay_newestDayFirst_mealOrder_totals_andFlags() {
        LocalDate d1 = LocalDate.of(2026, 12, 1), d2 = LocalDate.of(2026, 12, 2);
        List<DailyNutritionLog> rows = List.of(
                entry(1, d1, "DINNER", "MANUAL", 600, 10),
                entry(2, d1, "BREAKFAST", "PLAN", 450, 30),
                entry(3, d1, "BREAKFAST", "AI_SCAN", 130, 5),
                entry(4, d2, "SNACK", null, 200, 0),
                entry(5, d2, null, "AI_TEXT", 100, 1));

        List<Map<String, Object>> days = ManualNutritionLogService.groupByDay(rows);
        assertEquals(2, days.size());
        assertEquals("2026-12-02", days.get(0).get("date"));
        assertEquals("2026-12-01", days.get(1).get("date"));

        List<Map<String, Object>> e1 = (List<Map<String, Object>>) days.get(1).get("entries");
        assertEquals(List.of(3L, 2L, 1L), e1.stream().map(m -> m.get("id")).toList(),
                "sáng trước tối; cùng bữa thì ghi trước đứng trước");
        Map<String, Object> t1 = (Map<String, Object>) days.get(1).get("totals");
        assertEquals(new BigDecimal("1180"), t1.get("calories"), "tổng mọi nguồn trong ngày");
        assertEquals(new BigDecimal("30.1"), t1.get("protein"));
        assertEquals(new BigDecimal("0.0"), t1.get("fat"), "fat null tính 0");

        Map<String, Object> manual = e1.get(2);
        assertEquals(true, manual.get("editable"));
        assertEquals(true, manual.get("deletable"));
        assertEquals(false, e1.get(1).get("deletable"), "bữa trong thực đơn bỏ tick ở thực đơn");

        List<Map<String, Object>> e2 = (List<Map<String, Object>>) days.get(0).get("entries");
        assertEquals(List.of(4L, 5L), e2.stream().map(m -> m.get("id")).toList(), "bữa không rõ loại xếp cuối");
        assertEquals("UNKNOWN", e2.get(0).get("source"), "dòng cũ trước V29");
        assertEquals("OTHER", e2.get(1).get("mealType"));
        assertTrue(ManualNutritionLogService.groupByDay(List.of()).isEmpty());
    }

    @Test
    void listEntries_readsOnlyOwnUser_inRange() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        when(repo.findByUser_IdAndTrackingDateBetween(any(), any(), any())).thenReturn(List.of());
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), mock(LogLimitService.class));
        Map<String, Object> res = svc.listEntries(7L, "2026-11-01", "2026-11-03");
        verify(repo).findByUser_IdAndTrackingDateBetween(7L, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 3));
        assertEquals("2026-11-01", res.get("from"));
        assertEquals(List.of(), res.get("days"));
    }

    @Test
    void update_ownManual_recalculates_keepsDate_noQuota() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        LogLimitService limits = mock(LogLimitService.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), limits);
        LocalDate old = LocalDate.now().minusDays(20);
        DailyNutritionLog mine = entry(10, old, "LUNCH", "MANUAL", 500, 0);
        when(repo.findById(10L)).thenReturn(Optional.of(mine));
        when(repo.save(any(DailyNutritionLog.class))).thenAnswer(inv -> inv.getArgument(0));

        DailyNutritionLog saved = svc.update(1L, 10L, body("presetCode", "pho_bo", "servings", 1.5, "mealType", "breakfast",
                "calories", 1, "date", old.toString()));
        assertEquals(old, saved.getTrackingDate(), "giữ ngày cũ dù quá 7 ngày");
        assertEquals("BREAKFAST", saved.getMealType());
        assertEquals("Phở bò × 1,5", saved.getMealName());
        double pho = QuickMealPresets.find("pho_bo").orElseThrow().calories();
        assertEquals(0, BigDecimal.valueOf(Math.round(pho * 1.5)).compareTo(saved.getCalories()), "tính lại từ món có sẵn, bỏ số client gửi");
        verifyNoInteractions(limits);

        DailyNutritionLog quick = svc.update(1L, 10L, body("mealName", "Bún chả", "calories", "550"));
        assertEquals(old, quick.getTrackingDate(), "không gửi date thì giữ ngày");
        assertEquals(new BigDecimal("550"), quick.getCalories());
        assertEquals(0, BigDecimal.ZERO.compareTo(quick.getProtein()), "macro không gửi thì về 0, không giữ số của món cũ");
    }

    @Test
    void update_changeDate_mustBeWithinBackfill_andInvalidLeavesRowUntouched() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), mock(LogLimitService.class));
        LocalDate today = LocalDate.now();
        DailyNutritionLog mine = entry(10, today, "LUNCH", "MANUAL", 500, 0);
        when(repo.findById(10L)).thenReturn(Optional.of(mine));
        when(repo.save(any(DailyNutritionLog.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(today.minusDays(2), svc.update(1L, 10L, body("mealName", "x", "calories", 100, "date", today.minusDays(2).toString())).getTrackingDate());
        assertThrows(IllegalArgumentException.class, () -> svc.update(1L, 10L, body("mealName", "x", "calories", 100, "date", today.minusDays(30).toString())));
        assertThrows(IllegalArgumentException.class, () -> svc.update(1L, 10L, body("mealName", "x", "calories", 99999)));
        assertThrows(IllegalArgumentException.class, () -> svc.update(1L, 10L, null));
        assertEquals(new BigDecimal("100"), mine.getCalories(), "sửa sai không đổi dòng đã lưu");
        verify(repo, times(1)).save(any());
    }

    @Test
    void update_onlyOwnManualRows() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), mock(LogLimitService.class));
        when(repo.findById(11L)).thenReturn(Optional.of(owned(2L, "MANUAL")));
        when(repo.findById(12L)).thenReturn(Optional.of(owned(1L, "AI_SCAN")));
        when(repo.findById(13L)).thenReturn(Optional.empty());
        Map<String, Object> ok = body("mealName", "x", "calories", 100);
        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> svc.update(1L, 11L, ok));
        assertThrows(IllegalArgumentException.class, () -> svc.update(1L, 12L, ok));
        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> svc.update(1L, 13L, ok));
        verify(repo, never()).save(any());
    }

    @Test
    void update_withoutMealType_keepsOldMealType_andOldRowCannotMoveOutsideBackfill() {
        DailyNutritionLogRepository repo = mock(DailyNutritionLogRepository.class);
        ManualNutritionLogService svc = new ManualNutritionLogService(repo, mock(UserRepository.class), mock(LogLimitService.class));
        LocalDate old = LocalDate.now().minusDays(20);
        DailyNutritionLog mine = entry(10, old, "DINNER", "MANUAL", 500, 0);
        when(repo.findById(10L)).thenReturn(Optional.of(mine));
        when(repo.save(any(DailyNutritionLog.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals("DINNER", svc.update(1L, 10L, body("mealName", "x", "calories", 300)).getMealType());
        assertThrows(IllegalArgumentException.class,
                () -> svc.update(1L, 10L, body("mealName", "x", "calories", 300, "date", old.plusDays(1).toString())),
                "bữa cũ hơn 7 ngày chỉ sửa được nội dung, không dời sang ngày khác ngoài khoảng ghi bù");
        assertEquals(old, mine.getTrackingDate());
    }

    @Test
    void groupByDay_lowercaseMealType_normalized() {
        DailyNutritionLog l = entry(1, TODAY, "lunch", "AI_SCAN", 100, 0);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> e = (List<Map<String, Object>>) ManualNutritionLogService.groupByDay(List.of(l)).get(0).get("entries");
        assertEquals("LUNCH", e.get(0).get("mealType"));
    }

    @Test
    void pickPlanRowToRemove_matchesNameTypeKcal_newestFirst_onlyPlan() {
        DailyNutritionLog a = entry(1, TODAY.minusDays(1), "LUNCH", "PLAN", 450, 0);
        DailyNutritionLog b = entry(2, TODAY, "LUNCH", "PLAN", 450, 0);
        b.setMealName("Món 1");
        a.setMealName("Món 1");
        DailyNutritionLog manual = entry(3, TODAY, "LUNCH", "MANUAL", 450, 5);
        manual.setMealName("Món 1");
        DailyNutritionLog otherKcal = entry(4, TODAY, "LUNCH", "PLAN", 500, 9);
        otherKcal.setMealName("Món 1");
        DailyNutritionLog otherType = entry(5, TODAY, "DINNER", "PLAN", 450, 9);
        otherType.setMealName("Món 1");
        List<DailyNutritionLog> rows = List.of(a, b, manual, otherKcal, otherType);

        assertEquals(2L, ManualNutritionLogService.pickPlanRowToRemove(rows, "Món 1", "LUNCH", new BigDecimal("450.0")).orElseThrow().getId());
        assertTrue(ManualNutritionLogService.pickPlanRowToRemove(rows, "Món khác", "LUNCH", new BigDecimal("450")).isEmpty());
        assertTrue(ManualNutritionLogService.pickPlanRowToRemove(List.of(manual), "Món 1", "LUNCH", new BigDecimal("450")).isEmpty(),
                "không bao giờ xoá bữa ghi tay");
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
