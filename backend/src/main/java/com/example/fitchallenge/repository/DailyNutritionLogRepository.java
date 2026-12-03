package com.example.fitchallenge.repository;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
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

    /** Các ngày có ghi log dinh dưỡng (từ ngày since) — dùng tính chuỗi duy trì. */
    @Query("SELECT DISTINCT n.trackingDate FROM DailyNutritionLog n WHERE n.user.id = :userId AND n.trackingDate >= :since")
    List<LocalDate> findTrackingDatesSince(@Param("userId") Long userId, @Param("since") LocalDate since);
}
