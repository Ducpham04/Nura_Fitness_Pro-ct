package com.example.fitchallenge.controller;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.Security.AuthenticatedUserIdResolver;
import com.example.fitchallenge.config.NotificationResponse;
import com.example.fitchallenge.exception.QuotaExceededException;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.nutrition.QuickMealPresets;
import com.example.fitchallenge.service.LogLimitService;
import com.example.fitchallenge.service.ManualNutritionLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@RestController
@RequestMapping("/api/daily-nutrition")
@RequiredArgsConstructor
public class DailyNutritionLogController {

    private final DailyNutritionLogRepository logRepository;
    private final UserRepository userRepository;
    private final AuthenticatedUserIdResolver authUser;
    private final LogLimitService logLimitService;
    private final ManualNutritionLogService manualNutritionLogService;

    /**
     * QA-20: danh sách món Việt/đồ uống thường gặp để ghi nhanh khi không có AI.
     * Số liệu là ước tính (verified=false), UI phải ghi "ước tính".
     */
    @GetMapping("/presets")
    public ResponseEntity<Map<String, Object>> getPresets() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("verified", false);
        body.put("dataSource", QuickMealPresets.DATA_SOURCE);
        body.put("items", QuickMealPresets.all().stream().map(QuickMealPresets.Preset::toMap).toList());
        return ResponseEntity.ok(body);
    }

    /**
     * QA-20: ghi bữa ăn không cần AI. Body: {@code presetCode} (+ {@code servings}) hoặc
     * {@code mealName} + {@code calories} (+ {@code protein}/{@code carbs}/{@code fat} tuỳ chọn);
     * {@code mealType} BREAKFAST/LUNCH/DINNER/SNACK/OTHER; {@code date} yyyy-MM-dd (ghi bù ≤ 7 ngày).
     * Sai dữ liệu → 400 (không mất lượt), hết lượt ghi trong ngày → 429. Không trừ credit AI.
     */
    @PostMapping("/manual")
    public ResponseEntity<Map<String, Object>> logManual(
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @RequestBody Map<String, Object> request) {
        Long userId = authUser.resolve(headerUserId);
        DailyNutritionLog saved = manualNutritionLogService.log(userId, request);

        Map<String, Object> log = new LinkedHashMap<>();
        log.put("id", saved.getId());
        log.put("date", saved.getTrackingDate().toString());
        log.put("mealName", saved.getMealName());
        log.put("mealType", saved.getMealType());
        log.put("calories", saved.getCalories());
        log.put("protein", saved.getProtein());
        log.put("carbs", saved.getCarbs());
        log.put("fat", saved.getFat());
        log.put("source", saved.getSource());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("message", "Đã ghi bữa ăn");
        body.put("log", log);
        return ResponseEntity.status(201).body(body);
    }

    /**
     * QA-23: xem lại các bữa đã ghi theo ngày (mọi nguồn), mới nhất trước, kèm tổng kcal/macro từng
     * ngày. {@code from}/{@code to} yyyy-MM-dd, tối đa 31 ngày; bỏ trống → 6 ngày trước tới ngày mai theo giờ máy chủ
     * (DATA-10: bữa sáng giờ VN có thể nằm ở ngày mai). Bữa PLAN (tick thực đơn) cũng được liệt kê.
     * Chỉ đọc dữ liệu của người đăng nhập (userId từ JWT).
     */
    @GetMapping("/entries")
    public ResponseEntity<Map<String, Object>> getEntries(
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        Long userId = authUser.resolve(headerUserId);
        return ResponseEntity.ok(manualNutritionLogService.listEntries(userId, from, to));
    }

    /** QA-23 / U3: sửa bữa ghi tay của chính mình (400 nếu sai dữ liệu/không phải bữa ghi tay, 404 nếu không có). */
    @PutMapping("/manual/{logId}")
    public ResponseEntity<Map<String, Object>> updateManual(
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @PathVariable Long logId,
            @RequestBody Map<String, Object> request) {
        Long userId = authUser.resolve(headerUserId);
        DailyNutritionLog saved = manualNutritionLogService.update(userId, logId, request);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("message", "Đã sửa bữa ăn");
        body.put("log", ManualNutritionLogService.toEntryMap(saved));
        return ResponseEntity.ok(body);
    }

    /** QA-20 / U3: xoá bữa ghi tay của chính mình (404 nếu không có hoặc không phải của mình). */
    @DeleteMapping("/manual/{logId}")
    public ResponseEntity<Map<String, Object>> deleteManual(
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @PathVariable Long logId) {
        Long userId = authUser.resolve(headerUserId);
        manualNutritionLogService.delete(userId, logId);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("message", "Đã xoá bữa ăn");
        return ResponseEntity.ok(body);
    }

    @PostMapping("/log")
    public ResponseEntity<NotificationResponse> logMeal(
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @RequestBody Map<String, Object> request) {

        // userId từ JWT — không tin header/body để chống ghi log vào tài khoản người khác
        Long userId = authUser.resolve(headerUserId);

        try {
            logLimitService.ensureAndConsume(userId, LogLimitService.LogType.NUTRITION);
        } catch (QuotaExceededException e) {
            return ResponseEntity.status(429).body(new NotificationResponse(false, e.getMessage()));
        }

        User user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("User not found"));

        DailyNutritionLog log = DailyNutritionLog.builder()
                .user(user)
                .trackingDate(LocalDate.now())
                .mealName((String) request.get("mealName"))
                .mealType((String) request.getOrDefault("mealType", "OTHER"))
                .calories(new BigDecimal(request.getOrDefault("calories", 0).toString()))
                .protein(new BigDecimal(request.getOrDefault("protein", 0).toString()))
                .carbs(new BigDecimal(request.getOrDefault("carbs", 0).toString()))
                .fat(new BigDecimal(request.getOrDefault("fat", 0).toString()))
                .cost(((Number) request.getOrDefault("cost", 0)).intValue())
                .source(ManualNutritionLogService.SOURCE_AI_SCAN)
                .build();

        logRepository.save(log);

        return ResponseEntity.ok(new NotificationResponse(true, "Meal logged successfully"));
    }

    // Lịch tuân thủ dinh dưỡng: gộp kcal + macro theo từng ngày trong khoảng from..to.
    // userId luôn lấy từ JWT (path chỉ để REST cho rõ) — chống đọc log tài khoản người khác.
    @GetMapping("/{pathUserId}/daily")
    public ResponseEntity<List<Map<String, Object>>> getDailyNutrition(
            @PathVariable Long pathUserId,
            @RequestHeader(value = "userId", required = false) Long headerUserId,
            @RequestParam String from,
            @RequestParam String to) {

        Long userId = authUser.resolve(headerUserId);
        LocalDate start = LocalDate.parse(from);
        LocalDate end = LocalDate.parse(to);

        List<DailyNutritionLog> logs = logRepository.findByUser_IdAndTrackingDateBetween(userId, start, end);

        // date -> [calories, protein, carbs, fat]
        Map<LocalDate, double[]> byDate = new TreeMap<>();
        for (DailyNutritionLog l : logs) {
            double[] agg = byDate.computeIfAbsent(l.getTrackingDate(), k -> new double[4]);
            agg[0] += l.getCalories() != null ? l.getCalories().doubleValue() : 0;
            agg[1] += l.getProtein() != null ? l.getProtein().doubleValue() : 0;
            agg[2] += l.getCarbs() != null ? l.getCarbs().doubleValue() : 0;
            agg[3] += l.getFat() != null ? l.getFat().doubleValue() : 0;
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<LocalDate, double[]> e : byDate.entrySet()) {
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", e.getKey().toString());
            day.put("calories", Math.round(e.getValue()[0]));
            day.put("protein", Math.round(e.getValue()[1]));
            day.put("carbs", Math.round(e.getValue()[2]));
            day.put("fat", Math.round(e.getValue()[3]));
            result.add(day);
        }
        return ResponseEntity.ok(result);
    }
}
