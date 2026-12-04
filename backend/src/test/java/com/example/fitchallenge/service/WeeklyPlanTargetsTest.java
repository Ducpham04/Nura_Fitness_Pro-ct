package com.example.fitchallenge.service;

import com.example.fitchallenge.service.WeeklyPlanTargets.PlannedExercise;
import com.example.fitchallenge.service.WeeklyPlanTargets.Result;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;

/** QA-30 / QA-27: mục tiêu tuần (số buổi, kcal đốt) lấy từ kế hoạch thật, không ghi cứng 5 buổi / 3.000 kcal. */
class WeeklyPlanTargetsTest {

    private static final LocalDate START = LocalDate.of(2026, 12, 1);

    /** Lịch cơ bản 4 buổi/tuần (ngày 1, 3, 5, 6), mỗi buổi 4 bài ~13 kcal, ngày 7 nghỉ. */
    private static List<PlannedExercise> fourSessionWeek() {
        List<PlannedExercise> list = new ArrayList<>();
        for (int day : new int[]{1, 3, 5, 6}) {
            list.add(new PlannedExercise(day, 13));
            list.add(new PlannedExercise(day, 13));
            list.add(new PlannedExercise(day, 12));
            list.add(new PlannedExercise(day, 13));
        }
        return list;
    }

    @Test
    void fullWeekInsidePlan_countsPlannedSessionsAndSumsTheirKcal() {
        Result r = WeeklyPlanTargets.compute(START, fourSessionWeek(), 7, START.plusDays(6));
        assertEquals(4, r.sessions());
        assertEquals(4 * 51, r.kcal());
    }

    @Test
    void planCreatedToday_stillShowsTheWeeklyRhythmOfThePlan() {
        // Cửa sổ 7 ngày phần lớn rơi trước ngày bắt đầu → suy theo chu kỳ, vẫn 4 buổi chứ không phải 1.
        Result r = WeeklyPlanTargets.compute(START, fourSessionWeek(), 7, START);
        assertEquals(4, r.sessions());
        assertEquals(204, r.kcal());
    }

    @Test
    void anySevenDayWindow_ofASevenDayCycle_hasTheSameTargets() {
        for (int offset = 0; offset < 30; offset++) {
            Result r = WeeklyPlanTargets.compute(START, fourSessionWeek(), 7, START.plusDays(offset));
            assertEquals(4, r.sessions(), "offset " + offset);
            assertEquals(204, r.kcal(), "offset " + offset);
        }
    }

    @Test
    void trailingRestDay_fromSessionsTable_keepsCycleAtSevenDays() {
        // Bài chỉ tới ngày 6; nếu lấy chu kỳ 6 ngày thì cửa sổ 7 ngày sẽ đếm trùng 1 buổi (5 buổi).
        Result withSessions = WeeklyPlanTargets.compute(START, fourSessionWeek(), 7, START.plusDays(6));
        assertEquals(4, withSessions.sessions());
        Result withoutSessions = WeeklyPlanTargets.compute(START, fourSessionWeek(), 0, START.plusDays(6));
        assertEquals(5, withoutSessions.sessions()); // ghi lại hành vi khi thiếu bảng buổi tập
    }

    @Test
    void multiWeekPlan_usesTheDaysOfTheCurrentWeek() {
        List<PlannedExercise> list = new ArrayList<>();
        // Tuần 1: 3 buổi 100 kcal; tuần 2: 5 buổi 150 kcal (ngày 8..12), ngày 14 nghỉ.
        for (int d : new int[]{1, 3, 5}) list.add(new PlannedExercise(d, 100));
        for (int d = 8; d <= 12; d++) list.add(new PlannedExercise(d, 150));
        Result week2 = WeeklyPlanTargets.compute(START, list, 14, START.plusDays(13));
        assertEquals(5, week2.sessions());
        assertEquals(750, week2.kcal());
    }

    @Test
    void missingOrNegativeCalories_countSessionButAddNoKcal() {
        List<PlannedExercise> list = List.of(
                new PlannedExercise(1, null), new PlannedExercise(2, -40), new PlannedExercise(3, 60),
                new PlannedExercise(null, 999), new PlannedExercise(0, 999));
        Result r = WeeklyPlanTargets.compute(START, list, 7, START.plusDays(6));
        assertEquals(3, r.sessions());
        assertEquals(60, r.kcal());
    }

    @Test
    void noPlanData_returnsEmptyAndNoTarget() {
        assertSame(WeeklyPlanTargets.EMPTY, WeeklyPlanTargets.compute(null, fourSessionWeek(), 7, START));
        assertSame(WeeklyPlanTargets.EMPTY, WeeklyPlanTargets.compute(START, List.of(), 7, START));
        assertSame(WeeklyPlanTargets.EMPTY, WeeklyPlanTargets.compute(START, null, 7, START));
        assertSame(WeeklyPlanTargets.EMPTY,
                WeeklyPlanTargets.compute(START, List.of(new PlannedExercise(null, 50)), 7, START));
        assertFalse(WeeklyPlanTargets.EMPTY.hasPlan());
    }
}
