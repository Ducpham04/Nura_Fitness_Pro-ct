package com.example.fitchallenge.utils;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GYM-01: đọc mức tạ (kg) và chi tiết từng hiệp từ body ghi log tập.
 *
 * Body có thể có:
 *  - "setDetails": [{"reps":10,"kg":20}, {"reps":8,"kg":22.5}, ...]  (kg null/thiếu = tạ cơ thể)
 *  - "weightKg": 22.5   (dùng khi không gửi setDetails)
 *
 * Kiểm tra hợp lý: kg trong [0; 500], reps trong [0; 1000], tối đa 20 hiệp. Giá trị ngoài khoảng → lỗi
 * tiếng Việt (IllegalArgumentException) để controller trả 400, không lưu số phi lý.
 */
public final class TrainingSetDetails {

    public static final double MAX_KG = 500.0;
    public static final int MAX_REPS = 1000;
    public static final int MAX_SETS = 20;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    /** weightKg: mức tạ nặng nhất (null nếu không có), setDetailsJson: JSON đã chuẩn hoá (null nếu không có). */
    public record Parsed(Double weightKg, String setDetailsJson) {
        public boolean isEmpty() {
            return weightKg == null && setDetailsJson == null;
        }
    }

    private TrainingSetDetails() {
    }

    public static Parsed parse(Map<String, Object> analysisData) {
        if (analysisData == null) return new Parsed(null, null);

        Double maxKg = null;
        String json = null;

        Object rawSets = analysisData.get("setDetails");
        if (rawSets instanceof List<?> list && !list.isEmpty()) {
            if (list.size() > MAX_SETS) {
                throw new IllegalArgumentException("Tối đa " + MAX_SETS + " hiệp cho một bài.");
            }
            List<Map<String, Object>> normalized = new ArrayList<>();
            int index = 1;
            for (Object item : list) {
                if (!(item instanceof Map<?, ?> m)) {
                    throw new IllegalArgumentException("Chi tiết hiệp không hợp lệ.");
                }
                Integer reps = toInt(m.get("reps"));
                if (reps == null || reps < 0 || reps > MAX_REPS) {
                    throw new IllegalArgumentException("Số lần mỗi hiệp phải từ 0 đến " + MAX_REPS + ".");
                }
                Double kg = toKg(m.get("kg"));
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("set", index++);
                row.put("reps", reps);
                row.put("kg", kg);
                normalized.add(row);
                if (kg != null && (maxKg == null || kg > maxKg)) maxKg = kg;
            }
            try {
                json = MAPPER.writeValueAsString(normalized);
            } catch (JsonProcessingException e) {
                throw new IllegalArgumentException("Chi tiết hiệp không hợp lệ.");
            }
        }

        if (maxKg == null && analysisData.containsKey("weightKg")) {
            maxKg = toKg(analysisData.get("weightKg"));
        }
        return new Parsed(maxKg, json);
    }

    private static Double toKg(Object raw) {
        if (raw == null) return null;
        double kg;
        if (raw instanceof Number n) {
            kg = n.doubleValue();
        } else {
            String s = raw.toString().trim().replace(',', '.');
            if (s.isEmpty()) return null;
            try {
                kg = Double.parseDouble(s);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Mức tạ phải là số (kg).");
            }
        }
        if (Double.isNaN(kg) || kg < 0 || kg > MAX_KG) {
            throw new IllegalArgumentException("Mức tạ phải từ 0 đến " + (int) MAX_KG + " kg.");
        }
        if (kg == 0) return null; // 0 kg = tạ cơ thể
        return Math.round(kg * 100.0) / 100.0;
    }

    private static Integer toInt(Object raw) {
        if (raw instanceof Number n) return n.intValue();
        if (raw == null) return null;
        try {
            return Integer.parseInt(raw.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
