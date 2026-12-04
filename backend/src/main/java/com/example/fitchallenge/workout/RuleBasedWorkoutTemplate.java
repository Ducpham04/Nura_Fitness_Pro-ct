package com.example.fitchallenge.workout;

import com.example.fitchallenge.Entity.Exercise;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Dựng "program template" (cùng định dạng ai-service trả về) KHÔNG cần AI.
 *
 * Dùng khi dịch vụ AI không gọi được hoặc trả kết quả hỏng (GYM-01): người dùng vẫn
 * có lịch tập để ra phòng gym. Lịch tuần lấy đúng đơn tập backend (PersonalizationResolver),
 * bài tập lấy từ danh sách đã lọc an toàn (chấn thương, thiết bị, độ khó, low-impact), và
 * khối lượng bị kẹp theo đơn tập (khoảng rep gợi ý, trần cường độ) giống ràng buộc gửi cho AI.
 * Khác đường AI ở chỗ pool bài chọn theo quy tắc cố định.
 */
public final class RuleBasedWorkoutTemplate {

    public static final String FALLBACK_NOTE =
            "Trợ lý AI đang bận nên Viway dựng lịch tập cơ bản từ kho bài tập có sẵn, "
                    + "vẫn theo mục tiêu, số buổi và thiết bị bạn chọn. Bạn có thể tạo lại bằng AI sau.";

    private static final List<String> DEFAULT_PATTERN =
            List.of("full_body", "rest", "full_body", "rest", "full_body", "rest", "rest");

    private static final int MAX_POOL = 8;

    private RuleBasedWorkoutTemplate() {
    }

    /** Dùng đơn tập: lịch tuần + kẹp rep theo repRangeHint + trần cường độ (tầng rủi ro B/C). */
    public static Map<String, Object> build(List<Exercise> safeExercises, TrainingPrescription rx,
                                            String goal, int durationMinutes, String intensity) {
        Map<String, Object> t = build(safeExercises, rx != null ? rx.getWeeklyPattern() : null,
                goal, durationMinutes, intensity);
        if (rx == null) return t;
        int[] range = parseRange(rx.getRepRangeHint());
        if (range != null) {
            int reps = (Integer) t.get("base_reps");
            t.put("base_reps", Math.max(range[0], Math.min(range[1], reps)));
        }
        int cap = rx.getIntensityCapPct();
        if (cap > 0 && cap <= 68) {
            // Nhóm thận trọng: tối đa 3 hiệp, không cho cường độ cao
            t.put("base_sets", Math.min(3, (Integer) t.get("base_sets")));
            t.put("intensity", cap <= 50 ? "low" : ("high".equalsIgnoreCase(Objects.toString(t.get("intensity"), "")) ? "moderate" : t.get("intensity")));
        }
        return t;
    }

    static int[] parseRange(String hint) {
        if (hint == null) return null;
        String[] parts = hint.trim().split("\\s*-\\s*");
        try {
            if (parts.length == 2) {
                int a = Integer.parseInt(parts[0]), b = Integer.parseInt(parts[1]);
                return a <= b ? new int[]{a, b} : new int[]{b, a};
            }
            if (parts.length == 1 && !parts[0].isEmpty()) {
                int a = Integer.parseInt(parts[0]);
                return new int[]{a, a};
            }
        } catch (NumberFormatException ignored) {
            // gợi ý không phải số → bỏ qua
        }
        return null;
    }

    public static Map<String, Object> build(List<Exercise> safeExercises, List<String> prescribedPattern,
                                            String goal, int durationMinutes, String intensity) {
        List<String> pattern = prescribedPattern != null && prescribedPattern.size() == 7
                ? new ArrayList<>(prescribedPattern)
                : new ArrayList<>(DEFAULT_PATTERN);

        List<Exercise> sorted = safeExercises.stream()
                .filter(Objects::nonNull)
                .sorted(Comparator
                        // Bài đa khớp trước (squat, đẩy ngực, kéo xà…), rồi dễ trước khó, rồi theo id cho ổn định
                        .comparing((Exercise e) -> "COMPOUND".equalsIgnoreCase(e.getExerciseCategory()) ? 0 : 1)
                        .thenComparing(e -> difficultyRank(e.getDifficultyLevel()))
                        .thenComparing(Exercise::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        Map<String, List<Long>> pool = new LinkedHashMap<>();
        for (String type : new LinkedHashSet<>(pattern)) {
            if ("rest".equals(type) || "rest_day".equals(type)) continue;
            pool.put(type, poolFor(type, sorted));
        }

        Map<String, Object> template = new LinkedHashMap<>();
        template.put("goal", goal != null ? goal : "maintenance");
        template.put("weekly_pattern", pattern);
        template.put("exercise_pool", pool);
        int[] volume = baseVolume(goal);
        template.put("base_sets", volume[0]);
        template.put("base_reps", volume[1]);
        template.put("base_rest_seconds", volume[2]);
        template.put("progression_rate", 0.05);
        template.put("duration_minutes", durationMinutes);
        template.put("intensity", intensity != null ? intensity : "moderate");
        template.put("adaptation_notes", new ArrayList<>(List.of(FALLBACK_NOTE)));
        template.put("generated_by", "rule_based");
        return template;
    }

    /** Bộ số mặc định theo mục tiêu (sets, reps, nghỉ giây) — khoảng phổ biến của ACSM/NSCA. */
    static int[] baseVolume(String goal) {
        String g = goal == null ? "" : goal.toLowerCase(Locale.ROOT);
        return switch (g) {
            case "strength" -> new int[]{4, 6, 120};
            case "muscle_gain" -> new int[]{3, 10, 90};
            case "endurance" -> new int[]{3, 15, 45};
            case "weight_loss" -> new int[]{3, 12, 60};
            default -> new int[]{3, 12, 75};
        };
    }

    private static List<Long> poolFor(String sessionType, List<Exercise> sorted) {
        return switch (sessionType) {
            case "upper_push", "push" -> pick(sorted, Set.of("PUSH"), MAX_POOL);
            case "upper_pull", "pull" -> pick(sorted, Set.of("PULL"), MAX_POOL);
            case "upper" -> interleave(MAX_POOL, pick(sorted, Set.of("PUSH"), MAX_POOL), pick(sorted, Set.of("PULL"), MAX_POOL));
            case "lower" -> pick(sorted, Set.of("LEGS"), MAX_POOL);
            case "core" -> pick(sorted, Set.of("CORE"), MAX_POOL);
            case "cardio_core" -> interleave(MAX_POOL, pick(sorted, Set.of("CARDIO"), MAX_POOL), pick(sorted, Set.of("CORE"), MAX_POOL));
            // full_body: xen kẽ đẩy / kéo / chân / bụng để buổi nào cũng đủ 4 nhóm
            default -> interleave(MAX_POOL,
                    pick(sorted, Set.of("PUSH"), MAX_POOL),
                    pick(sorted, Set.of("PULL"), MAX_POOL),
                    pick(sorted, Set.of("LEGS"), MAX_POOL),
                    pick(sorted, Set.of("CORE"), MAX_POOL));
        };
    }

    private static List<Long> pick(List<Exercise> sorted, Set<String> forceTypes, int limit) {
        return sorted.stream()
                .filter(e -> forceTypes.contains(Objects.toString(e.getForceType(), "").toUpperCase(Locale.ROOT)))
                .map(Exercise::getId)
                .filter(Objects::nonNull)
                .limit(limit)
                .toList();
    }

    @SafeVarargs
    private static List<Long> interleave(int limit, List<Long>... lists) {
        LinkedHashSet<Long> out = new LinkedHashSet<>();
        int maxLen = 0;
        for (List<Long> l : lists) maxLen = Math.max(maxLen, l.size());
        for (int i = 0; i < maxLen && out.size() < limit; i++) {
            for (List<Long> l : lists) {
                if (i < l.size() && out.size() < limit) out.add(l.get(i));
            }
        }
        return new ArrayList<>(out);
    }

    private static int difficultyRank(Exercise.DifficultyLevel level) {
        if (level == null) return 1;
        return switch (level) {
            case EASY -> 0;
            case MEDIUM -> 1;
            case HARD -> 2;
        };
    }
}
