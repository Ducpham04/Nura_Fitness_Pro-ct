package com.example.fitchallenge.service.impl;

import com.example.fitchallenge.DTO.UserTrainingDTO.UserRequestDTO;
import com.example.fitchallenge.DTO.UserTrainingDTO.UserTrainingDTO;
import com.example.fitchallenge.Entity.TrainingPlan;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.Entity.UserTraining;
import com.example.fitchallenge.config.NotificationResponse;
import com.example.fitchallenge.repository.TrainingPlanRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.repository.UserTrainingRepository;
import com.example.fitchallenge.repository.PersonalizedPlanDetailRepository;
import com.example.fitchallenge.repository.DailyTrainingLogRepository;
import com.example.fitchallenge.repository.TrainingPlanDetailRepository;
import com.example.fitchallenge.service.PersonalizationService;
import com.example.fitchallenge.service.UserTrainingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserTrainingServiceImpl implements UserTrainingService {

    private final UserTrainingRepository userTrainingRepository;
    private final UserRepository userRepository;
    private final TrainingPlanRepository trainingPlanRepository;
    private final PersonalizationService personalizationService;
    private final PersonalizedPlanDetailRepository personalizedPlanDetailRepository;
    private final DailyTrainingLogRepository dailyTrainingLogRepository;
    private final TrainingPlanDetailRepository trainingPlanDetailRepository;
    private final com.example.fitchallenge.service.TrainingProgressService trainingProgressService;
    @Override
    public NotificationResponse getUserTrainingDetails(Long userId) {

        List<UserTraining> userTraining = userTrainingRepository
                .findUserTrainingDetailsByUserId(userId) ;
        // Tính lại tiến độ plan đang chạy (cũng backfill cho plan cũ chưa từng được tính).
        userTraining.stream()
                .filter(ut -> "active".equalsIgnoreCase(ut.getStatus()))
                .forEach(ut -> {
                    try { trainingProgressService.recalculate(ut); }
                    catch (Exception e) { log.warn("Không tính lại được tiến độ ut={}: {}", ut.getUtId(), e.getMessage()); }
                });


        List<UserTrainingDTO> dto = userTraining.stream()
                .map(this::responseToDTO)
                .collect(Collectors.toList());

        return new NotificationResponse( true,

                "User training details fetched successfully",
                dto
        );
    }

    @Override
    public NotificationResponse createUserTraining(UserRequestDTO res) {
        if(!userRepository.existsById(res.getUserID())){
            return new NotificationResponse(false,
                    "User not found",
                    null
            );
        }
        if(userTrainingRepository.existsByUser_IdAndTrainingPlan_TpId(res.getUserID(), res.getTrainingID())){
            return new NotificationResponse(false,
                    "User training already exists",
                    null
            );
        }
        if(res.getEndDate().isBefore(res.getStartDate())){
            return new NotificationResponse(false,
                    "End date must be after start date",
                    null
            );
        }
        UserTraining ut = new UserTraining();
        User user = userRepository.findById(res.getUserID())
                .orElseThrow(() -> new RuntimeException("User not found with id: " + res.getUserID()));

        TrainingPlan tp = trainingPlanRepository.findById(res.getTrainingID())
                .orElseThrow(() -> new RuntimeException("TrainingPlan not found with id: " + res.getTrainingID()));

        ut.setUser(user);
        ut.setTrainingPlan(tp);

        ut.setStartDate(res.getStartDate());
        ut.setEndDate(res.getEndDate());
        ut.setCompletionPercentage(0.0); // mặc định
        ut.setStatus("active");
        log.debug(" chuẩn bị set  ");
        userTrainingRepository.save(ut);



        return new NotificationResponse(true,"User training created successfully",
                res
        );
    }

    /**
     * Convert Entity → DTO (Module tách riêng)
     */
    private UserTrainingDTO responseToDTO(UserTraining userTraining) {
        if (userTraining == null) return null;

        UserTrainingDTO dto = new UserTrainingDTO();

        dto.setId(userTraining.getUtId()); // utId (UserTraining ID)
        dto.setTrainingPlanId(userTraining.getTrainingPlan().getTpId()); // Training Plan template ID
        dto.setName(userTraining.getTrainingPlan().getTitle());
        dto.setStartDate(userTraining.getStartDate());
        dto.setEndDate(userTraining.getEndDate());
        dto.setCompletionPercentage(userTraining.getCompletionPercentage());
        dto.setStatus(userTraining.getStatus());
        dto.setCurrentDay(userTraining.getCurrentDay());
        dto.setWeekNumber(userTraining.getWeekNumber());
        dto.setTotalWeeks(userTraining.getTotalWeeks());
        dto.setProgramId(userTraining.getProgramId());
        dto.setWorkoutsPerWeek(userTraining.getTrainingPlan().getWorkoutsPerWeek());

        return dto;
    }
    
    @Override
    @Transactional
    public NotificationResponse startTrainingPlan(Long trainingPlanId, Long userId, String startDate) {
        try {
            // Check if user exists
            if (!userRepository.existsById(userId)) {
                return new NotificationResponse(false, "User not found");
            }
            
            // Check if training plan exists
            TrainingPlan trainingPlan = trainingPlanRepository.findById(trainingPlanId)
                    .orElseThrow(() -> new RuntimeException("Training plan not found"));
            
            // Check if user already started this training plan
            if (userTrainingRepository.existsByUser_IdAndTrainingPlan_TpId(userId, trainingPlanId)) {
                return new NotificationResponse(false, "User already started this training plan");
            }
            
            // Parse start date
            LocalDate start = LocalDate.parse(startDate, DateTimeFormatter.ISO_LOCAL_DATE);
            
            // Calculate end date based on duration weeks
            int durationWeeks = trainingPlan.getDurationWeeks() != null ? trainingPlan.getDurationWeeks() : 4;
            LocalDate end = start.plusWeeks(durationWeeks);
            
            // Create UserTraining
            UserTraining userTraining = new UserTraining();
            userTraining.setUser(userRepository.findById(userId)
                    .orElseThrow(() -> new RuntimeException("User not found")));
            userTraining.setTrainingPlan(trainingPlan);
            userTraining.setStartDate(start);
            userTraining.setEndDate(end);
            // Plan từ template: số tuần lấy theo template (mặc định entity là 1 → UI hiện "Tuần 1/1").
            userTraining.setTotalWeeks(durationWeeks);
            userTraining.setCompletionPercentage(0.0);
            userTraining.setStatus("active");
            
            UserTraining savedUserTraining = userTrainingRepository.save(userTraining);
            log.debug("✅ [UserTrainingService] UserTraining saved successfully, utId: {}", savedUserTraining.getUtId());
            
            // Create PersonalizedPlanDetail for this user training
            // Sử dụng try-catch riêng để không ảnh hưởng đến transaction chính
            NotificationResponse personalizationResponse;
            try {
                log.debug("🔄 [UserTrainingService] Creating personalized plan details...");
                personalizationResponse = personalizationService.createPersonalizedPlanDetails(savedUserTraining.getUtId());
                if (personalizationResponse.isSuccess()) {
                    log.debug("✅ [UserTrainingService] Personalized plan details created successfully");
                } else {
                    log.debug("⚠️ [UserTrainingService] Could not create personalized plan details: {}", personalizationResponse.getMessage());
                }
            } catch (Exception e) {
                log.warn("❌ [UserTrainingService] Exception creating personalized plan details: {}", e.getMessage());
                log.error("Unexpected error", e);
                // Tạo response lỗi nhưng không throw exception để không rollback transaction chính
                personalizationResponse = new NotificationResponse(false, 
                        "Could not create personalized plan details: " + e.getMessage());
            }
            
            // Return response in FE format
            java.util.Map<String, Object> response = new java.util.HashMap<>();
            response.put("message", "Training plan started successfully");
            response.put("utId", savedUserTraining.getUtId());
            response.put("trainingPlanId", trainingPlanId);
            response.put("userId", userId);
            response.put("startDate", start.toString());
            response.put("endDate", end.toString());
            response.put("personalized", personalizationResponse.isSuccess());
            if (!personalizationResponse.isSuccess()) {
                response.put("personalizationError", personalizationResponse.getMessage());
            }
            
            return new NotificationResponse(true, "Training plan started successfully", response);
        } catch (Exception e) {
            return new NotificationResponse(false, "Error starting training plan: " + e.getMessage());
        }
    }

    @Override
    public NotificationResponse getUsersFollowingTrainingPlan(Long trainingPlanId) {
        try {
            List<UserTraining> userTrainings = userTrainingRepository.findByTrainingPlan_TpId(trainingPlanId);
            
            List<java.util.Map<String, Object>> usersList = userTrainings.stream()
                    .map(ut -> {
                        java.util.Map<String, Object> userMap = new java.util.HashMap<>();
                        userMap.put("id", ut.getUser().getId());
                        userMap.put("username", ut.getUser().getUserName());
                        userMap.put("email", ut.getUser().getEmail());
                        userMap.put("startDate", ut.getStartDate() != null ? ut.getStartDate().toString() : null);
                        userMap.put("completedDays", ut.getCompletedDays() != null ? ut.getCompletedDays() : 0);
                        // Calculate total days from start to end date
                        long totalDays = ut.getEndDate() != null && ut.getStartDate() != null
                                ? java.time.temporal.ChronoUnit.DAYS.between(ut.getStartDate(), ut.getEndDate())
                                : 0;
                        userMap.put("totalDays", totalDays);
                        userMap.put("completionPercentage", ut.getCompletionPercentage() != null ? ut.getCompletionPercentage() : 0.0);
                        userMap.put("status", ut.getStatus());
                        return userMap;
                    })
                    .collect(Collectors.toList());
            
            return new NotificationResponse(true, "Users following training plan retrieved successfully", usersList);
        } catch (Exception e) {
            return new NotificationResponse(false, "Error retrieving users: " + e.getMessage());
        }
    }

    /**
     * Xóa training plan của user
     * Chỉ user sở hữu mới có thể xóa
     * Xóa cascade: PersonalizedPlanDetail, DailyTrainingLog
     */
    @Override
    @Transactional
    public NotificationResponse deleteUserTraining(Long utId, Long userId) {
        try {
            // Tìm UserTraining
            UserTraining userTraining = userTrainingRepository.findById(utId)
                    .orElseThrow(() -> new RuntimeException("UserTraining not found with id: " + utId));

            // Kiểm tra quyền sở hữu - chỉ user sở hữu mới có thể xóa
            if (!userTraining.getUser().getId().equals(userId)) {
                return new NotificationResponse(false, 
                        "Unauthorized: You can only delete your own training plan");
            }

            Long trainingPlanId = userTraining.getTrainingPlan().getTpId();

            // 1. Xóa PersonalizedPlanDetail liên quan
            // Lấy tất cả TrainingPlanDetail của training plan này để biết các exercise nào thuộc plan này
            List<com.example.fitchallenge.Entity.TrainingPlanDetail> templateDetails = 
                    trainingPlanDetailRepository.findByTrainingPlan_TpId(trainingPlanId);
            
            java.util.Set<Long> exerciseIdsInPlan = templateDetails.stream()
                    .map(tpd -> tpd.getExercise() != null ? tpd.getExercise().getId() : null)
                    .filter(java.util.Objects::nonNull)
                    .collect(java.util.stream.Collectors.toSet());
            
            // Lấy tất cả PersonalizedPlanDetail của user
            List<com.example.fitchallenge.Entity.PersonalizedPlanDetail> allPersonalizedDetails = 
                    personalizedPlanDetailRepository.findByUser_Id(userId);
            
            // Lọc chỉ những cái có exercise thuộc training plan này
            List<com.example.fitchallenge.Entity.PersonalizedPlanDetail> personalizedDetailsToDelete = 
                    allPersonalizedDetails.stream()
                            .filter(ppd -> ppd.getExercise() != null && 
                                    exerciseIdsInPlan.contains(ppd.getExercise().getId()))
                            .collect(java.util.stream.Collectors.toList());
            
            personalizedPlanDetailRepository.deleteAll(personalizedDetailsToDelete);
            log.debug("✅ Deleted {}", personalizedDetailsToDelete.size() + " personalized plan details");

            // 2. Xóa DailyTrainingLog liên quan
            List<com.example.fitchallenge.Entity.DailyTrainingLog> dailyLogs = 
                    dailyTrainingLogRepository.findByUser_IdAndTrainingPlan_TpId(userId, trainingPlanId);
            dailyTrainingLogRepository.deleteAll(dailyLogs);
            log.debug("✅ Deleted {}", dailyLogs.size() + " daily training logs");

            // 3. Xóa UserTraining
            userTrainingRepository.delete(userTraining);
            log.debug("✅ Deleted UserTraining with id: {}", utId);

            return new NotificationResponse(true, 
                    "Training plan deleted successfully. Removed " + 
                    personalizedDetailsToDelete.size() + " personalized details and " + 
                    dailyLogs.size() + " daily logs.");
        } catch (Exception e) {
            log.error("Unexpected error", e);
            return new NotificationResponse(false, 
                    "Error deleting training plan: " + e.getMessage());
        }
    }
}
