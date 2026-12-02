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
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

/**
 * D00: PR #7 và auto/dev từng cùng dùng V25/V26 cho hai migration khác nhau. Flyway sẽ dừng khởi động
 * nếu hai file trùng số phiên bản, nên test này chặn sớm việc đó (Flyway cho nhảy số, chỉ cấm trùng),
 * và kiểm dạng câu lệnh của phần chuyển từ PR #7 (V30, V31): chỉ UPDATE ảnh / thêm cột nullable.
 * Nếu Đức chọn cách khác ở Q07 thì sửa test thứ hai theo.
 */
class FlywayMigrationVersionTest {

    private static final Path DIR = Paths.get("src/main/resources/db/migration");
    private static final Pattern NAME = Pattern.compile("^V(\\d+)__[A-Za-z0-9_]+\\.sql$");

    private static List<Path> migrationFiles() throws IOException {
        try (Stream<Path> s = Files.list(DIR)) {
            return s.filter(p -> p.getFileName().toString().endsWith(".sql")).sorted().toList();
        }
    }

    @Test
    void moiFileDungMauTenVaKhongTrungSoPhienBan() throws IOException {
        Map<Integer, List<String>> byVersion = new TreeMap<>();
        List<String> badNames = new ArrayList<>();
        for (Path p : migrationFiles()) {
            String name = p.getFileName().toString();
            Matcher m = NAME.matcher(name);
            if (!m.matches()) {
                badNames.add(name);
                continue;
            }
            byVersion.computeIfAbsent(Integer.parseInt(m.group(1)), k -> new ArrayList<>()).add(name);
        }
        assertTrue(badNames.isEmpty(), "Tên migration không đúng mẫu V<n>__ten.sql: " + badNames);

        List<String> duplicates = byVersion.values().stream().filter(v -> v.size() > 1)
                .map(Object::toString).toList();
        assertTrue(duplicates.isEmpty(), "Trùng số phiên bản Flyway: " + duplicates);

    }

    @Test
    void phanChuyenTuPr7KhongDungLaiV25V26CuaPr7() throws IOException {
        Set<String> names = new HashSet<>();
        for (Path p : migrationFiles()) names.add(p.getFileName().toString());
        // Hai tên này là migration của PR #7; nếu xuất hiện trên auto/dev là đã trùng V25/V26.
        assertFalse(names.contains("V25__fix_exercise_media.sql"));
        assertFalse(names.contains("V26__dish_recipe_and_quantity.sql"));
        assertTrue(names.contains("V30__fix_exercise_media.sql"));
        assertTrue(names.contains("V31__dish_recipe_and_quantity.sql"));
    }

    @Test
    void v30v31ChiCapNhatHoacThemCotNullableKhongXoaDuLieu() throws IOException {
        for (String f : List.of("V30__fix_exercise_media.sql", "V31__dish_recipe_and_quantity.sql")) {
            String sql = Files.readString(DIR.resolve(f), StandardCharsets.UTF_8);
            String code = sql.lines().filter(l -> !l.trim().startsWith("--"))
                    .reduce("", (a, b) -> a + "\n" + b).toUpperCase(Locale.ROOT);
            assertFalse(code.contains("DELETE "), f + " không được xoá dữ liệu");
            assertFalse(code.contains("DROP "), f + " không được drop");
            assertFalse(code.contains("TRUNCATE"), f + " không được truncate");
            assertFalse(code.contains("NOT NULL"), f + " chỉ thêm cột nullable");
        }

        String v30 = Files.readString(DIR.resolve("V30__fix_exercise_media.sql"), StandardCharsets.UTF_8);
        List<String> updates = v30.lines().filter(l -> l.startsWith("UPDATE ")).toList();
        assertEquals(97, updates.size(), "PR #7 sửa ảnh của 97 bài tập");
        Pattern row = Pattern.compile("^UPDATE exercises SET image_url = 'https://cdn\\.jsdelivr\\.net/gh/yuhonas/"
                + "free-exercise-db@main/exercises/[A-Za-z0-9_\\-]+/0\\.jpg' WHERE exercise_name = '(?:[^']|'')+';$");
        for (String u : updates) {
            assertTrue(row.matcher(u).matches(), "Dòng UPDATE lạ: " + u);
        }

        String v31 = Files.readString(DIR.resolve("V31__dish_recipe_and_quantity.sql"), StandardCharsets.UTF_8);
        assertEquals(3, v31.lines().filter(l -> l.startsWith("ALTER TABLE") && l.contains("ADD COLUMN IF NOT EXISTS")).count());
    }
}
