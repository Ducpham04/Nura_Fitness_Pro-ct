package com.example.fitchallenge.nutrition;

import java.text.Normalizer;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Quyết định một món/thực phẩm có phải loại bỏ vì dị ứng hoặc "không ăn" hay không.
 *
 * <p>Vì sao cần lớp này (trước đây so khớp chuỗi con trên TÊN MÓN đã bỏ dấu):
 * <ul>
 *   <li>"dị ứng hải sản" không chặn món nào — không tên món nào chứa chữ "hải sản"
 *       (Tôm rim, Mực xào, Canh chua cá...). → mở rộng NHÓM dị ứng thành danh sách thực phẩm.</li>
 *   <li>Chỉ xét tên món: "Canh chua cá" có cá basa nhưng tên không nói "hải sản".
 *       → xét cả TÊN NGUYÊN LIỆU của món.</li>
 *   <li>Bỏ dấu làm "cá" = "cà" → người dị ứng cá bị chặn oan món cà chua; và NFD không tách
 *       "đ" nên "đậu phộng" không bao giờ khớp. → nhóm dị ứng so khớp CÓ DẤU, theo TỪ;
 *       từ khóa thường thì chuẩn hóa có đổi đ→d.</li>
 * </ul>
 */
public final class AllergenMatcher {

    private AllergenMatcher() {}

    /** Khóa nhóm (đã chuẩn hóa không dấu) → thực phẩm thuộc nhóm (có dấu, viết thường). */
    private static final Map<String, List<String>> GROUPS = Map.ofEntries(
            Map.entry("hai san", List.of("tôm", "tép", "cua", "ghẹ", "mực", "bạch tuộc", "ngao", "nghêu", "sò", "hến", "ốc", "cá")),
            Map.entry("seafood", List.of("tôm", "tép", "cua", "ghẹ", "mực", "bạch tuộc", "ngao", "nghêu", "sò", "hến", "ốc", "cá")),
            Map.entry("ca", List.of("cá")),
            Map.entry("fish", List.of("cá")),
            Map.entry("tom", List.of("tôm", "tép", "cua", "ghẹ")),
            Map.entry("tep", List.of("tôm", "tép")),
            Map.entry("shrimp", List.of("tôm", "tép")),
            Map.entry("giap xac", List.of("tôm", "tép", "cua", "ghẹ")),
            Map.entry("shellfish", List.of("tôm", "tép", "cua", "ghẹ", "ngao", "nghêu", "sò", "hến", "ốc")),
            Map.entry("cua", List.of("cua", "ghẹ")),
            Map.entry("crab", List.of("cua", "ghẹ")),
            Map.entry("muc", List.of("mực", "bạch tuộc")),
            Map.entry("squid", List.of("mực", "bạch tuộc")),
            Map.entry("nhuyen the", List.of("mực", "bạch tuộc", "ngao", "nghêu", "sò", "hến", "ốc")),
            Map.entry("ngao", List.of("ngao", "nghêu", "sò", "hến")),
            Map.entry("ngheu", List.of("ngao", "nghêu", "sò", "hến")),
            Map.entry("so", List.of("sò", "ngao", "nghêu", "hến")),
            Map.entry("oc", List.of("ốc")),
            Map.entry("trung", List.of("trứng")),
            Map.entry("egg", List.of("trứng")),
            Map.entry("sua", List.of("sữa", "phô mai")),
            Map.entry("milk", List.of("sữa", "phô mai")),
            Map.entry("lactose", List.of("sữa", "phô mai")),
            Map.entry("dairy", List.of("sữa", "phô mai")),
            Map.entry("dau phong", List.of("đậu phộng", "lạc")),
            Map.entry("lac", List.of("đậu phộng", "lạc")),
            Map.entry("peanut", List.of("đậu phộng", "lạc")),
            Map.entry("dau nanh", List.of("đậu nành", "đậu phụ", "tempeh")),
            Map.entry("soy", List.of("đậu nành", "đậu phụ", "tempeh")),
            Map.entry("gluten", List.of("bánh mì", "mì", "bột mì")),
            Map.entry("lua mi", List.of("bánh mì", "mì", "bột mì")),
            Map.entry("bot mi", List.of("bánh mì", "mì", "bột mì")),
            Map.entry("wheat", List.of("bánh mì", "mì", "bột mì")),
            Map.entry("hat dieu", List.of("hạt điều")),
            Map.entry("hanh nhan", List.of("hạnh nhân")),
            Map.entry("oc cho", List.of("óc chó")),
            Map.entry("nuts", List.of("hạt điều", "hạnh nhân", "óc chó", "đậu phộng", "lạc"))
    );

    /**
     * @param name            tên món (hoặc tên thực phẩm)
     * @param ingredientNames tên nguyên liệu của món (rỗng nếu đang xét một thực phẩm đơn)
     * @param avoidKeywords   từ khóa từ NutritionSafetyResolver (đã chuẩn hóa không dấu)
     */
    public static boolean shouldAvoid(String name, Collection<String> ingredientNames, List<String> avoidKeywords) {
        if (avoidKeywords == null || avoidKeywords.isEmpty()) return false;
        StringBuilder sb = new StringBuilder(name == null ? "" : name);
        if (ingredientNames != null) {
            for (String ing : ingredientNames) {
                if (ing != null) sb.append(" | ").append(ing);
            }
        }
        String accented = Normalizer.normalize(sb.toString(), Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
        String plain = norm(sb.toString());

        for (String raw : avoidKeywords) {
            String kw = norm(raw);
            if (kw.isEmpty()) continue;
            boolean groupMatched = false;
            for (var group : GROUPS.entrySet()) {
                if (containsWord(kw, group.getKey())) {
                    groupMatched = true;
                    for (String food : group.getValue()) {
                        if (containsWord(accented, food)) return true;
                    }
                }
            }
            // Từ khóa không thuộc nhóm nào (vd món không thích "thit bo") → so khớp theo từ, không dấu.
            if (!groupMatched && containsWord(plain, kw)) return true;
        }
        return false;
    }

    /** lowercase + bỏ dấu + đ→d (NFD không tách 'đ'). */
    static String norm(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return n.toLowerCase(Locale.ROOT).replace('đ', 'd').trim();
    }

    /** needle xuất hiện như một cụm từ trọn vẹn (không dính chữ cái/số hai bên). */
    private static boolean containsWord(String haystack, String needle) {
        Pattern p = Pattern.compile("(?<![\\p{L}\\p{N}])" + Pattern.quote(needle) + "(?![\\p{L}\\p{N}])",
                Pattern.UNICODE_CHARACTER_CLASS);
        return p.matcher(haystack).find();
    }
}
