package com.example.fitchallenge.workout;

import com.example.fitchallenge.Entity.Exercise;
import com.example.fitchallenge.utils.TrainingSetDetails;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * GYM-01: lịch tập cơ bản khi không có AI + ghi mức tạ từng hiệp.
 */
class GymLoggingTest {

    private static Exercise ex(long id, String force, String category) {
        Exercise e = new Exercise();
        e.setId(id);
        e.setExerciseName("Bài " + id);
        e.setForceType(force);
        e.setExerciseCategory(category);
        e.setDifficultyLevel(Exercise.DifficultyLevel.EASY);
        return e;
    }

    private static List<Exercise> catalog() {
        List<Exercise> list = new ArrayList<>();
        long id = 1;
        for (String f : List.of("PUSH", "PULL", "LEGS", "CORE", "CARDIO")) {
            for (int i = 0; i < 5; i++) list.add(ex(id++, f, i == 0 ? "ISOLATION" : "COMPOUND"));
        }
        return list;
    }

    @Test
    @SuppressWarnings("unchecked")
    void ruleBasedTemplateKeepsPrescribedPatternAndFillsPools() {
        List<String> pattern = List.of("upper", "lower", "rest", "upper", "lower", "rest", "rest");
        Map<String, Object> t = RuleBasedWorkoutTemplate.build(catalog(), pattern, "weight_loss", 45, "moderate");

        assertEquals(pattern, t.get("weekly_pattern"));
        Map<String, List<Long>> pool = (Map<String, List<Long>>) t.get("exercise_pool");
        assertEquals(2, pool.size(), "chỉ có pool cho buổi tập, không có rest");
        // upper = xen kẽ đẩy (1..5) và kéo (6..10), bài đa khớp lên trước
        assertEquals(List.of(2L, 7L, 3L, 8L, 4L, 9L, 5L, 10L), pool.get("upper"));
        // lower = chỉ bài chân (11..15)
        assertTrue(pool.get("lower").stream().allMatch(i -> i >= 11 && i <= 15));
        assertEquals(5, pool.get("lower").size());
        assertEquals(3, t.get("base_sets"));
        assertEquals(12, t.get("base_reps"));
        assertEquals(60, t.get("base_rest_seconds"));
        assertEquals(List.of(RuleBasedWorkoutTemplate.FALLBACK_NOTE), t.get("adaptation_notes"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void ruleBasedTemplateFullBodyCoversAllGroupsAndDefaultsPattern() {
        Map<String, Object> t = RuleBasedWorkoutTemplate.build(catalog(), (List<String>) null, null, 45, null);
        assertEquals(7, ((List<String>) t.get("weekly_pattern")).size());
        List<Long> fb = ((Map<String, List<Long>>) t.get("exercise_pool")).get("full_body");
        assertTrue(fb.stream().anyMatch(i -> i <= 5), "có bài đẩy");
        assertTrue(fb.stream().anyMatch(i -> i >= 6 && i <= 10), "có bài kéo");
        assertTrue(fb.stream().anyMatch(i -> i >= 11 && i <= 15), "có bài chân");
        assertTrue(fb.stream().anyMatch(i -> i >= 16 && i <= 20), "có bài bụng");
        assertEquals("maintenance", t.get("goal"));
    }

    @Test
    void ruleBasedTemplateRespectsCautiousPrescription() {
        TrainingPrescription rx = TrainingPrescription.builder()
                .weeklyPattern(List.of("full_body", "rest", "full_body", "rest", "full_body", "rest", "rest"))
                .repRangeHint("12-15")
                .intensityCapPct(50)
                .build();
        // nhóm C muốn "strength" (4×6) → vẫn bị kẹp về ≤ 3 hiệp, 12 lần, cường độ thấp
        Map<String, Object> t = RuleBasedWorkoutTemplate.build(catalog(), rx, "strength", 30, "high");
        assertEquals(3, t.get("base_sets"));
        assertEquals(12, t.get("base_reps"));
        assertEquals("low", t.get("intensity"));
        assertEquals(rx.getWeeklyPattern(), t.get("weekly_pattern"));
    }

    @Test
    void setDetailsTakesHeaviestWeightAndNormalisesJson() {
        Map<String, Object> body = new HashMap<>();
        body.put("setDetails", List.of(
                Map.of("reps", 10, "kg", 20),
                Map.of("reps", 8, "kg", "22,5"),
                new HashMap<>(Map.of("reps", 6))));
        TrainingSetDetails.Parsed p = TrainingSetDetails.parse(body);
        assertEquals(22.5, p.weightKg());
        assertEquals("[{\"set\":1,\"reps\":10,\"kg\":20.0},{\"set\":2,\"reps\":8,\"kg\":22.5},{\"set\":3,\"reps\":6,\"kg\":null}]",
                p.setDetailsJson());
    }

    @Test
    void setDetailsRejectsUnrealisticValues() {
        assertThrows(IllegalArgumentException.class,
                () -> TrainingSetDetails.parse(Map.of("setDetails", List.of(Map.of("reps", 10, "kg", 900)))));
        assertThrows(IllegalArgumentException.class,
                () -> TrainingSetDetails.parse(Map.of("setDetails", List.of(Map.of("reps", -1, "kg", 10)))));
        assertThrows(IllegalArgumentException.class,
                () -> TrainingSetDetails.parse(Map.of("weightKg", "abc")));
    }

    @Test
    void noWeightMeansEmpty() {
        assertTrue(TrainingSetDetails.parse(Map.of("repsCompleted", 30)).isEmpty());
        assertTrue(TrainingSetDetails.parse(null).isEmpty());
        assertNull(TrainingSetDetails.parse(Map.of("weightKg", 0)).weightKg(), "0 kg = tạ cơ thể");
    }
}
