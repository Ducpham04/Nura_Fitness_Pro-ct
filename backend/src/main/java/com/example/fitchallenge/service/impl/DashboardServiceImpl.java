package com.example.fitchallenge.service.impl;

import com.example.fitchallenge.DTO.DashboardDTO;
import com.example.fitchallenge.Entity.*;
import com.example.fitchallenge.repository.*;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.fitchallenge.Entity.PersonalizedMealDetail;
import com.example.fitchallenge.Entity.PersonalizedNutritionPlan;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final UserRepository userRepository;
    private final com.example.fitchallenge.service.TrainingProgressService trainingProgressService;
    private final com.example.fitchallenge.repository.AiTokenLogRepository aiTokenLogRepository;
    private final UserChallengeRepository userChallengeRepository;
    private final ChallengeRepository challengeRepository;
    private final TrainingPlanRepository trainingPlanRepository;
    private final UserTrainingRepository userTrainingRepository;
    private final PersonalizedNutritionPlanRepository personalizedNutritionPlanRepository;
    private final DailyNutritionLogRepository dailyNutritionLogRepository;
    private final RewardRepository rewardRepository;
    private final RewardRedemptionRepository rewardRedemptionRepository;
    private final UserBodyProfileRepository userBodyProfileRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final BodyMetricHistoryRepository bodyMetricHistoryRepository;
    private final DailyTrainingLogRepository dailyTrainingLogRepository;
    private final BudgetTrackingRepository budgetTrackingRepository;
    private final PersonalizedPlanDetailRepository personalizedPlanDetailRepository;
    private final PersonalizedMealDetailRepository personalizedMealDetailRepository;

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.UserStatsResponse getUserStats(String period) {
        ZonedDateTime startDate = getStartDate(period);

        // COUNT queries — không load toàn bảng users vào memory
        long totalUsers    = userRepository.count();
        long activeUsers   = userRepository.countByStatusIgnoreCase("active");
        long inactiveUsers = userRepository.countByStatusIgnoreCase("inactive");
        long bannedUsers   = userRepository.countByStatusIgnoreCase("banned");

        // Daily new users — chỉ tải bản ghi trong khoảng period
        List<DashboardDTO.DailyUserCount> dailyNewUsers = new ArrayList<>();
        if (startDate != null) {
            List<User> users = userRepository.findByCreatedAtAfter(startDate);
            Map<String, Long> dailyCount = users.stream()
                    .filter(u -> u.getCreatedAt() != null)
                    .collect(Collectors.groupingBy(
                            u -> u.getCreatedAt().toLocalDate().toString(),
                            Collectors.counting()
                    ));
            dailyCount.forEach((date, count) -> {
                DashboardDTO.DailyUserCount dailyUserCount = new DashboardDTO.DailyUserCount();
                dailyUserCount.setDate(date);
                dailyUserCount.setCount(count);
                dailyNewUsers.add(dailyUserCount);
            });
        }

        // Daily active users (users who logged in) — chỉ tải bản ghi trong khoảng period
        List<DashboardDTO.DailyActiveUsers> dailyActiveUsers = new ArrayList<>();
        if (startDate != null) {
            List<User> activeUsersList = userRepository.findByLastLoginAtAfter(startDate);
            Map<String, Long> dailyActiveCount = activeUsersList.stream()
                    .filter(u -> u.getLastLoginAt() != null)
                    .collect(Collectors.groupingBy(
                            u -> u.getLastLoginAt().toLocalDate().toString(),
                            Collectors.counting()
                    ));
            dailyActiveCount.forEach((date, count) -> {
                DashboardDTO.DailyActiveUsers dailyActiveUser = new DashboardDTO.DailyActiveUsers();
                dailyActiveUser.setDate(date);
                dailyActiveUser.setCount(count);
                dailyActiveUsers.add(dailyActiveUser);
            });
        }

        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime todayStart = now.toLocalDate().atStartOfDay(now.getZone());
        ZonedDateTime weekStart  = todayStart.minusDays(7);
        ZonedDateTime monthStart = todayStart.withDayOfMonth(1);

        long loggedInToday     = userRepository.countByLastLoginAtAfter(todayStart);
        long loggedInThisWeek  = userRepository.countByLastLoginAtAfter(weekStart);
        long loggedInThisMonth = userRepository.countByLastLoginAtAfter(monthStart);

        // Recent registrations & logins (top 10 mỗi loại)
        org.springframework.data.domain.Pageable top10 = org.springframework.data.domain.PageRequest.of(0, 10);
        List<DashboardDTO.RecentUserSummary> recentRegs = userRepository.findRecentRegistrations(top10)
                .stream().map(this::toRecentSummary).collect(Collectors.toList());
        List<DashboardDTO.RecentUserSummary> recentLogins = userRepository.findRecentLogins(top10)
                .stream().map(this::toRecentSummary).collect(Collectors.toList());

        // Daily logins last 7 days — luôn tính bất kể period
        Map<String, Long> last7Map = userRepository.findLoginsLast7Days(weekStart).stream()
                .filter(u -> u.getLastLoginAt() != null)
                .collect(Collectors.groupingBy(
                        u -> u.getLastLoginAt().toLocalDate().toString(),
                        Collectors.counting()));
        // Đảm bảo đủ 7 ngày (kể cả ngày 0 login)
        List<DashboardDTO.DailyActiveUsers> dailyLast7 = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            String date = now.toLocalDate().minusDays(i).toString();
            DashboardDTO.DailyActiveUsers d = new DashboardDTO.DailyActiveUsers();
            d.setDate(date);
            d.setCount(last7Map.getOrDefault(date, 0L));
            dailyLast7.add(d);
        }

        DashboardDTO.UserStatsResponse userResponse = new DashboardDTO.UserStatsResponse();
        userResponse.setTotalUsers(totalUsers);
        userResponse.setActiveUsers(activeUsers);
        userResponse.setInactiveUsers(inactiveUsers);
        userResponse.setBannedUsers(bannedUsers);
        userResponse.setLoggedInToday(loggedInToday);
        userResponse.setLoggedInThisWeek(loggedInThisWeek);
        userResponse.setLoggedInThisMonth(loggedInThisMonth);
        userResponse.setDailyNewUsers(dailyNewUsers);
        userResponse.setDailyActiveUsers(dailyActiveUsers);
        userResponse.setRecentRegistrations(recentRegs);
        userResponse.setRecentLogins(recentLogins);
        userResponse.setDailyLoginsLast7Days(dailyLast7);
        return userResponse;
    }

    private DashboardDTO.RecentUserSummary toRecentSummary(User u) {
        return DashboardDTO.RecentUserSummary.builder()
                .userId(u.getId())
                .fullName(u.getFullName() != null ? u.getFullName() : u.getUserName())
                .email(u.getEmail())
                .aiPackageCode(u.getAiPackage() != null ? u.getAiPackage().getCode() : "FREE")
                .createdAt(u.getCreatedAt() != null ? u.getCreatedAt().toString() : null)
                .lastLoginAt(u.getLastLoginAt() != null ? u.getLastLoginAt().toString() : null)
                .role(u.getRole() != null ? u.getRole().getRoleName() : "USER")
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.ChallengeStatsResponse getChallengeStats(String period) {
        ZonedDateTime startDate = getStartDate(period);

        // COUNT queries — không load toàn bảng vào memory
        long totalChallenges  = challengeRepository.count();
        long activeChallenges = challengeRepository.countByStatus(
                com.example.fitchallenge.Entity.Challenges.Status.ACTIVE);

        // Submissions — chỉ tải bản ghi trong khoảng period
        List<UserChallenge> allSubmissions = startDate != null
                ? userChallengeRepository.findBySubmittedAtAfter(startDate)
                : userChallengeRepository.findAll();
        
        long totalSubmissions = allSubmissions.size();
        long completedSubmissions = allSubmissions.stream()
                .filter(uc -> uc.getStatus() == UserChallenge.UserChallengeStatus.SUCCESS)
                .count();
        long pendingSubmissions = allSubmissions.stream()
                .filter(uc -> uc.getStatus() == UserChallenge.UserChallengeStatus.PENDING)
                .count();
        long failedSubmissions = allSubmissions.stream()
                .filter(uc -> uc.getStatus() == UserChallenge.UserChallengeStatus.FAILED)
                .count();

        // Average score — guard mẫu số = 0 (không có submission nào có score) để tránh chia cho 0
        long scoreCount = allSubmissions.stream().filter(uc -> uc.getScore() != null).count();
        BigDecimal averageScore = scoreCount == 0
                ? BigDecimal.ZERO
                : allSubmissions.stream()
                        .filter(uc -> uc.getScore() != null)
                        .map(uc -> BigDecimal.valueOf(uc.getScore()))
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(scoreCount), 2, RoundingMode.HALF_UP);

        // Average confidence — guard tương tự
        long confidenceCount = allSubmissions.stream().filter(uc -> uc.getConfidence() != null).count();
        BigDecimal averageConfidence = confidenceCount == 0
                ? BigDecimal.ZERO
                : allSubmissions.stream()
                        .filter(uc -> uc.getConfidence() != null)
                        .map(uc -> BigDecimal.valueOf(uc.getConfidence()))
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(confidenceCount), 2, RoundingMode.HALF_UP);

        // Daily completed challenges
        List<DashboardDTO.DailyChallengeCount> dailyCompleted = new ArrayList<>();
        Map<String, Long> dailyCount = allSubmissions.stream()
                .filter(uc -> uc.getStatus() == UserChallenge.UserChallengeStatus.SUCCESS && 
                        uc.getCompletedAt() != null)
                .collect(Collectors.groupingBy(
                        uc -> uc.getCompletedAt().toLocalDate().toString(),
                        Collectors.counting()
                ));
        
        dailyCount.forEach((date, count) -> {
                DashboardDTO.DailyChallengeCount dailyChallengeCount = new DashboardDTO.DailyChallengeCount();
                dailyChallengeCount.setDate(date);
                dailyChallengeCount.setCount(count);
                dailyCompleted.add(dailyChallengeCount);
        });

        DashboardDTO.ChallengeStatsResponse response = new DashboardDTO.ChallengeStatsResponse();
        response.setTotalChallenges(totalChallenges);
        response.setActiveChallenges(activeChallenges);
        response.setTotalSubmissions(totalSubmissions);
        response.setCompletedSubmissions(completedSubmissions);
        response.setPendingSubmissions(pendingSubmissions);
        response.setFailedSubmissions(failedSubmissions);
        response.setAverageScore(averageScore);
        response.setAverageConfidence(averageConfidence);
        response.setDailyCompleted(dailyCompleted);
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.TrainingStatsResponse getTrainingStats(String period) {
        ZonedDateTime startDate = getStartDate(period);

        // COUNT queries — tất cả plans đều có createdAt, activePlans ≈ totalPlans
        long totalPlans  = trainingPlanRepository.count();
        long activePlans = totalPlans; // TrainingPlan chưa có status field; mọi plan đều "active"

        // UserTrainings — chỉ tải bản ghi trong khoảng period
        List<UserTraining> allUserTrainings = startDate != null
                ? userTrainingRepository.findByStartDateAfter(startDate.toLocalDate())
                : userTrainingRepository.findAll();
        
        long totalParticipants = allUserTrainings.size();
        long completedParticipants = allUserTrainings.stream()
                .filter(ut -> "completed".equalsIgnoreCase(ut.getStatus()))
                .count();

        // Average completion rate
        double averageCompletionRate = allUserTrainings.stream()
                .filter(ut -> ut.getCompletionPercentage() != null)
                .mapToDouble(UserTraining::getCompletionPercentage)
                .average()
                .orElse(0.0);

        // Top completed plans
        Map<Long, List<UserTraining>> planGroups = allUserTrainings.stream()
                .filter(ut -> ut.getTrainingPlan() != null)
                .collect(Collectors.groupingBy(
                        ut -> ut.getTrainingPlan().getTpId()
                ));

        List<DashboardDTO.PlanCompletionStats> topCompletedPlans = planGroups.entrySet().stream()
                .map(entry -> {
                    Long planId = entry.getKey();
                    List<UserTraining> trainings = entry.getValue();
                    TrainingPlan plan = trainings.get(0).getTrainingPlan();
                    
                    long completed = trainings.stream()
                            .filter(ut -> "completed".equalsIgnoreCase(ut.getStatus()))
                            .count();
                    
                    double completionRate = trainings.isEmpty() ? 0.0 :
                            (double) completed / trainings.size() * 100;
                    
                    DashboardDTO.PlanCompletionStats planStats = new DashboardDTO.PlanCompletionStats();
                    planStats.setPlanId(planId);
                    planStats.setPlanTitle(plan.getTitle());
                    planStats.setTotalParticipants((long) trainings.size());
                    planStats.setCompletedCount(completed);
                    planStats.setCompletionRate(completionRate);
                    return planStats;
                })
                .sorted((a, b) -> Double.compare(b.getCompletionRate(), a.getCompletionRate()))
                .limit(10)
                .collect(Collectors.toList());

        DashboardDTO.TrainingStatsResponse trainingResponse = new DashboardDTO.TrainingStatsResponse();
        trainingResponse.setTotalPlans(totalPlans);
        trainingResponse.setActivePlans(activePlans);
        trainingResponse.setTotalParticipants(totalParticipants);
        trainingResponse.setCompletedParticipants(completedParticipants);
        trainingResponse.setAverageCompletionRate(averageCompletionRate);
        trainingResponse.setTopCompletedPlans(topCompletedPlans);
        return trainingResponse;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.NutritionStatsResponse getNutritionStats(String period) {
        ZonedDateTime startDate = getStartDate(period);

        // COUNT queries — không load toàn bảng vào memory
        long totalPlans  = personalizedNutritionPlanRepository.count();
        long activePlans = personalizedNutritionPlanRepository.countByPlanStatus(
                PersonalizedNutritionPlan.PlanStatus.ACTIVE);

        // Distinct users có plan trong khoảng period
        long totalParticipants = startDate != null
                ? personalizedNutritionPlanRepository.countDistinctUsersByStartDateAfter(
                        startDate.toLocalDate())
                : personalizedNutritionPlanRepository.countDistinctUsers();

        // Average daily calories — AVG query thay vì findAll() + stream
        BigDecimal avgCalories = userBodyProfileRepository.avgRecommendedCalories();
        BigDecimal averageDailyCalories = avgCalories != null
                ? avgCalories.setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        // Tổng bữa đã ăn (đánh dấu was_eaten trong thực đơn) — trước đây gán cứng 0.
        long totalMealsCompleted = startDate != null
                ? personalizedMealDetailRepository.countByWasEatenTrueAndUpdatedAtAfter(startDate)
                : personalizedMealDetailRepository.countByWasEatenTrue();

        // Daily meals completed
        List<DashboardDTO.DailyMealCount> dailyMealsCompleted = new ArrayList<>();
        // TODO: Implement khi có meal completion tracking

        DashboardDTO.NutritionStatsResponse nutritionResponse = new DashboardDTO.NutritionStatsResponse();
        nutritionResponse.setTotalPlans(totalPlans);
        nutritionResponse.setActivePlans(activePlans);
        nutritionResponse.setTotalParticipants(totalParticipants);
        nutritionResponse.setAverageDailyCalories(averageDailyCalories);
        nutritionResponse.setTotalMealsCompleted(totalMealsCompleted);
        nutritionResponse.setDailyMealsCompleted(dailyMealsCompleted);
        return nutritionResponse;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.RewardStatsResponse getRewardStats(String period) {
        ZonedDateTime startDate = getStartDate(period);

        // COUNT queries — không load toàn bảng vào memory
        long totalRewards  = rewardRepository.count();
        long activeRewards = rewardRepository.countByStatusIgnoreCase("active");

        // Redemptions — chỉ tải bản ghi trong khoảng period
        List<RewardRedemption> allRedemptions = startDate != null
                ? rewardRedemptionRepository.findByCreatedAtAfter(startDate)
                : rewardRedemptionRepository.findAll();
        
        long totalRedemptions = allRedemptions.size();
        long pendingRedemptions = allRedemptions.stream()
                .filter(rr -> rr.getStatus() == RewardRedemption.RedemptionStatus.PENDING)
                .count();
        long fulfilledRedemptions = allRedemptions.stream()
                .filter(rr -> rr.getStatus() == RewardRedemption.RedemptionStatus.FULFILLED)
                .count();

        // Top rewards
        Map<Long, List<RewardRedemption>> rewardGroups = allRedemptions.stream()
                .filter(rr -> rr.getReward() != null)
                .collect(Collectors.groupingBy(
                        rr -> rr.getReward().getRewardId()
                ));

        List<DashboardDTO.TopReward> topRewards = rewardGroups.entrySet().stream()
                .map(entry -> {
                    Long rewardId = entry.getKey();
                    List<RewardRedemption> redemptions = entry.getValue();
                    Reward reward = redemptions.get(0).getReward();
                    
                    long redemptionCount = redemptions.size();
                    long totalStock = reward.getStock() != null ? reward.getStock() : 0;
                    long remainingStock = totalStock - redemptionCount;
                    
                    DashboardDTO.TopReward topReward = new DashboardDTO.TopReward();
                    topReward.setRewardId(rewardId);
                    topReward.setRewardName(reward.getName());
                    topReward.setRedemptionCount(redemptionCount);
                    topReward.setTotalStock(totalStock);
                    topReward.setRemainingStock(remainingStock);
                    return topReward;
                })
                .sorted((a, b) -> Long.compare(b.getRedemptionCount(), a.getRedemptionCount()))
                .limit(10)
                .collect(Collectors.toList());

        // Daily redemptions
        List<DashboardDTO.DailyRedemptionCount> dailyRedemptions = new ArrayList<>();
        Map<String, Long> dailyCount = allRedemptions.stream()
                .filter(rr -> rr.getCreatedAt() != null)
                .collect(Collectors.groupingBy(
                        rr -> rr.getCreatedAt().toLocalDate().toString(),
                        Collectors.counting()
                ));
        
        dailyCount.forEach((date, count) -> {
                DashboardDTO.DailyRedemptionCount dailyRedemptionCount = new DashboardDTO.DailyRedemptionCount();
                dailyRedemptionCount.setDate(date);
                dailyRedemptionCount.setCount(count);
                dailyRedemptions.add(dailyRedemptionCount);
        });

        DashboardDTO.RewardStatsResponse rewardResponse = new DashboardDTO.RewardStatsResponse();
        rewardResponse.setTotalRewards(totalRewards);
        rewardResponse.setActiveRewards(activeRewards);
        rewardResponse.setTotalRedemptions(totalRedemptions);
        rewardResponse.setPendingRedemptions(pendingRedemptions);
        rewardResponse.setFulfilledRedemptions(fulfilledRedemptions);
        rewardResponse.setTopRewards(topRewards);
        rewardResponse.setDailyRedemptions(dailyRedemptions);
        return rewardResponse;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.CustomerDashboardResponse getCustomerDashboard(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        UserBodyProfile profile = user.getUserBodyProfile();
        HealthProfile healthProfile = healthProfileRepository.findByUser(user).orElse(null);

        LocalDate today = LocalDate.now();
        ZonedDateTime todayStart = ZonedDateTime.now().withHour(0).withMinute(0).withSecond(0).withNano(0);

        // ── 1. User Summary ──────────────────────────────────────────────
        int points = user.getPoints() != null ? user.getPoints() : 0;
        // Level dựa trên XP tích luỹ (levelPoints) — KHÔNG tụt khi đổi thưởng.
        // User cũ chưa có levelPoints → fallback sang points để giữ nguyên level.
        int xp = user.getLevelPoints() != null ? user.getLevelPoints() : points;
        int level = Math.max(1, xp / 100 + 1);
        int currentExp = xp % 100;
        int nextLevelExp = 100;

        DashboardDTO.UserSummary userSummary = DashboardDTO.UserSummary.builder()
                .id(user.getId())
                .fullName(user.getFullName() != null ? user.getFullName() : user.getUserName())
                .avatarUrl(user.getLinkImage())
                .level(level)
                .currentExp(currentExp)
                .nextLevelExp(nextLevelExp)
                .streakDays(computeStreakDays(user.getId()))
                .totalActiveDays(activeDates(user.getId()).size())
                .build();

        // ── 2. Nutrition — đọc từ personalized_meal_details (was_eaten=true) ──
        // Đây là nguồn dữ liệu thực tế khi user đánh dấu "đã ăn" trong Diet tab.
        // Mục tiêu calo: TÍNH TƯƠI (BMR × hệ số vận động ± mục tiêu, có sàn an toàn)
        // thay vì tin recommendedCalories lưu sẵn — giá trị cũ trong DB bị tính với
        // hệ số 1.2 cho mọi user (bug switch activity), và TDEE thuần không ± mục tiêu
        // khiến vòng tròn calo lệch hẳn so với kế hoạch ăn AI kê.
        BigDecimal caloriesGoal = computeCaloriesGoal(profile);
        BigDecimal waterGoal = healthProfile != null && healthProfile.getWaterIntakeLitersPerDay() != null
                ? healthProfile.getWaterIntakeLitersPerDay() : BigDecimal.valueOf(2.5);

        BigDecimal caloriesConsumed = BigDecimal.ZERO;
        BigDecimal proteinConsumed  = BigDecimal.ZERO;
        BigDecimal carbsConsumed    = BigDecimal.ZERO;
        BigDecimal fatConsumed      = BigDecimal.ZERO;

        // Tìm plan dinh dưỡng active MỚI NHẤT (MAX pnpId) — tránh nhầm plan cũ
        Optional<PersonalizedNutritionPlan> activePlanOpt = personalizedNutritionPlanRepository
                .findActivePlanByUser(user);

        if (activePlanOpt.isPresent()) {
            PersonalizedNutritionPlan activePlan = activePlanOpt.get();
            // Tính dayNumber của hôm nay trong plan.
            // Plan lặp theo chu kỳ `durationDays` → "hôm nay" luôn nằm trong 1..dur,
            // đồng bộ với tab Dinh dưỡng (trước đây diff+1 vượt phạm vi → 0 kcal nạp).
            int dayNumber = 1;
            if (activePlan.getStartDate() != null) {
                long diff = today.toEpochDay() - activePlan.getStartDate().toEpochDay();
                int dur = (activePlan.getDurationDays() != null && activePlan.getDurationDays() > 0)
                        ? activePlan.getDurationDays() : 7;
                dayNumber = (int) (((diff % dur) + dur) % dur) + 1;
            }
            // Lấy các bữa đã ăn hôm nay
            List<PersonalizedMealDetail> eatenToday = personalizedMealDetailRepository
                    .findByPlanAndDay(activePlan, dayNumber)
                    .stream()
                    .filter(m -> Boolean.TRUE.equals(m.getWasEaten()))
                    .collect(Collectors.toList());

            caloriesConsumed = eatenToday.stream()
                    .mapToDouble(m -> m.getTotalCalories() != null ? m.getTotalCalories() : 0.0)
                    .mapToObj(BigDecimal::valueOf)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            proteinConsumed = eatenToday.stream()
                    .mapToDouble(m -> m.getTotalProtein() != null ? m.getTotalProtein() : 0.0)
                    .mapToObj(BigDecimal::valueOf)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            carbsConsumed = eatenToday.stream()
                    .mapToDouble(m -> m.getTotalCarbs() != null ? m.getTotalCarbs() : 0.0)
                    .mapToObj(BigDecimal::valueOf)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            fatConsumed = eatenToday.stream()
                    .mapToDouble(m -> m.getTotalFat() != null ? m.getTotalFat() : 0.0)
                    .mapToObj(BigDecimal::valueOf)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
        }

        // Fallback: đọc từ daily_nutrition_logs nếu có (log thủ công)
        List<DailyNutritionLog> todayNutritionLogs = dailyNutritionLogRepository
                .findByUserAndTrackingDate(user, today);
        if (caloriesConsumed.compareTo(BigDecimal.ZERO) == 0 && !todayNutritionLogs.isEmpty()) {
            caloriesConsumed = sum(todayNutritionLogs, DailyNutritionLog::getCalories);
            proteinConsumed  = sum(todayNutritionLogs, DailyNutritionLog::getProtein);
            carbsConsumed    = sum(todayNutritionLogs, DailyNutritionLog::getCarbs);
            fatConsumed      = sum(todayNutritionLogs, DailyNutritionLog::getFat);
        }

        // ── 3. Training logs hôm nay ─────────────────────────────────────
        List<DailyTrainingLog> todayLogs = dailyTrainingLogRepository
                .findByUser_IdAndTrainingDate(user.getId(), today);

        // Calories đốt hôm nay
        // Chỉ tính calories từ bài ĐÃ HOÀN THÀNH — không include PLANNED/NOT_STARTED
        int caloriesBurned = todayLogs.stream()
                .filter(l -> DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                .mapToInt(l -> l.getCaloriesBurned() != null ? l.getCaloriesBurned() : 0)
                .sum();

        // Số bài đã hoàn thành hôm nay
        long completedToday = todayLogs.stream()
                .filter(l -> DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                .count();

        // ── 4. Today workouts — lấy từ PersonalizedPlanDetail ────────────
        // Tìm active training để biết ngày trong plan
        Optional<UserTraining> activeTraining = userTrainingRepository
                .findTopByUser_IdAndStatusOrderByUtIdDesc(userId, "active");

        List<DashboardDTO.WorkoutPreview> workouts = new ArrayList<>();
        int scheduledToday = 0;
        int activePlanProgress = 0;
        int workoutsThisWeek = 0;
        int weeklyGoal = 5; // default

        if (activeTraining.isPresent()) {
            UserTraining ut = activeTraining.get();

            // % hoàn thành plan
            double progress;
            try {
                progress = trainingProgressService.compute(ut); // readOnly tx → không ghi DB
            } catch (Exception e) {
                progress = ut.getCompletionPercentage() != null ? ut.getCompletionPercentage() : 0.0;
            }
            activePlanProgress = (int) Math.round(progress);

            // Ngày hiện tại trong plan = số ngày từ startDate + 1, quy về ngày-nội-dung theo chu kỳ
            // (lịch cá nhân lặp lại 1..N). Trước đây đọc ut.currentDay — cột này không bao giờ được
            // cập nhật sau khi tạo plan (=1) → Home/AI Coach luôn hiện bài của NGÀY 1 mọi ngày.
            int currentDay = ut.getCurrentDay() != null ? ut.getCurrentDay() : 1;
            int contentDays = personalizedPlanDetailRepository.findByUser_Id(userId).stream()
                    .filter(p -> java.util.Objects.equals(p.getUtId(), ut.getUtId()) && p.getDayNumber() != null)
                    .mapToInt(PersonalizedPlanDetail::getDayNumber).max().orElse(0);
            if (ut.getStartDate() != null) {
                long dayInPlan = java.time.temporal.ChronoUnit.DAYS.between(ut.getStartDate(), today) + 1;
                if (dayInPlan >= 1 && contentDays > 0) {
                    currentDay = (int) (((dayInPlan - 1) % contentDays) + 1);
                } else if (dayInPlan >= 1) {
                    currentDay = (int) dayInPlan;
                }
            }

            // Lấy bài tập scheduled ngày hôm nay từ PersonalizedPlanDetail
            List<PersonalizedPlanDetail> todayPlanDetails = personalizedPlanDetailRepository
                    .findByUser_IdAndUtIdAndDayNumberOrderByIdAsc(userId, ut.getUtId(), currentDay);

            if (todayPlanDetails.isEmpty() && contentDays == 0) {
                // Fallback CHỈ khi plan không có chi tiết gắn utId (dữ liệu cũ). Plan có chi tiết mà
                // hôm nay trống = NGÀY NGHỈ — không lấy bừa bài cùng số ngày của plan khác.
                todayPlanDetails = personalizedPlanDetailRepository
                        .findByUser_IdAndDayNumber(userId, currentDay);
            }

            scheduledToday = todayPlanDetails.size();

            // Map các bài scheduled, mark done nếu có log hôm nay
            java.util.Set<Long> completedExerciseIds = todayLogs.stream()
                    .filter(l -> DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                    .filter(l -> l.getExercise() != null)
                    .map(l -> l.getExercise().getId())
                    .collect(java.util.stream.Collectors.toSet());

            workouts = todayPlanDetails.stream()
                    .map(ppd -> {
                        Exercise ex = ppd.getExercise();
                        boolean done = ex != null && completedExerciseIds.contains(ex.getId());
                        return DashboardDTO.WorkoutPreview.builder()
                                .id(ppd.getId())
                                .title(ppd.getExerciseName())
                                .sets(ppd.getSets() + "×" + ppd.getReps())
                                .isCompleted(done)
                                .imageUrl(ex != null ? ex.getImageUrl() : null)
                                .muscle(ppd.getTargetMuscle())
                                .equipment(ex != null ? ex.getRequiredEquipment() : null)
                                .estimatedCalories(ppd.getEstimatedCalories())
                                .build();
                    })
                    .collect(Collectors.toList());

            // Workouts done this week (7 ngày gần nhất)
            // "Buổi tập" = số NGÀY có tập (distinct trainingDate), KHÔNG phải số bài.
            // Trước đây đếm distinct (ngày+bài) → 1 buổi 3 bài bị tính thành 3 → ra "6/5".
            LocalDate weekStart = today.minusDays(6);
            workoutsThisWeek = (int) dailyTrainingLogRepository.findByUser_Id(userId).stream()
                    .filter(l -> l.getTrainingDate() != null
                            && !l.getTrainingDate().isBefore(weekStart)
                            && DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                    .map(l -> l.getTrainingDate().toString())
                    .distinct()
                    .count();

            // Weekly goal — 5 buổi/tuần mặc định (TrainingPlan không có field này)
            weeklyGoal = 5;
        }

        // ── 5. Budget ─────────────────────────────────────────────────────
        // Ưu tiên: chi tiêu thực tế hôm nay (BudgetTracking) → ngân sách user đặt
        // ở onboarding (UserBodyProfile.targetBudgetPerDay) → mặc định 80k.
        BudgetTracking todayBudget = budgetTrackingRepository.findByUserAndDate(user, today).orElse(null);
        Integer profileBudget = profile != null ? profile.getTargetBudgetPerDay() : null;
        BigDecimal budgetLimit = (todayBudget != null && todayBudget.getDailyBudget() != null)
                ? BigDecimal.valueOf(todayBudget.getDailyBudget())
                : (profileBudget != null && profileBudget > 0
                        ? BigDecimal.valueOf(profileBudget)
                        : BigDecimal.valueOf(80000));
        BigDecimal budgetSpent = todayBudget != null && todayBudget.getActualSpent() != null
                ? BigDecimal.valueOf(todayBudget.getActualSpent()) : BigDecimal.ZERO;

        List<DashboardDTO.SpendItem> breakdown = budgetSpent.compareTo(BigDecimal.ZERO) > 0
                ? List.of(
                    DashboardDTO.SpendItem.builder().category("Protein").amount(budgetSpent.multiply(new BigDecimal("0.5"))).color("#FF3B30").build(),
                    DashboardDTO.SpendItem.builder().category("Rau củ").amount(budgetSpent.multiply(new BigDecimal("0.3"))).color("#CCFF00").build(),
                    DashboardDTO.SpendItem.builder().category("Khác").amount(budgetSpent.multiply(new BigDecimal("0.2"))).color("#007AFF").build()
                  )
                : List.of();

        // ── 6. DailyStats ────────────────────────────────────────────────
        // Macro goals: cùng quy tắc với AI service (protein g/kg theo mục tiêu,
        // fat %, carb phần còn lại) — bỏ tỷ lệ 25/50/25 cứng từng lệch với
        // kế hoạch ăn AI lẫn card Phân tích thể trạng.
        BigDecimal[] macroGoals = computeMacroGoals(profile, caloriesGoal);

        DashboardDTO.DailyStats dailyStats = DashboardDTO.DailyStats.builder()
                .caloriesConsumed(caloriesConsumed)
                .caloriesGoal(caloriesGoal)
                .proteinConsumed(proteinConsumed)
                .proteinGoal(macroGoals[0])
                .carbsConsumed(carbsConsumed)
                .carbsGoal(macroGoals[1])
                .fatConsumed(fatConsumed)
                .fatGoal(macroGoals[2])
                .waterConsumed(null)   // chưa có tính năng ghi nước → không bịa số
                .waterGoal(waterGoal)
                .budgetRemaining(budgetLimit.subtract(budgetSpent))
                .budgetLimit(budgetLimit)
                .caloriesBurned(BigDecimal.valueOf(caloriesBurned))
                .completedWorkoutsToday((int) completedToday)
                .scheduledWorkoutsToday(scheduledToday)
                .workoutsThisWeek(workoutsThisWeek)
                .workoutsWeeklyGoal(weeklyGoal)
                .activePlanProgress(activePlanProgress)
                .build();

        // ── 7. Recovery (dùng DỮ LIỆU THẬT từ check-in buổi tập) ──────────
        // Lấy giấc ngủ & độ mệt mỏi mới nhất user đã log hôm nay; nếu chưa có
        // thì giấc ngủ fallback về baseline trong HealthProfile (nếu có), còn
        // lại để null → FE hiển thị "Chưa có dữ liệu"/"—" thay vì số bịa.
        Double loggedSleep = todayLogs.stream()
                .map(DailyTrainingLog::getSleepHours)
                .filter(v -> v != null)
                .reduce((a, b) -> b)   // bản ghi gần nhất
                .orElse(null);
        Integer loggedFatigue = todayLogs.stream()
                .map(DailyTrainingLog::getFatigueLevel)
                .filter(v -> v != null)
                .reduce((a, b) -> b)
                .orElse(null);

        Double sleepHours = loggedSleep != null ? loggedSleep
                : (healthProfile != null && healthProfile.getSleepHoursPerDay() != null
                        ? healthProfile.getSleepHoursPerDay().doubleValue() : null);

        Integer energyLevel = null;
        String recommendation = null;
        if (loggedFatigue != null) {
            // fatigue 1 (khỏe) .. 5 (kiệt sức) → energy = 6 - fatigue
            energyLevel = Math.max(1, Math.min(5, 6 - loggedFatigue));
            recommendation = loggedFatigue >= 4 ? "rest" : loggedFatigue == 3 ? "light" : "ready";
        } else if (sleepHours != null) {
            energyLevel = sleepHours >= 7 ? 4 : sleepHours >= 5.5 ? 3 : 2;
            recommendation = sleepHours >= 7 ? "ready" : sleepHours >= 5.5 ? "light" : "rest";
        }

        DashboardDTO.RecoveryStats recovery = DashboardDTO.RecoveryStats.builder()
                .sleepHours(sleepHours != null ? BigDecimal.valueOf(sleepHours) : null)
                .sleepGoal(BigDecimal.valueOf(8.0))
                .hrv(null)          // chưa tích hợp thiết bị đeo → không bịa số
                .restingHR(null)
                .energyLevel(energyLevel)
                .recommendation(recommendation)
                .build();

        // ── 8. Recent activities ─────────────────────────────────────────
        List<DashboardDTO.RecentActivity> recentActivities = todayLogs.stream()
                .filter(l -> DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                .limit(5)
                .map(l -> DashboardDTO.RecentActivity.builder()
                        .type("workout")
                        .title(l.getExercise() != null ? l.getExercise().getExerciseName() : "Bài tập")
                        .value((l.getSetsCompleted() != null ? l.getSetsCompleted() : 0)
                                + "×" + (l.getRepsCompleted() != null ? l.getRepsCompleted() : 0))
                        .date(today.toString())
                        .build())
                .collect(Collectors.toList());

        // AI suggestion tùy theo dữ liệu
        String aiSuggestion;
        if (workoutsThisWeek == 0) {
            aiSuggestion = "Hôm nay là ngày tuyệt vời để bắt đầu! Hãy hoàn thành ít nhất 1 bài tập để giữ streak nhé.";
        } else if (caloriesConsumed.compareTo(BigDecimal.valueOf(500)) < 0) {
            aiSuggestion = "Bạn chưa ăn đủ hôm nay. Đảm bảo đủ năng lượng trước khi tập để đạt hiệu quả tốt nhất!";
        } else {
            aiSuggestion = "Bạn đang làm rất tốt tuần này! Tiếp tục duy trì nhé — mục tiêu " + weeklyGoal + " buổi/tuần là hoàn toàn trong tầm tay.";
        }

        // ── 9. Xu hướng calo đốt 7 ngày gần nhất ─────────────────────────
        LocalDate weekStart7 = today.minusDays(6);
        List<DailyTrainingLog> weekTrainingLogs = dailyTrainingLogRepository.findByUser_Id(userId);
        Map<LocalDate, Integer> burnedByDay = weekTrainingLogs.stream()
                .filter(l -> l.getTrainingDate() != null
                        && !l.getTrainingDate().isBefore(weekStart7)
                        && DailyTrainingLog.DailyTrainingStatus.COMPLETED.equals(l.getStatus()))
                .collect(Collectors.groupingBy(
                        DailyTrainingLog::getTrainingDate,
                        Collectors.summingInt(l -> l.getCaloriesBurned() != null ? l.getCaloriesBurned() : 0)));
        String[] dow = {"T2", "T3", "T4", "T5", "T6", "T7", "CN"};
        List<DashboardDTO.WeeklyTrendPoint> weeklyTrend = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate d = weekStart7.plusDays(i);
            weeklyTrend.add(DashboardDTO.WeeklyTrendPoint.builder()
                    .label(dow[d.getDayOfWeek().getValue() - 1])
                    .date(d.toString())
                    .calories(burnedByDay.getOrDefault(d, 0))
                    .build());
        }
        int weekBurned = burnedByDay.values().stream().mapToInt(Integer::intValue).sum();

        // ── 10. Bữa ăn đã ghi trong tuần (theo loại) ─────────────────────
        // Đếm theo cặp (ngày, loại bữa) KHÔNG trùng: đánh dấu "đã ăn" một bữa trong thực đơn
        // vừa set was_eaten vừa tạo daily_nutrition_log → trước đây bị cộng 2 lần (2 bữa → 4).
        java.util.Set<String> eatenSlots = new java.util.HashSet<>();
        // (a) từ personalized_meal_details đã đánh dấu "đã ăn"
        if (activePlanOpt.isPresent() && activePlanOpt.get().getStartDate() != null) {
            PersonalizedNutritionPlan plan = activePlanOpt.get();
            long startEpoch = plan.getStartDate().toEpochDay();
            int dayStart = (int) Math.max(1, weekStart7.toEpochDay() - startEpoch + 1);
            int dayEnd = (int) (today.toEpochDay() - startEpoch + 1);
            for (PersonalizedMealDetail m : personalizedMealDetailRepository.findAllByPlan(plan)) {
                if (!Boolean.TRUE.equals(m.getWasEaten()) || m.getMealType() == null) continue;
                Integer dn = m.getDayNumber();
                if (dn == null || dn < dayStart || dn > dayEnd) continue;
                LocalDate date = plan.getStartDate().plusDays(dn - 1L);
                eatenSlots.add(date + "|" + m.getMealType().name());
            }
        }
        // (b) từ daily_nutrition_logs (log thủ công + log sinh ra khi đánh dấu bữa đã ăn)
        for (DailyNutritionLog l : dailyNutritionLogRepository
                .findByUser_IdAndTrackingDateBetween(userId, weekStart7, today)) {
            String mt = l.getMealType() != null ? l.getMealType().toUpperCase() : "";
            if (l.getTrackingDate() != null && !mt.isEmpty()) {
                eatenSlots.add(l.getTrackingDate() + "|" + mt);
            }
        }
        int doneBreakfast = 0, doneLunch = 0, doneDinner = 0, doneSnack = 0;
        for (String slot : eatenSlots) {
            switch (slot.substring(slot.indexOf('|') + 1)) {
                case "BREAKFAST" -> doneBreakfast++;
                case "LUNCH" -> doneLunch++;
                case "DINNER" -> doneDinner++;
                case "SNACK" -> doneSnack++;
                default -> { }
            }
        }
        int mealGoalPerType = 7;
        List<DashboardDTO.MealTypeCount> mealByType = List.of(
                DashboardDTO.MealTypeCount.builder().type("Sáng").done(doneBreakfast).goal(mealGoalPerType).build(),
                DashboardDTO.MealTypeCount.builder().type("Trưa").done(doneLunch).goal(mealGoalPerType).build(),
                DashboardDTO.MealTypeCount.builder().type("Tối").done(doneDinner).goal(mealGoalPerType).build(),
                DashboardDTO.MealTypeCount.builder().type("Bữa phụ").done(doneSnack).goal(mealGoalPerType).build());
        int mealsTotal = doneBreakfast + doneLunch + doneDinner + doneSnack;
        DashboardDTO.MealsLoggedWeek mealsLogged = DashboardDTO.MealsLoggedWeek.builder()
                .total(mealsTotal)
                .goal(mealGoalPerType * 3)
                .byType(mealByType)
                .build();

        // ── 11. Huy hiệu tuần này (chỉ trả huy hiệu ĐÃ đạt, số liệu thật) ──
        int streakDays = computeStreakDays(user.getId());
        List<DashboardDTO.Achievement> achievements = new ArrayList<>();
        if (streakDays >= 3) {
            achievements.add(DashboardDTO.Achievement.builder()
                    .title("Kiên trì").desc(streakDays + " ngày liên tiếp").icon("streak").build());
        }
        if (weekBurned >= 500) {
            achievements.add(DashboardDTO.Achievement.builder()
                    .title("Bứt phá").desc("Đốt " + formatVi(weekBurned) + " kcal").icon("flame").build());
        }
        if (weeklyGoal > 0 && workoutsThisWeek >= weeklyGoal) {
            achievements.add(DashboardDTO.Achievement.builder()
                    .title("Hoàn thành").desc("Đủ " + weeklyGoal + " buổi tập").icon("check").build());
        }
        if (mealsTotal >= 10) {
            achievements.add(DashboardDTO.Achievement.builder()
                    .title("Ăn uống tốt").desc(mealsTotal + " bữa đã ghi").icon("meal").build());
        }

        // ── 12. Mục tiêu tuần này + tiến độ thật ─────────────────────────
        int mainMealsGoal = mealGoalPerType * 3;
        List<DashboardDTO.WeeklyGoal> weeklyGoals = List.of(
                DashboardDTO.WeeklyGoal.builder()
                        .label("Hoàn thành " + weeklyGoal + " buổi tập")
                        .progress(workoutsThisWeek + "/" + weeklyGoal)
                        .done(weeklyGoal > 0 && workoutsThisWeek >= weeklyGoal).build(),
                DashboardDTO.WeeklyGoal.builder()
                        .label("Ghi đủ bữa ăn trong tuần")
                        .progress(mealsTotal + "/" + mainMealsGoal)
                        .done(mealsTotal >= mainMealsGoal).build(),
                DashboardDTO.WeeklyGoal.builder()
                        .label("Đốt " + formatVi(3000) + " kcal")
                        .progress(formatVi(weekBurned) + "/" + formatVi(3000))
                        .done(weekBurned >= 3000).build());

        return DashboardDTO.CustomerDashboardResponse.builder()
                .user(userSummary)
                .stats(dailyStats)
                .todayWorkouts(workouts)
                .recovery(recovery)
                .budgetBreakdown(breakdown)
                .recentActivities(recentActivities)
                .aiSuggestion(aiSuggestion)
                .weeklyTrend(weeklyTrend)
                .mealsLogged(mealsLogged)
                .achievements(achievements)
                .weeklyGoals(weeklyGoals)
                .build();
    }

    /** Định dạng số nguyên kiểu Việt (1840 → "1.840"). */
    private static String formatVi(int value) {
        return String.format("%,d", value).replace(',', '.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // AI / Token Usage Stats
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Ước tính token sử dụng dựa trên loại AI call:
     *   MEAL_PLAN    ≈ 2 000 tokens / lần
     *   WORKOUT_PLAN ≈ 2 500 tokens / lần
     *   POSE_EVAL    ≈ 500  tokens / lần
     */
    private static final long TOKENS_MEAL    = 2_000L;
    private static final long TOKENS_WORKOUT = 2_500L;
    private static final long TOKENS_POSE    = 500L;

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.AiStatsResponse getAiStats() {
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);
        ZonedDateTime todayStartZdt = today.atStartOfDay(java.time.ZoneId.systemDefault());
        ZonedDateTime monthStartZdt = monthStart.atStartOfDay(java.time.ZoneId.systemDefault());
        UserChallenge.UserChallengeStatus pending = UserChallenge.UserChallengeStatus.PENDING;

        // ── 1. Meal plan counts (COUNT queries — không load toàn bảng) ──────
        long mealToday = personalizedNutritionPlanRepository.countByStartDate(today);
        long mealMonth = personalizedNutritionPlanRepository.countByStartDateGreaterThanEqual(monthStart);
        long mealAll   = personalizedNutritionPlanRepository.count();

        // ── 2. Workout plan counts ─────────────────────────────────────────
        long workoutToday = userTrainingRepository.countByStartDate(today);
        long workoutMonth = userTrainingRepository.countByStartDateGreaterThanEqual(monthStart);
        long workoutAll   = userTrainingRepository.count();

        // ── 3. Pose eval counts (non-PENDING challenges) ───────────────────
        long poseToday = userChallengeRepository.countBySubmittedAtAfterAndStatusNot(todayStartZdt, pending);
        long poseMonth = userChallengeRepository.countBySubmittedAtAfterAndStatusNot(monthStartZdt, pending);
        long poseAll   = userChallengeRepository.countByStatusNot(pending);

        // ── 4. Totals ───────────────────────────────────────────────────────
        long totalToday   = mealToday   + workoutToday   + poseToday;
        long totalMonth   = mealMonth   + workoutMonth   + poseMonth;
        long totalAllTime = mealAll     + workoutAll     + poseAll;

        long tokensToday = mealToday * TOKENS_MEAL + workoutToday * TOKENS_WORKOUT + poseToday * TOKENS_POSE;
        long tokensMonth = mealMonth * TOKENS_MEAL + workoutMonth * TOKENS_WORKOUT + poseMonth * TOKENS_POSE;

        // ── 5. Top users (GROUP BY — không N+1, 1 batch findAllById cuối) ──
        Map<Long, Long> totalByUser = new java.util.HashMap<>();
        personalizedNutritionPlanRepository.countGroupByUser()
                .forEach(row -> totalByUser.merge((Long) row[0], (Long) row[1], Long::sum));
        userTrainingRepository.countGroupByUser()
                .forEach(row -> totalByUser.merge((Long) row[0], (Long) row[1], Long::sum));
        userChallengeRepository.countNonPendingGroupByUser(pending)
                .forEach(row -> totalByUser.merge((Long) row[0], (Long) row[1], Long::sum));

        // ── Token THẬT đo từ Groq (bảng ai_token_log) ──────────────────────
        long realTokensToday = aiTokenLogRepository.sumTotalSince(todayStartZdt);
        long realTokensMonth = aiTokenLogRepository.sumTotalSince(monthStartZdt);
        long realTokensAll   = aiTokenLogRepository.sumTotalAllTime();

        // ── Token & lượt gọi phân theo callType ─────────────────────────────
        Map<String, Long> tokensByTypeMonth = new java.util.HashMap<>();
        Map<String, Long> callsByTypeMonth  = new java.util.HashMap<>();
        Map<String, Long> tokensByTypeAll   = new java.util.HashMap<>();
        Map<String, Long> callsByTypeAll    = new java.util.HashMap<>();
        aiTokenLogRepository.sumByCallTypeSince(monthStartZdt).forEach(row -> {
            String type = row[0] != null ? (String) row[0] : "unknown";
            tokensByTypeMonth.put(type, ((Number) row[1]).longValue());
            callsByTypeMonth.put(type,  ((Number) row[2]).longValue());
        });
        aiTokenLogRepository.sumByCallTypeAllTime().forEach(row -> {
            String type = row[0] != null ? (String) row[0] : "unknown";
            tokensByTypeAll.put(type, ((Number) row[1]).longValue());
            callsByTypeAll.put(type,  ((Number) row[2]).longValue());
        });
        Map<Long, Long> realByUserMonth = new java.util.HashMap<>();
        aiTokenLogRepository.sumByUserSince(monthStartZdt)
                .forEach(row -> realByUserMonth.put((Long) row[0], ((Number) row[1]).longValue()));
        Map<Long, Long> realByUserAll = new java.util.HashMap<>();
        aiTokenLogRepository.sumByUserAllTime()
                .forEach(row -> realByUserAll.put((Long) row[0], ((Number) row[1]).longValue()));

        List<Long> topUserIds = totalByUser.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(10)
                .map(Map.Entry::getKey)
                .collect(Collectors.toList());

        Map<Long, User> userMap = userRepository.findAllById(topUserIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        List<DashboardDTO.UserAiUsage> topUsers = topUserIds.stream()
                .map(uid -> {
                    User u = userMap.get(uid);
                    if (u == null) return null;
                    return DashboardDTO.UserAiUsage.builder()
                            .userId(u.getId())
                            .fullName(u.getFullName() != null ? u.getFullName() : u.getUserName())
                            .email(u.getEmail())
                            .totalCalls(totalByUser.get(uid))
                            .realTokensThisMonth(realByUserMonth.getOrDefault(uid, 0L))
                            .realTokensAllTime(realByUserAll.getOrDefault(uid, 0L))
                            .build();
                })
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());

        // ── 6. Recent 20 logs (bounded Top20 queries — không full table scan) ─
        List<DashboardDTO.AiCallLog> recentLogs = new ArrayList<>();

        personalizedNutritionPlanRepository
                .findTop20ByStartDateNotNullAndUserNotNullOrderByStartDateDesc()
                .forEach(p -> {
                    String name = p.getUser().getFullName() != null
                            ? p.getUser().getFullName() : p.getUser().getUserName();
                    recentLogs.add(DashboardDTO.AiCallLog.builder()
                            .type("MEAL_PLAN").userName(name)
                            .createdAt(p.getStartDate().toString())
                            .estimatedTokens(TOKENS_MEAL).build());
                });

        userTrainingRepository
                .findTop20ByStartDateNotNullAndUserNotNullOrderByStartDateDesc()
                .forEach(ut -> {
                    String name = ut.getUser().getFullName() != null
                            ? ut.getUser().getFullName() : ut.getUser().getUserName();
                    recentLogs.add(DashboardDTO.AiCallLog.builder()
                            .type("WORKOUT_PLAN").userName(name)
                            .createdAt(ut.getStartDate().toString())
                            .estimatedTokens(TOKENS_WORKOUT).build());
                });

        userChallengeRepository
                .findTop20ByStatusNotAndSubmittedAtNotNullAndUserNotNullOrderBySubmittedAtDesc(pending)
                .forEach(uc -> {
                    String name = uc.getUser().getFullName() != null
                            ? uc.getUser().getFullName() : uc.getUser().getUserName();
                    recentLogs.add(DashboardDTO.AiCallLog.builder()
                            .type("POSE_EVAL").userName(name)
                            .createdAt(uc.getSubmittedAt().toLocalDate().toString())
                            .estimatedTokens(TOKENS_POSE).build());
                });

        List<DashboardDTO.AiCallLog> sortedLogs = recentLogs.stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .limit(20)
                .collect(Collectors.toList());

        return DashboardDTO.AiStatsResponse.builder()
                .totalCallsToday(totalToday)
                .totalCallsThisMonth(totalMonth)
                .totalCallsAllTime(totalAllTime)
                .estimatedTokensToday(tokensToday)
                .estimatedTokensThisMonth(tokensMonth)
                .realTokensToday(realTokensToday)
                .realTokensThisMonth(realTokensMonth)
                .realTokensAllTime(realTokensAll)
                .mealPlanCalls(mealAll)
                .workoutPlanCalls(workoutAll)
                .poseEvalCalls(poseAll)
                .tokensByTypeThisMonth(tokensByTypeMonth)
                .callsByTypeThisMonth(callsByTypeMonth)
                .tokensByTypeAllTime(tokensByTypeAll)
                .callsByTypeAllTime(callsByTypeAll)
                .topUsers(topUsers)
                .recentLogs(sortedLogs)
                .build();
    }

    /** Helper: sum một field BigDecimal từ list */
    @SuppressWarnings("unchecked")
    private <T> BigDecimal sum(List<T> list, java.util.function.Function<T, BigDecimal> getter) {
        return list.stream()
                .map(getter)
                .filter(java.util.Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DashboardDTO.UserActivityRow> getUserActivity() {
        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime monthStart = now.toLocalDate().withDayOfMonth(1).atStartOfDay(now.getZone());
        ZonedDateTime todayStart = now.toLocalDate().atStartOfDay(now.getZone());

        // Batch load — tránh N+1
        Map<Long, Long> callsMonth  = new java.util.HashMap<>();
        Map<Long, Long> tokensMonth = new java.util.HashMap<>();
        Map<Long, Long> callsAll    = new java.util.HashMap<>();
        Map<Long, Long> tokensAll   = new java.util.HashMap<>();
        Map<Long, String> lastAiCall = new java.util.HashMap<>();

        aiTokenLogRepository.countByUserSince(monthStart)
                .forEach(row -> callsMonth.put((Long) row[0], ((Number) row[1]).longValue()));
        aiTokenLogRepository.sumByUserSince(monthStart)
                .forEach(row -> tokensMonth.put((Long) row[0], ((Number) row[1]).longValue()));
        aiTokenLogRepository.sumByUserAllTime()
                .forEach(row -> tokensAll.put((Long) row[0], ((Number) row[1]).longValue()));
        // count all-time from tokens all (reuse the map for calls sum — query later)
        aiTokenLogRepository.lastCallByUser()
                .forEach(row -> {
                    Long uid = (Long) row[0];
                    Object ts = row[1];
                    if (ts != null) lastAiCall.put(uid, ts.toString());
                });

        // Ngày tập / ngày log ăn gần nhất theo user
        Map<Long, String> lastWorkout = new java.util.HashMap<>();
        Map<Long, String> lastMealLog = new java.util.HashMap<>();
        dailyTrainingLogRepository.lastDateByUserWithStatus(DailyTrainingLog.DailyTrainingStatus.COMPLETED)
                .forEach(row -> {
                    if (row[1] != null) lastWorkout.put((Long) row[0], row[1].toString());
                });
        dailyNutritionLogRepository.lastLogDateByUser()
                .forEach(row -> {
                    if (row[1] != null) lastMealLog.put((Long) row[0], row[1].toString());
                });

        List<User> allUsers = userRepository.findAll();

        return allUsers.stream()
                .sorted((a, b) -> {
                    ZonedDateTime la = a.getLastLoginAt();
                    ZonedDateTime lb = b.getLastLoginAt();
                    if (la == null && lb == null) return 0;
                    if (la == null) return 1;
                    if (lb == null) return -1;
                    return lb.compareTo(la);
                })
                .map(u -> {
                    long cMonth = callsMonth.getOrDefault(u.getId(), 0L);
                    long tMonth = tokensMonth.getOrDefault(u.getId(), 0L);
                    long tAll   = tokensAll.getOrDefault(u.getId(), 0L);

                    String daysSince = "Chưa đăng nhập";
                    if (u.getLastLoginAt() != null) {
                        long days = java.time.temporal.ChronoUnit.DAYS.between(
                                u.getLastLoginAt().toLocalDate(), now.toLocalDate());
                        if (days == 0) daysSince = "Hôm nay";
                        else if (days == 1) daysSince = "Hôm qua";
                        else daysSince = days + " ngày trước";
                    }
                    String pkg = u.getAiPackage() != null ? u.getAiPackage().getCode() : "FREE";
                    String role = u.getRole() != null ? u.getRole().getRoleName() : "USER";
                    return DashboardDTO.UserActivityRow.builder()
                            .userId(u.getId())
                            .fullName(u.getFullName() != null ? u.getFullName() : u.getUserName())
                            .email(u.getEmail())
                            .role(role)
                            .aiPackageCode(pkg)
                            .lastLoginAt(u.getLastLoginAt() != null ? u.getLastLoginAt().toString() : null)
                            .lastAiCallAt(lastAiCall.get(u.getId()))
                            .lastWorkoutAt(lastWorkout.get(u.getId()))
                            .lastMealLogAt(lastMealLog.get(u.getId()))
                            .aiCallsThisMonth(cMonth)
                            .aiTokensThisMonth(tMonth)
                            .aiCallsAllTime(0L) // omit for now — avoid extra query
                            .aiTokensAllTime(tAll)
                            .daysSinceLogin(daysSince)
                            .build();
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.GrowthStatsResponse getGrowthStats(int days) {
        int chartDays = Math.max(7, Math.min(days, 365));
        LocalDate today = LocalDate.now();

        // 1 query nhẹ: [createdAt, signupSource, referredById], gom nhóm trong Java
        List<Object[]> signups = userRepository.findSignupAttribution();
        Map<LocalDate, Long> byDay = signups.stream()
                .collect(Collectors.groupingBy(
                        row -> ((ZonedDateTime) row[0]).withZoneSameInstant(ZonedDateTime.now().getZone()).toLocalDate(),
                        Collectors.counting()));

        // Nguồn đăng ký trong khoảng biểu đồ: signupSource > referral > unknown
        LocalDate windowStart = today.minusDays(chartDays - 1L);
        Map<String, Long> bySource = signups.stream()
                .filter(row -> {
                    LocalDate d = ((ZonedDateTime) row[0]).withZoneSameInstant(ZonedDateTime.now().getZone()).toLocalDate();
                    return !d.isBefore(windowStart);
                })
                .collect(Collectors.groupingBy(
                        row -> row[1] != null ? (String) row[1] : (row[2] != null ? "referral" : "unknown"),
                        Collectors.counting()));
        List<DashboardDTO.SourceCount> sources = bySource.entrySet().stream()
                .map(e -> DashboardDTO.SourceCount.builder().source(e.getKey()).count(e.getValue()).build())
                .sorted((a, b) -> Long.compare(b.getCount(), a.getCount()))
                .collect(Collectors.toList());

        // Đếm đăng ký trong [from, to] (bao gồm 2 đầu)
        java.util.function.BiFunction<LocalDate, LocalDate, Long> countRange = (from, to) ->
                byDay.entrySet().stream()
                        .filter(e -> !e.getKey().isBefore(from) && !e.getKey().isAfter(to))
                        .mapToLong(Map.Entry::getValue).sum();

        // Chuỗi ngày cho biểu đồ — fill 0 các ngày không có đăng ký
        List<DashboardDTO.DailyUserCount> daily = new ArrayList<>();
        for (int i = chartDays - 1; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            DashboardDTO.DailyUserCount point = new DashboardDTO.DailyUserCount();
            point.setDate(d.toString());
            point.setCount(byDay.getOrDefault(d, 0L));
            daily.add(point);
        }

        return DashboardDTO.GrowthStatsResponse.builder()
                .totalUsers(signups.size())
                .today(byDay.getOrDefault(today, 0L))
                .yesterday(byDay.getOrDefault(today.minusDays(1), 0L))
                .last7Days(countRange.apply(today.minusDays(6), today))
                .prev7Days(countRange.apply(today.minusDays(13), today.minusDays(7)))
                .last30Days(countRange.apply(today.minusDays(29), today))
                .prev30Days(countRange.apply(today.minusDays(59), today.minusDays(30)))
                .daily(daily)
                .sources(sources)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardDTO.FunnelStatsResponse getFunnelStats(int days) {
        // 1. Cohort: user đăng ký trong N ngày gần nhất, hoặc toàn bộ nếu days <= 0
        List<Object[]> allUsers = userRepository.findAllIdsAndCreatedAt();
        java.time.ZoneId zone = ZonedDateTime.now().getZone();
        LocalDate cutoff = days > 0 ? LocalDate.now().minusDays(days - 1L) : null;

        java.util.Set<Long> cohort = allUsers.stream()
                .filter(row -> cutoff == null || !((ZonedDateTime) row[1]).withZoneSameInstant(zone).toLocalDate().isBefore(cutoff))
                .map(row -> (Long) row[0])
                .collect(Collectors.toSet());

        // 2. Mỗi milestone → tập userId đã đạt được (batch, tránh N+1), rồi intersect với cohort
        java.util.function.Function<java.util.Collection<Long>, Long> countIn = ids -> {
            java.util.Set<Long> set = ids instanceof java.util.Set ? (java.util.Set<Long>) ids : new java.util.HashSet<>(ids);
            return cohort.stream().filter(set::contains).count();
        };

        long withProfile = countIn.apply(userBodyProfileRepository.findAllUserIdsWithProfile());

        java.util.Set<Long> withPlan = new java.util.HashSet<>();
        userTrainingRepository.countGroupByUser().forEach(row -> withPlan.add((Long) row[0]));
        personalizedNutritionPlanRepository.countGroupByUser().forEach(row -> withPlan.add((Long) row[0]));
        long withPlanCount = countIn.apply(withPlan);

        java.util.Set<Long> withWorkout = new java.util.HashSet<>();
        dailyTrainingLogRepository.lastDateByUserWithStatus(DailyTrainingLog.DailyTrainingStatus.COMPLETED)
                .forEach(row -> withWorkout.add((Long) row[0]));
        long withWorkoutCount = countIn.apply(withWorkout);

        long paidCount = countIn.apply(userRepository.findAllPaidUserIds());

        long cohortSize = cohort.size();
        java.util.function.BiFunction<String, Long, Double> pct = (label, count) ->
                cohortSize == 0 ? 0.0 : Math.round((count * 1000.0) / cohortSize) / 10.0;

        List<DashboardDTO.FunnelStep> steps = List.of(
                DashboardDTO.FunnelStep.builder().key("registered").label("Đăng ký").count(cohortSize).pctOfCohort(100.0).build(),
                DashboardDTO.FunnelStep.builder().key("profile").label("Hoàn thành hồ sơ").count(withProfile).pctOfCohort(pct.apply("profile", withProfile)).build(),
                DashboardDTO.FunnelStep.builder().key("plan").label("Sinh kế hoạch (tập/ăn)").count(withPlanCount).pctOfCohort(pct.apply("plan", withPlanCount)).build(),
                DashboardDTO.FunnelStep.builder().key("firstWorkout").label("Tập buổi đầu").count(withWorkoutCount).pctOfCohort(pct.apply("workout", withWorkoutCount)).build(),
                DashboardDTO.FunnelStep.builder().key("paid").label("Nâng cấp trả phí").count(paidCount).pctOfCohort(pct.apply("paid", paidCount)).build()
        );

        return DashboardDTO.FunnelStatsResponse.builder()
                .cohortSize(cohortSize)
                .windowLabel(days > 0 ? days + " ngày gần nhất" : "Toàn bộ")
                .steps(steps)
                .build();
    }

    /**
     * Tính start date dựa trên period
     */
    private ZonedDateTime getStartDate(String period) {
        if (period == null || "all".equalsIgnoreCase(period)) {
            return null; // Lấy tất cả
        }

        ZonedDateTime now = ZonedDateTime.now();
        switch (period.toLowerCase()) {
            case "day":
                return now.minusDays(1);
            case "week":
                return now.minusWeeks(1);
            case "month":
                return now.minusMonths(1);
            case "year":
                return now.minusYears(1);
            default:
                return null;
        }
    }

    /**
     * Mục tiêu calo/ngày cho vòng tròn dashboard = TDEE (hệ số vận động đúng)
     * ± điều chỉnh theo mục tiêu, không thấp hơn sàn an toàn (1200 nữ / 1500 nam).
     * Tính tươi từ weight/height/age để không phụ thuộc recommendedCalories cũ
     * (từng bị lưu sai do bug hệ số activity). Fallback: giá trị lưu sẵn → 2000.
     */
    private BigDecimal computeCaloriesGoal(UserBodyProfile profile) {
        if (profile == null) return BigDecimal.valueOf(2000);

        if (profile.getWeight() != null && profile.getHeight() != null
                && profile.getAge() != null && profile.getGender() != null) {
            BigDecimal bmr = com.example.fitchallenge.utils.BodyMetricsCalculator.calculateBMR(
                    profile.getWeight(), profile.getHeight(), profile.getAge(), profile.getGender());
            if (bmr.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal tdee = bmr.multiply(
                        com.example.fitchallenge.utils.ActivityLevelUtil.factor(profile.getActivityLevel()));

                // ± mục tiêu — cùng hằng số với AI service (GOAL_ADJUSTMENTS)
                String goal = profile.getGoal() != null ? profile.getGoal().toLowerCase() : "";
                int delta = 0;
                if (goal.contains("weight") || goal.contains("giảm") || goal.contains("lose")) delta = -500;
                else if (goal.contains("muscle") || goal.contains("tăng")) delta = 300;
                else if (goal.contains("endurance") || goal.contains("bền")) delta = 200;

                String g = profile.getGender().toLowerCase();
                int floor = (g.startsWith("f") || g.contains("nữ")) ? 1200 : 1500;

                BigDecimal target = tdee.add(BigDecimal.valueOf(delta));
                return target.max(BigDecimal.valueOf(floor)).setScale(0, RoundingMode.HALF_UP);
            }
        }

        return profile.getRecommendedCalories() != null
                ? profile.getRecommendedCalories() : BigDecimal.valueOf(2000);
    }

    /**
     * Macro goals [protein g, carb g, fat g] — cùng tham số với
     * ai-service/app/core/analyzer.py (ISSN): protein theo g/kg mục tiêu
     * (giảm 2.4 / tăng cơ 2.0 / còn lại 1.6), fat 30% khi giảm cân, 25% còn lại,
     * carb = calo còn lại. Thiếu cân nặng → fallback tỷ lệ 25/50/25 cũ.
     */
    private BigDecimal[] computeMacroGoals(UserBodyProfile profile, BigDecimal caloriesGoal) {
        if (profile != null && profile.getWeight() != null
                && profile.getWeight().compareTo(BigDecimal.ZERO) > 0) {
            String goal = profile.getGoal() != null ? profile.getGoal().toLowerCase() : "";
            boolean isLoss = goal.contains("weight") || goal.contains("giảm") || goal.contains("lose");
            boolean isGain = goal.contains("muscle") || goal.contains("tăng");

            BigDecimal proteinPerKg = isLoss ? new BigDecimal("2.4")
                    : isGain ? new BigDecimal("2.0") : new BigDecimal("1.6");
            BigDecimal proteinG = profile.getWeight().multiply(proteinPerKg)
                    .setScale(0, RoundingMode.HALF_UP);

            BigDecimal fatPct = isLoss ? new BigDecimal("0.30") : new BigDecimal("0.25");
            BigDecimal fatCal = caloriesGoal.multiply(fatPct);
            BigDecimal fatG = fatCal.divide(new BigDecimal("9"), 0, RoundingMode.HALF_UP);

            BigDecimal carbCal = caloriesGoal
                    .subtract(proteinG.multiply(new BigDecimal("4")))
                    .subtract(fatCal);
            BigDecimal carbG = carbCal.max(BigDecimal.ZERO)
                    .divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP);

            return new BigDecimal[]{proteinG, carbG, fatG};
        }

        // Fallback: tỷ lệ chung khi chưa có cân nặng
        return new BigDecimal[]{
                caloriesGoal.multiply(new BigDecimal("0.25")).divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP),
                caloriesGoal.multiply(new BigDecimal("0.50")).divide(new BigDecimal("4"), 0, RoundingMode.HALF_UP),
                caloriesGoal.multiply(new BigDecimal("0.25")).divide(new BigDecimal("9"), 0, RoundingMode.HALF_UP),
        };
    }

    /**
     * Chuỗi duy trì = số ngày liên tiếp (tính đến hôm nay) có hoạt động: hoàn thành ≥1 bài tập
     * hoặc ghi log dinh dưỡng. Nếu hôm nay chưa có hoạt động thì chuỗi tính đến hôm qua (vẫn còn
     * giữ được trong ngày). Trước đây đọc cột users.streak_count — cột này không được code nào
     * cập nhật nên mọi user luôn hiện 0 ngày.
     */
    private int computeStreakDays(Long userId) {
        if (userId == null) return 0;
        LocalDate today = LocalDate.now();
        java.util.Set<LocalDate> active = activeDates(userId);
        LocalDate day = active.contains(today) ? today : today.minusDays(1);
        int streak = 0;
        while (active.contains(day)) {
            streak++;
            day = day.minusDays(1);
        }
        return streak;
    }

    /** Các ngày có hoạt động (hoàn thành bài tập hoặc ghi log dinh dưỡng) trong 10 năm gần nhất. */
    private java.util.Set<LocalDate> activeDates(Long userId) {
        if (userId == null) return java.util.Collections.emptySet();
        LocalDate since = LocalDate.now().minusYears(10);
        java.util.Set<LocalDate> active = new java.util.HashSet<>(
                dailyTrainingLogRepository.findCompletedTrainingDatesSince(userId, since));
        active.addAll(dailyNutritionLogRepository.findTrackingDatesSince(userId, since));
        return active;
    }
}
