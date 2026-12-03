package com.example.fitchallenge.service;

import com.example.fitchallenge.Entity.DailyTrainingLog;
import com.example.fitchallenge.Entity.PersonalizedPlanDetail;
import com.example.fitchallenge.Entity.TrainingPlanDetail;
import com.example.fitchallenge.Entity.UserTraining;
import com.example.fitchallenge.repository.DailyTrainingLogRepository;
import com.example.fitchallenge.repository.PersonalizedPlanDetailRepository;
import com.example.fitchallenge.repository.TrainingPlanDetailRepository;
import com.example.fitchallenge.repository.UserTrainingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Tính % hoàn thành của một UserTraining và lưu vào cột completion_percentage.
 *
 * Định nghĩa: số lượt bài đã tập (mỗi cặp ngày-tập × bài, status COMPLETED) chia cho
 * tổng số lượt bài trong toàn bộ thời lượng plan. Lịch cá nhân lặp theo chu kỳ
 * (ngày-nội-dung 1..N), nên ngày thứ d của plan dùng nội dung ((d-1) % N) + 1.
 *
 * Trước đây cột này không bao giờ được cập nhật (luôn 0) → Home, admin và tab Tập
 * đều hiện tiến độ 0%.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TrainingProgressService {

    private final UserTrainingRepository userTrainingRepository;
    private final PersonalizedPlanDetailRepository personalizedPlanDetailRepository;
    private final TrainingPlanDetailRepository trainingPlanDetailRepository;
    private final DailyTrainingLogRepository dailyTrainingLogRepository;

    /** Tính lại cho UserTraining mới nhất của user ứng với plan template này (gọi sau khi lưu log). */
    @Transactional
    public void recalculateForPlan(Long userId, Long trainingPlanId) {
        userTrainingRepository.findUserTrainingDetailsByUserId(userId).stream()
                .filter(ut -> ut.getTrainingPlan() != null
                        && Objects.equals(ut.getTrainingPlan().getTpId(), trainingPlanId))
                .max(Comparator.comparing(UserTraining::getUtId))
                .ifPresent(this::recalculate);
    }

    /** Tính lại, lưu vào entity nếu thay đổi, và trả về giá trị mới (0–100, làm tròn 1 chữ số). */
    @Transactional
    public double recalculate(UserTraining ut) {
        double pct = compute(ut);
        Double old = ut.getCompletionPercentage();
        if (old == null || Math.abs(old - pct) > 0.05) {
            ut.setCompletionPercentage(pct);
            userTrainingRepository.save(ut);
        }
        return pct;
    }

    /** Chỉ tính, không ghi DB — dùng được trong transaction readOnly. */
    public double compute(UserTraining ut) {
        if (ut.getUser() == null || ut.getTrainingPlan() == null) return 0.0;
        Long userId = ut.getUser().getId();
        Long tpId = ut.getTrainingPlan().getTpId();

        // Số bài theo từng ngày-nội-dung
        Map<Integer, Long> perContentDay = personalizedPlanDetailRepository.findByUser_Id(userId).stream()
                .filter(p -> Objects.equals(p.getUtId(), ut.getUtId()))
                .collect(Collectors.groupingBy(p -> dayOf(p.getDayNumber()), Collectors.counting()));
        if (perContentDay.isEmpty()) {
            List<TrainingPlanDetail> template = trainingPlanDetailRepository.findByTrainingPlan_TpId(tpId);
            perContentDay = template.stream()
                    .collect(Collectors.groupingBy(d -> dayOf(d.getDayNumber()), Collectors.counting()));
        }
        if (perContentDay.isEmpty()) return 0.0;
        int contentDays = Collections.max(perContentDay.keySet());

        int durationDays = durationDays(ut, contentDays);
        long totalSlots = 0;
        for (int d = 1; d <= durationDays; d++) {
            totalSlots += perContentDay.getOrDefault(((d - 1) % contentDays) + 1, 0L);
        }
        if (totalSlots == 0) return 0.0;

        LocalDate start = ut.getStartDate();
        LocalDate end = ut.getEndDate();
        Set<String> done = new HashSet<>();
        for (DailyTrainingLog l : dailyTrainingLogRepository.findByUser_IdAndTrainingPlan_TpId(userId, tpId)) {
            if (l.getStatus() != DailyTrainingLog.DailyTrainingStatus.COMPLETED || l.getExercise() == null) continue;
            LocalDate date = l.getTrainingDate();
            if (date != null) {
                if (start != null && date.isBefore(start)) continue;
                if (end != null && date.isAfter(end)) continue;
                done.add(date + ":" + l.getExercise().getId());
            } else {
                done.add("day" + l.getDayNumber() + ":" + l.getExercise().getId());
            }
        }
        double pct = Math.min(100.0, done.size() * 100.0 / totalSlots);
        return Math.round(pct * 10.0) / 10.0;
    }

    private static int dayOf(Integer dayNumber) {
        return dayNumber != null && dayNumber > 0 ? dayNumber : 1;
    }

    private static int durationDays(UserTraining ut, int contentDays) {
        if (ut.getStartDate() != null && ut.getEndDate() != null && !ut.getEndDate().isBefore(ut.getStartDate())) {
            return (int) ChronoUnit.DAYS.between(ut.getStartDate(), ut.getEndDate()) + 1;
        }
        if (ut.getTotalWeeks() != null && ut.getTotalWeeks() > 0) return ut.getTotalWeeks() * 7;
        return contentDays;
    }
}
