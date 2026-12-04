package com.example.fitchallenge.user;

import com.example.fitchallenge.Entity.DailyTrainingLog;
import com.example.fitchallenge.Entity.UserChallenge;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.DailyTrainingLogRepository;
import com.example.fitchallenge.repository.UserChallengeRepository;
import com.example.fitchallenge.service.ActivityDaysService;
import com.example.fitchallenge.service.ActivityDaysService.ActivitySummary;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** QA-25: chuỗi duy trì + tổng ngày hoạt động tính từ tập/ghi bữa/thử thách, theo ngày duy nhất giờ VN. */
class ActivityDaysServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 3);

    @Test
    void noActivity_isZero() {
        assertEquals(new ActivitySummary(0, 0), ActivityDaysService.summarize(List.of(), TODAY));
        assertEquals(new ActivitySummary(0, 0), ActivityDaysService.summarize(null, TODAY));
    }

    @Test
    void activeToday_countsOne() {
        assertEquals(new ActivitySummary(1, 1), ActivityDaysService.summarize(List.of(TODAY), TODAY));
    }

    @Test
    void streakEndingYesterday_isKept() {
        var days = List.of(TODAY.minusDays(1), TODAY.minusDays(2), TODAY.minusDays(3));
        assertEquals(new ActivitySummary(3, 3), ActivityDaysService.summarize(days, TODAY));
    }

    @Test
    void gapOfTwoDays_breaksStreak_butTotalKeepsAll() {
        var days = List.of(TODAY.minusDays(2), TODAY.minusDays(3), TODAY.minusDays(10));
        assertEquals(new ActivitySummary(0, 3), ActivityDaysService.summarize(days, TODAY));
    }

    @Test
    void duplicateDays_countedOnce() {
        // DATA-12: 2 thử thách / tập + ghi bữa cùng ngày không làm ngắt hay nhân đôi chuỗi
        var days = List.of(TODAY, TODAY, TODAY.minusDays(1), TODAY.minusDays(1));
        assertEquals(new ActivitySummary(2, 2), ActivityDaysService.summarize(days, TODAY));
    }

    @Test
    void futureDates_ignored() {
        var days = List.of(TODAY.plusDays(1), TODAY);
        assertEquals(new ActivitySummary(1, 1), ActivityDaysService.summarize(days, TODAY));
    }

    @Test
    void activeDates_unionOfTrainingMealsChallenges_inVietnamTime() {
        DailyTrainingLogRepository training = mock(DailyTrainingLogRepository.class);
        DailyNutritionLogRepository nutrition = mock(DailyNutritionLogRepository.class);
        UserChallengeRepository challenges = mock(UserChallengeRepository.class);

        List<Object[]> rows = new ArrayList<>();
        // Hoàn thành lúc 23:30 UTC ngày 1/12 = 06:30 giờ VN ngày 2/12 → tính ngày 2/12 (T5)
        rows.add(new Object[]{LocalDate.of(2026, 12, 1), ZonedDateTime.of(2026, 12, 1, 23, 30, 0, 0, ZoneOffset.UTC)});
        // Không có completedAt → dùng ngày của buổi
        rows.add(new Object[]{LocalDate.of(2026, 11, 28), null});
        when(training.findActivityDates(eq(7L), eq(DailyTrainingLog.DailyTrainingStatus.COMPLETED))).thenReturn(rows);
        List<Object[]> meals = new ArrayList<>();
        // Ghi lúc 06:00 giờ VN ngày 3/12 = 23:00 UTC ngày 2/12; máy chủ UTC lưu trackingDate 2/12 → vẫn tính 3/12
        meals.add(new Object[]{LocalDate.of(2026, 12, 2), ZonedDateTime.of(2026, 12, 2, 23, 0, 0, 0, ZoneOffset.UTC)});
        // Dòng cũ không có createdAt → dùng trackingDate
        meals.add(new Object[]{LocalDate.of(2026, 12, 2), null});
        when(nutrition.findLoggedDates(7L)).thenReturn(meals);

        UserChallenge ok = new UserChallenge();
        ok.setStatus(UserChallenge.UserChallengeStatus.SUCCESS);
        ok.setCompletedAt(ZonedDateTime.of(2026, 11, 30, 10, 0, 0, 0, ZoneOffset.UTC));
        UserChallenge pending = new UserChallenge();
        pending.setStatus(UserChallenge.UserChallengeStatus.PENDING);
        pending.setCompletedAt(ZonedDateTime.of(2026, 11, 20, 10, 0, 0, 0, ZoneOffset.UTC));
        when(challenges.findByUser_Id(7L)).thenReturn(List.of(ok, pending));

        ActivityDaysService svc = new ActivityDaysService(training, nutrition, challenges);
        Set<LocalDate> days = svc.activeDates(7L);

        assertEquals(Set.of(LocalDate.of(2026, 11, 28), LocalDate.of(2026, 11, 30),
                LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 3)), days);
        assertTrue(!days.contains(LocalDate.of(2026, 12, 1)), "ngày theo giờ VN, không theo UTC");
        // 3/12, 2/12 liên tiếp; 1/12 trống → chuỗi 2, tổng 4
        assertEquals(new ActivitySummary(2, 4), ActivityDaysService.summarize(days, TODAY));
    }
}
