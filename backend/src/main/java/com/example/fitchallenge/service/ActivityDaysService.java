package com.example.fitchallenge.service;

import com.example.fitchallenge.Entity.DailyTrainingLog;
import com.example.fitchallenge.Entity.UserChallenge;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.DailyTrainingLogRepository;
import com.example.fitchallenge.repository.UserChallengeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * "Ngày hoạt động" của người dùng (QA-25, T3, T5): một ngày (giờ Việt Nam) được tính là hoạt động khi có
 * ít nhất 1 bài tập COMPLETED (một bài trong buổi cũng tính — log lưu theo từng bài), hoặc 1 bữa ăn đã ghi
 * (> 0 kcal), hoặc 1 thử thách hoàn thành.
 *
 * <p>Tính lúc đọc từ dữ liệu thật, đếm theo ngày duy nhất: lưu lại cùng buổi, ghi 2 bữa hay xong 2 thử thách
 * trong một ngày vẫn chỉ là 1 ngày (sửa luôn lỗi streak bị ngắt của DATA-12). Không ghi gì xuống DB nên
 * không có chuyện cộng trùng.</p>
 *
 * <p>Chuỗi duy trì = số ngày hoạt động liên tiếp kết thúc ở hôm nay; nếu hôm nay chưa hoạt động thì chuỗi
 * kết thúc ở hôm qua vẫn được giữ (người dùng còn cả ngày hôm nay để nối chuỗi).</p>
 */
@Service
public class ActivityDaysService {

    public static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private final DailyTrainingLogRepository trainingLogRepository;
    private final DailyNutritionLogRepository nutritionLogRepository;
    private final UserChallengeRepository userChallengeRepository;

    public ActivityDaysService(DailyTrainingLogRepository trainingLogRepository,
                               DailyNutritionLogRepository nutritionLogRepository,
                               UserChallengeRepository userChallengeRepository) {
        this.trainingLogRepository = trainingLogRepository;
        this.nutritionLogRepository = nutritionLogRepository;
        this.userChallengeRepository = userChallengeRepository;
    }

    /** Kết quả: chuỗi hiện tại và tổng số ngày hoạt động. */
    public record ActivitySummary(int currentStreak, int totalActiveDays) {}

    @Transactional(readOnly = true)
    public ActivitySummary summarize(Long userId) {
        return summarize(activeDates(userId), LocalDate.now(VN));
    }

    /** Tập các ngày hoạt động (giờ VN) của user, đã bỏ trùng. */
    @Transactional(readOnly = true)
    public Set<LocalDate> activeDates(Long userId) {
        Set<LocalDate> days = new TreeSet<>();
        if (userId == null) return days;

        // Buổi tập: ưu tiên ngày thật lúc bấm hoàn thành (tập bù ngày cũ vẫn tính vào hôm tập),
        // không có completedAt thì dùng ngày của buổi.
        List<Object[]> training = trainingLogRepository.findActivityDates(
                userId, DailyTrainingLog.DailyTrainingStatus.COMPLETED);
        if (training != null) {
            for (Object[] row : training) {
                LocalDate d = trainingDay(
                        row.length > 0 ? (LocalDate) row[0] : null,
                        row.length > 1 ? (ZonedDateTime) row[1] : null);
                if (d != null) days.add(d);
            }
        }

        // Bữa ăn: trackingDate đang theo ngày máy chủ (UTC — DATA-10) nên ưu tiên lúc ghi đổi sang giờ VN,
        // để bữa ghi 00:00–06:59 giờ VN không bị tính sang hôm qua; không có createdAt thì dùng trackingDate.
        List<Object[]> meals = nutritionLogRepository.findLoggedDates(userId);
        if (meals != null) {
            for (Object[] row : meals) {
                LocalDate d = trainingDay(
                        row.length > 0 ? (LocalDate) row[0] : null,
                        row.length > 1 ? (ZonedDateTime) row[1] : null);
                if (d != null) days.add(d);
            }
        }

        List<UserChallenge> challenges = userChallengeRepository.findByUser_Id(userId);
        if (challenges != null) {
            for (UserChallenge uc : challenges) {
                if (uc.getStatus() == UserChallenge.UserChallengeStatus.SUCCESS && uc.getCompletedAt() != null) {
                    days.add(toVnDate(uc.getCompletedAt()));
                }
            }
        }
        return days;
    }

    /** Ngày giờ VN của thời điểm thật (nếu có), không thì ngày lưu sẵn. */
    static LocalDate trainingDay(LocalDate storedDate, ZonedDateTime happenedAt) {
        if (happenedAt != null) return toVnDate(happenedAt);
        return storedDate;
    }

    static LocalDate toVnDate(ZonedDateTime t) {
        return t.withZoneSameInstant(VN).toLocalDate();
    }

    /** Hàm thuần để test: chuỗi + tổng ngày từ tập ngày hoạt động và "hôm nay" (giờ VN). */
    public static ActivitySummary summarize(Collection<LocalDate> activeDays, LocalDate today) {
        if (activeDays == null || activeDays.isEmpty() || today == null) return new ActivitySummary(0, 0);
        TreeSet<LocalDate> days = new TreeSet<>(activeDays);
        // Ngày "tương lai" (lệch giờ máy chủ, dòng ghi trước cho ngày mai) không tính.
        Set<LocalDate> upToToday = days.headSet(today, true);
        int total = upToToday.size();

        LocalDate cursor;
        if (upToToday.contains(today)) cursor = today;
        else if (upToToday.contains(today.minusDays(1))) cursor = today.minusDays(1);
        else return new ActivitySummary(0, total);

        int streak = 0;
        while (upToToday.contains(cursor)) {
            streak++;
            cursor = cursor.minusDays(1);
        }
        return new ActivitySummary(streak, total);
    }
}
