package com.example.fitchallenge.db;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

/**
 * QA-24: V2 chèn exercise_name_vi = NULL cho mọi bài → Tập/Nhật ký hiện tên tiếng Anh.
 * V32 điền tên Việt. Test khẳng định: (1) V32 chỉ UPDATE, không xoá/không đổi schema;
 * (2) chỉ ghi vào ô đang trống (không đè tên admin đã sửa); (3) mọi bài trong V2 đều có tên Việt;
 * (4) không trùng tên gốc, tên Việt không rỗng và khác tên tiếng Anh (trừ "Plank", "Burpee").
 */
class ExerciseNameViMigrationTest {

    private static final Path DIR = Paths.get("src/main/resources/db/migration");
    private static final Pattern PAIR = Pattern.compile("^\\s*\\('((?:[^']|'')*)', '((?:[^']|'')*)'\\),?\\s*$");

    private static String code(String sql) {
        return sql.lines().filter(l -> !l.trim().startsWith("--"))
                .reduce("", (a, b) -> a + "\n" + b);
    }

    private static Map<String, String> pairs() throws IOException {
        String sql = Files.readString(DIR.resolve("V32__exercise_name_vi.sql"), StandardCharsets.UTF_8);
        Map<String, String> m = new LinkedHashMap<>();
        List<String> dup = new ArrayList<>();
        List<String> unparsed = new ArrayList<>();
        for (String line : sql.lines().toList()) {
            Matcher x = PAIR.matcher(line);
            if (!x.matches()) {
                // Dòng VALUES nào không đọc được (VD có chú thích cuối dòng) thì báo lỗi, không bỏ qua im lặng.
                if (line.trim().startsWith("('")) unparsed.add(line.trim());
                continue;
            }
            String en = x.group(1).replace("''", "'");
            String vi = x.group(2).replace("''", "'");
            if (m.put(en, vi) != null) dup.add(en);
        }
        assertTrue(dup.isEmpty(), "Trùng tên gốc trong V32: " + dup);
        assertTrue(unparsed.isEmpty(), "Dòng VALUES không đúng mẫu ('tên gốc', 'tên Việt'): " + unparsed);
        assertTrue(m.size() >= 70, "V32 phải có ít nhất 70 cặp tên");
        return m;
    }

    @Test
    void v32ChiUpdateVaoOTrong() throws IOException {
        String up = code(Files.readString(DIR.resolve("V32__exercise_name_vi.sql"), StandardCharsets.UTF_8))
                .toUpperCase(Locale.ROOT);
        for (String bad : List.of("DELETE ", "DROP ", "TRUNCATE", "ALTER ", "INSERT ", "CREATE ")) {
            assertFalse(up.contains(bad), "V32 không được chứa " + bad.trim());
        }
        assertTrue(up.contains("UPDATE EXERCISES"));
        assertTrue(up.contains("E.EXERCISE_NAME_VI IS NULL OR BTRIM(E.EXERCISE_NAME_VI) = ''"),
                "V32 chỉ được ghi vào ô exercise_name_vi đang trống");
    }

    @Test
    void moiBaiTrongV2DeuCoTenViet() throws IOException {
        String v2 = Files.readString(DIR.resolve("V2__seed_master_data.sql"), StandardCharsets.UTF_8);
        // exercise_name nằm ngay trước exercise_name_vi (NULL) và exercise_type trong câu INSERT của V2.
        Pattern row = Pattern.compile("INSERT INTO public\\.exercises .*? VALUES \\(\\d+, .*?'[A-Z_]+', '((?:[^']|'')*)', NULL, '[A-Z_]+'");
        Matcher x = row.matcher(v2);
        Set<String> v2Names = new TreeSet<>();
        while (x.find()) v2Names.add(x.group(1).replace("''", "'"));
        assertEquals(70, v2Names.size(), "V2 có 70 bài tập");

        Map<String, String> m = pairs();
        List<String> missing = v2Names.stream().filter(n -> !m.containsKey(n)).toList();
        assertTrue(missing.isEmpty(), "Bài trong V2 chưa có tên Việt: " + missing);
    }

    @Test
    void tenVietKhongRongVaDaDich() throws IOException {
        Set<String> keepAsIs = Set.of("Plank", "Burpee");
        for (Map.Entry<String, String> e : pairs().entrySet()) {
            assertFalse(e.getValue().isBlank(), e.getKey());
            assertTrue(e.getValue().length() <= 40, "Tên Việt quá dài: " + e.getValue());
            if (!keepAsIs.contains(e.getKey())) {
                assertNotEquals(e.getKey(), e.getValue(), "Chưa dịch: " + e.getKey());
            }
        }
    }
}
