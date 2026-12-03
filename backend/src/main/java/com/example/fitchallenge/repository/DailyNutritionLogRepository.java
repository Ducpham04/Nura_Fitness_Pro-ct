package com.example.fitchallenge.repository;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface DailyNutritionLogRepository extends JpaRepository<DailyNutritionLog, Long> {
    List<DailyNutritionLog> findByUserAndTrackingDate(User user, LocalDate trackingDate);
    List<DailyNutritionLog> findByUser_IdAndTrackingDateBetween(Long userId, LocalDate startDate, LocalDate endDate);

    /**
     * Ngày log bữa ăn gần nhất theo từng user (batch, tránh N+1): [userId, maxTrackingDate]
     */
    @org.springframework.data.jpa.repository.Query(
        "SELECT l.user.id, MAX(l.trackingDate) FROM DailyNutritionLog l GROUP BY l.user.id")
    List<Object[]> lastLogDateByUser();

    /**
     * Ngày ghi và thời điểm tạo của các bữa > 0 kcal — dùng tính chuỗi/ngày hoạt động (QA-25).
     * Mỗi phần tử: [trackingDate (LocalDate), createdAt (ZonedDateTime, có thể null)].
     * Dùng createdAt đổi sang giờ VN vì trackingDate đang ghi theo ngày máy chủ (UTC, DATA-10).
     */
    @org.springframework.data.jpa.repository.Query(
        "SELECT DISTINCT l.trackingDate, l.createdAt FROM DailyNutritionLog l " +
        "WHERE l.user.id = :userId AND l.calories > 0")
    List<Object[]> findLoggedDates(@org.springframework.data.repository.query.Param("userId") Long userId);
}
