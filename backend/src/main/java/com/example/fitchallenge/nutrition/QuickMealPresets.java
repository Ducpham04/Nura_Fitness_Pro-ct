package com.example.fitchallenge.nutrition;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * QA-20: danh sách món Việt / đồ uống thường gặp để ghi bữa nhanh khi không có AI.
 *
 * <p>Mọi con số là <b>ước tính của agent</b> cho một khẩu phần hàng quán/gia đình phổ biến,
 * <b>chưa đối chiếu</b> Bảng thành phần thực phẩm Việt Nam hay USDA → {@code verified = false}
 * và UI phải ghi "ước tính". Carb là carb hấp thu (không gồm chất xơ).
 * Mỗi món thoả 4·P + 4·C + 9·F ≈ kcal (lệch ≤ 10%, tiêu chuẩn F4) — có test kiểm.
 *
 * <p>Ngoại lệ tạm thời của F2/R2: số liệu tính theo 1 khẩu phần (kèm số gram), không theo 100 g và không
 * tính từ nguyên liệu. Sẽ thay bằng dữ liệu D01/D02.
 *
 * <p>Bảng thực phẩm {@code foods} hiện là dữ liệu tổng hợp (DATA-02/D01), nên không dùng để ghi bữa.
 * Khi D01/D02 có dữ liệu món Việt thật thì thay danh sách này bằng dữ liệu DB.
 */
public final class QuickMealPresets {

    public static final String DATA_SOURCE =
            "Ước tính của Viway theo khẩu phần phổ biến, chưa đối chiếu Bảng thành phần thực phẩm Việt Nam";

    /** Một món có sẵn: số liệu cho 1 khẩu phần ({@code portionLabel}, khoảng {@code portionGrams} g/ml). */
    public record Preset(String code, String name, String category, String portionLabel, int portionGrams,
                         double calories, double protein, double carbs, double fat) {

        public Map<String, Object> toMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", code);
            m.put("name", name);
            m.put("category", category);
            m.put("portionLabel", portionLabel);
            m.put("portionGrams", portionGrams);
            m.put("calories", calories);
            m.put("protein", protein);
            m.put("carbs", carbs);
            m.put("fat", fat);
            m.put("verified", false);
            m.put("dataSource", DATA_SOURCE);
            return m;
        }
    }

    // category: BREAKFAST_MAIN (món sáng/món nước), RICE (cơm/món mặn), SIDE (món ăn kèm), DRINK, SNACK
    private static final List<Preset> PRESETS = List.of(
            // Món nước, món sáng
            new Preset("pho_bo", "Phở bò", "BREAKFAST_MAIN", "1 tô vừa", 500, 480, 28, 60, 13),
            new Preset("bun_bo_hue", "Bún bò Huế", "BREAKFAST_MAIN", "1 tô vừa", 550, 530, 30, 62, 17),
            new Preset("hu_tieu", "Hủ tiếu Nam Vang", "BREAKFAST_MAIN", "1 tô vừa", 500, 450, 22, 60, 13),
            new Preset("bun_rieu", "Bún riêu cua", "BREAKFAST_MAIN", "1 tô vừa", 500, 450, 22, 58, 14),
            new Preset("mi_quang", "Mì Quảng", "BREAKFAST_MAIN", "1 tô vừa", 450, 520, 28, 62, 17),
            new Preset("bun_cha", "Bún chả", "BREAKFAST_MAIN", "1 suất", 450, 600, 28, 70, 22),
            new Preset("banh_mi_thit", "Bánh mì thịt", "BREAKFAST_MAIN", "1 ổ", 200, 450, 18, 55, 17),
            new Preset("banh_mi_op_la", "Bánh mì ốp la (2 trứng)", "BREAKFAST_MAIN", "1 phần", 200, 400, 19, 43, 16),
            new Preset("xoi_ga", "Xôi gà", "BREAKFAST_MAIN", "1 gói", 250, 500, 20, 75, 13),
            new Preset("banh_cuon", "Bánh cuốn", "BREAKFAST_MAIN", "1 đĩa", 300, 380, 14, 60, 9),
            new Preset("chao_ga", "Cháo gà", "BREAKFAST_MAIN", "1 tô", 400, 300, 18, 40, 7),
            new Preset("mi_goi_trung", "Mì gói + 1 trứng", "BREAKFAST_MAIN", "1 gói + 1 trứng", 125, 420, 13, 52, 18),
            new Preset("banh_bao", "Bánh bao nhân thịt", "BREAKFAST_MAIN", "1 cái", 150, 330, 12, 45, 11),
            // Cơm, món mặn
            new Preset("com_tam_suon", "Cơm tấm sườn", "RICE", "1 đĩa", 400, 650, 30, 80, 22),
            new Preset("com_ga_xoi_mo", "Cơm gà xối mỡ", "RICE", "1 đĩa", 400, 700, 32, 80, 27),
            new Preset("com_chien", "Cơm chiên dương châu", "RICE", "1 đĩa", 350, 600, 18, 80, 22),
            new Preset("com_trang", "Cơm trắng", "RICE", "1 chén (~150 g cơm chín)", 150, 195, 4, 43, 0.4),
            new Preset("uc_ga_ap_chao", "Ức gà áp chảo", "SIDE", "100 g chín", 100, 165, 31, 0, 3.6),
            new Preset("trung_luoc", "Trứng gà luộc", "SIDE", "1 quả", 50, 72, 6.3, 0.4, 4.8),
            new Preset("ca_kho", "Cá kho", "SIDE", "1 khúc", 100, 190, 20, 6, 10),
            new Preset("thit_kho_trung", "Thịt kho trứng", "SIDE", "2 miếng thịt + 1 trứng", 150, 380, 22, 6, 30),
            new Preset("dau_hu_sot_ca", "Đậu hũ sốt cà chua", "SIDE", "1 đĩa nhỏ", 150, 180, 12, 8, 11),
            new Preset("rau_muong_xao", "Rau muống xào tỏi", "SIDE", "1 đĩa", 150, 120, 4, 6, 9),
            new Preset("canh_chua", "Canh chua cá", "SIDE", "1 bát", 300, 150, 14, 10, 6),
            new Preset("goi_cuon", "Gỏi cuốn tôm thịt", "SIDE", "2 cuốn + nước chấm", 200, 220, 12, 32, 5),
            // Đồ uống
            new Preset("ca_phe_sua_da", "Cà phê sữa đá", "DRINK", "1 ly", 200, 130, 2.5, 22, 3.5),
            new Preset("ca_phe_den_da", "Cà phê đen đá có đường", "DRINK", "1 ly", 200, 45, 0.3, 10, 0),
            new Preset("tra_sua_tran_chau", "Trà sữa trân châu (100% đường)", "DRINK", "1 ly 500 ml", 500, 450, 4, 75, 15),
            new Preset("sua_tuoi_co_duong", "Sữa tươi có đường", "DRINK", "1 hộp 180 ml", 180, 135, 5.4, 18, 5.4),
            new Preset("nuoc_mia", "Nước mía", "DRINK", "1 ly 400 ml", 400, 180, 0.5, 45, 0),
            new Preset("sinh_to_bo", "Sinh tố bơ", "DRINK", "1 ly", 350, 330, 4, 40, 18),
            new Preset("whey_nuoc", "Whey protein pha nước", "DRINK", "1 muỗng (~30 g bột)", 30, 120, 24, 3, 1.5),
            // Ăn vặt, trái cây
            new Preset("chuoi", "Chuối", "SNACK", "1 quả vừa", 100, 89, 1.1, 21, 0.3),
            new Preset("sua_chua", "Sữa chua có đường", "SNACK", "1 hộp 100 g", 100, 100, 3.5, 15, 3)
    );

    private QuickMealPresets() {}

    public static List<Preset> all() {
        return PRESETS;
    }

    public static Optional<Preset> find(String code) {
        if (code == null) return Optional.empty();
        return PRESETS.stream().filter(p -> p.code().equals(code)).findFirst();
    }
}
