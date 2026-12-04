package com.example.fitchallenge.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

/**
 * Mục tiêu tuần lấy từ kế hoạch tập đang chạy (QA-30, QA-27 phần BE; N5, "Dữ liệu thực tế").
 *
 * <p>Trước đây Tổng quan ghi cứng "Hoàn thành 5 buổi tập" và "Đốt 3.000 kcal" cho mọi người. Lịch cơ bản
 * 4 buổi/tuần với ~50 kcal/buổi thì mục tiêu đốt không bao giờ đạt. Giờ mục tiêu = những gì kế hoạch
 * của chính người dùng xếp trong cùng cửa sổ 7 ngày mà phần "đã làm" đang đếm (hôm nay và 6 ngày trước):</p>
 * <ul>
 *   <li>số buổi = số ngày trong cửa sổ mà kế hoạch có ít nhất 1 bài;</li>
 *   <li>kcal = tổng {@code personalized_plan_details.estimated_calories} của các bài đó — chính là số mà màn
 *       Tập dùng làm "Kcal dự kiến" và làm gốc để tính kcal đã đốt khi tập xong, nên hai vế cùng thước đo.</li>
 * </ul>
 *
 * <p>Ngày kế hoạch = (ngày − ngày bắt đầu) + 1 như màn Tập ({@code TrainingView.tsx}), rồi lặp theo chu kỳ nội
 * dung. Chu kỳ = ngày lớn nhất có bài, hoặc lớn hơn nếu bảng buổi tập ({@code user_training_sessions}) có ngày
 * nghỉ ở cuối tuần. (Màn Tập hiện chỉ lấy ngày lớn nhất có bài nên chu kỳ 6 ngày khi ngày 7 nghỉ — lệch, ghi
 * thành việc riêng QA-30b làn ui.) Các ngày trước ngày bắt đầu cũng được suy ra theo
 * chu kỳ, để người mới tạo kế hoạch hôm nay thấy nhịp đủ một tuần ("4 buổi") thay vì "1 buổi".</p>
 *
 * <p>Không có kế hoạch, thiếu ngày bắt đầu hoặc kế hoạch không có bài nào → {@link #EMPTY}: không đặt mục tiêu
 * buổi/kcal (không bịa số).</p>
 */
public final class WeeklyPlanTargets {

    /** Kết quả: số buổi và tổng kcal dự kiến trong cửa sổ 7 ngày. */
    public record Result(int sessions, int kcal) {
        public boolean hasPlan() { return sessions > 0; }
    }

    /** Một bài trong kế hoạch: ngày (1-based) và kcal ước tính (có thể null). */
    public record PlannedExercise(Integer dayNumber, Integer estimatedCalories) { }

    public static final Result EMPTY = new Result(0, 0);
    public static final int WINDOW_DAYS = 7;

    private WeeklyPlanTargets() { }

    /**
     * @param planStart        ngày bắt đầu kế hoạch ({@code user_training.start_date}); null → {@link #EMPTY}
     * @param exercises        các bài của kế hoạch đang chạy
     * @param sessionMaxDay    ngày lớn nhất trong {@code user_training_sessions} của kế hoạch (0 nếu không có)
     * @param today            ngày cuối của cửa sổ (cửa sổ = today − 6 … today)
     */
    public static Result compute(LocalDate planStart, Collection<PlannedExercise> exercises,
                                 int sessionMaxDay, LocalDate today) {
        if (planStart == null || today == null || exercises == null || exercises.isEmpty()) return EMPTY;

        Map<Integer, Integer> kcalByDay = new HashMap<>();
        int maxDay = 0;
        for (PlannedExercise e : exercises) {
            if (e == null || e.dayNumber() == null || e.dayNumber() < 1) continue;
            int day = e.dayNumber();
            int kcal = e.estimatedCalories() != null ? Math.max(0, e.estimatedCalories()) : 0;
            kcalByDay.merge(day, kcal, Integer::sum);
            maxDay = Math.max(maxDay, day);
        }
        if (kcalByDay.isEmpty()) return EMPTY;
        int cycle = Math.max(maxDay, Math.max(0, sessionMaxDay));

        int sessions = 0;
        int kcal = 0;
        LocalDate from = today.minusDays(WINDOW_DAYS - 1L);
        for (int i = 0; i < WINDOW_DAYS; i++) {
            LocalDate d = from.plusDays(i);
            long planDay = ChronoUnit.DAYS.between(planStart, d) + 1; // có thể ≤ 0 (trước ngày bắt đầu)
            int contentDay = (int) Math.floorMod(planDay - 1, (long) cycle) + 1;
            Integer dayKcal = kcalByDay.get(contentDay);
            if (dayKcal != null) {
                sessions++;
                kcal += dayKcal;
            }
        }
        return new Result(sessions, kcal);
    }
}
