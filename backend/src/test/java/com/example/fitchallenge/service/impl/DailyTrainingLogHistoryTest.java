package com.example.fitchallenge.service.impl;

import com.example.fitchallenge.Entity.DailyTrainingLog;
import com.example.fitchallenge.Entity.DailyTrainingLog.DailyTrainingStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * DATA-11: tập lại cùng "ngày N" ở tuần sau phải tạo bản ghi mới, không ghi đè lịch sử tuần trước.
 */
class DailyTrainingLogHistoryTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 9);

    private static DailyTrainingLog log(long id, LocalDate date, DailyTrainingStatus status) {
        DailyTrainingLog l = new DailyTrainingLog();
        l.setDtlId(id);
        l.setTrainingDate(date);
        l.setStatus(status);
        l.setCreatedAt(ZonedDateTime.of(date.atStartOfDay(), java.time.ZoneOffset.UTC).plusMinutes(id));
        return l;
    }

    @Test
    void noExistingLog_createsNew() {
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(), TODAY));
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(null, TODAY));
    }

    @Test
    void completedLastWeek_isHistory_createsNewRecord() {
        DailyTrainingLog lastWeek = log(1, TODAY.minusDays(7), DailyTrainingStatus.COMPLETED);
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(lastWeek), TODAY),
                "log tuần trước đã COMPLETED phải giữ nguyên, lần tập hôm nay là bản ghi mới");
    }

    @Test
    void skippedOnEarlierDay_isHistory_createsNewRecord() {
        DailyTrainingLog skipped = log(1, TODAY.minusDays(1), DailyTrainingStatus.SKIPPED);
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(skipped), TODAY));
    }

    @Test
    void sameDayRecord_isUpdated_evenIfCompleted() {
        DailyTrainingLog lastWeek = log(1, TODAY.minusDays(7), DailyTrainingStatus.COMPLETED);
        DailyTrainingLog today = log(2, TODAY, DailyTrainingStatus.COMPLETED);
        assertSame(today, DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(lastWeek, today), TODAY));
    }

    @Test
    void placeholderNotStarted_isReusedInsteadOfDuplicated() {
        // Dòng NOT_STARTED do hệ thống tạo sẵn cho ngày kế hoạch (có thể khác hôm nay)
        DailyTrainingLog history = log(1, TODAY.minusDays(7), DailyTrainingStatus.COMPLETED);
        DailyTrainingLog placeholder = log(2, TODAY.minusDays(1), DailyTrainingStatus.NOT_STARTED);
        assertSame(placeholder, DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(history, placeholder), TODAY));
    }

    @Test
    void inProgressLastWeek_isHistory_createsNewRecord() {
        DailyTrainingLog unfinished = log(1, TODAY.minusDays(7), DailyTrainingStatus.IN_PROGRESS);
        unfinished.setSetsCompleted(2);
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(unfinished), TODAY),
                "buổi tập dở tuần trước là lịch sử, không ghi đè");
    }

    @Test
    void notStartedWithData_isNotReused() {
        DailyTrainingLog withData = log(1, TODAY.minusDays(2), DailyTrainingStatus.NOT_STARTED);
        withData.setActualDurationMinutes(15);
        assertNull(DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(withData), TODAY));
    }

    @Test
    void sameDayDuplicates_newestWins() {
        DailyTrainingLog a = log(5, TODAY, DailyTrainingStatus.IN_PROGRESS);
        DailyTrainingLog b = log(9, TODAY, DailyTrainingStatus.COMPLETED);
        assertSame(b, DailyTrainingLogServiceImpl.pickLogToUpdate(List.of(a, b), TODAY));
    }
}
