# Dữ liệu món ăn — Gap & Prompt tạo bằng AI

> Đối chiếu trực tiếp schema + backup prod. Trả lời câu hỏi: còn thiếu ảnh / công thức / khối lượng không.

## 1. Đang thiếu gì (3 loại)

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| **Ảnh nguyên liệu** (`foods`) | ❌ Thiếu **71/71** (0 ảnh) | Cột `foods.image_url` trống hoàn toàn |
| **Ảnh món** (`dishes`) | ⚠️ 23/23 có nhưng **hotlink rác** | tgdd/tiki/sohacdn/ytimg... → dễ vỡ + bản quyền |
| **Công thức nấu** (recipe) | ❌ **KHÔNG có field** | `dishes` không có cột recipe/instructions → cần thêm cột mới |
| **Khối lượng nguyên liệu** | ❌ Không có trong catalog | `dish_ingredients` cố ý KHÔNG lưu gram; chỉ `is_core_ingredient` |
| **Khẩu phần/calo mỗi món** | ❌ Không cố định | Chỉ tính khi AI sinh plan (`PersonalizedMealItem.quantity_grams`) |

**Kết luận:** muốn hiển thị *công thức* + *khối lượng chuẩn cho mỗi món*, phải **thêm cột** (vd `dishes.recipe_steps TEXT`, `dishes.serving_weight_g`, và cột gram cho `dish_ingredients`) rồi đổ dữ liệu. foods đã có sẵn dinh dưỡng/100g nên tính được, chỉ thiếu ảnh.

## 2. Danh sách cần làm

### 23 MÓN (dishes)
1. Cơm trắng
2. Bông cải xanh hấp
3. Cháo yến mạch trứng
4. Nấm hương xào cải
5. Salad dưa leo cà chua
6. Canh bí đỏ tôm
7. Canh cải nấm
8. Heo nạc áp chảo
9. Cá thu sốt cà chua
10. Cơm yến mạch
11. Ức gà áp chảo
12. Cá hồi áp chảo
13. Bò xào cà chua
14. Tôm hấp rau củ
15. Canh bông cải cà rốt
16. Rau củ luộc
17. Đậu phụ sốt cà chua
18. Phở gà tinh gọn
19. Bún tôm rau cải
20. Cháo đậu xanh trứng
21. Khoai lang luộc
22. Bún gạo xào
23. Bí đỏ hấp

### 71 NGUYÊN LIỆU (foods)
Chuối; Táo; Gạo tẻ; Thịt gà; Cá hồi; Trứng gà; Bông cải xanh; Cà rốt; Yến mạch; Sữa tươi; Đậu phụ; Thịt bò; Tôm; Cà chua; Nấm hương; Dầu olive; Bơ; Rau cải ngọt; Đậu xanh; Bí đỏ; Khoai lang; Thịt heo nạc; Hạt điều; Cá thu; Phở tươi; Dưa leo; Bún gạo; Gạo lứt; Cơm trắng chín; Ức gà chín; Đùi gà bỏ da; Cá ngừ; Cá basa; Lòng trắng trứng; Bông cải trắng; Cải bó xôi; Rau muống; Cải thìa; Khoai tây; Ngô ngọt; Cam; Ổi; Thanh long; Dâu tây; Bánh mì nguyên cám; Mì soba; Quinoa chín; Sữa chua không đường; Sữa Hy Lạp không đường; Phô mai tươi cottage; Đậu đen chín; Đậu đỏ chín; Đậu nành chín; Tempeh; Bò nạc thăn; Thịt heo thăn; Mực; Ngao; Nấm đùi gà; Ớt chuông; Hành tây; Rong biển; Hạnh nhân; Hạt óc chó; Hạt chia; Hạt lanh; Đậu phộng; Dầu đậu nành; Ức vịt bỏ da; Gan gà; Sữa đậu nành không đường

---

## 3. PROMPT A — Tạo ẢNH (dán vào AI tạo ảnh: Midjourney / DALL·E / Ideogram...)

> Thay `[TÊN MÓN]` bằng từng tên ở trên. Giữ nguyên phần style để **mọi ảnh đồng bộ**.

```
Professional food photography of "[TÊN MÓN]", authentic Vietnamese home-style dish,
single serving plated in one white ceramic bowl or plate, top-down 45-degree angle,
soft natural daylight, clean neutral light-gray background, fresh and appetizing,
realistic, high detail, no text, no watermark, no hands, no logo, square 1:1 composition.
```

- Nguyên liệu đơn (Chuối, Gạo tẻ, Thịt gà...) đổi câu đầu thành:
  `Clean studio product photo of raw ingredient "[TÊN]", single item on neutral light-gray background, top-down, soft light, realistic, no text, no watermark, 1:1.`
- Xuất ~512×512, đặt tên file theo slug, push lên repo `truanayangi` → dùng URL jsDelivr như bài tập.

---

## 4. PROMPT B — Tạo CÔNG THỨC + KHỐI LƯỢNG (dán vào ChatGPT/Claude, xuất JSON để import)

> Chạy từng món (hoặc dán cả danh sách). Output JSON khớp để sinh migration.

```
Bạn là chuyên gia dinh dưỡng + đầu bếp Việt. Với món ăn tên "[TÊN MÓN]", hãy trả về JSON THUẦN (không giải thích):
{
  "dish_name": "[TÊN MÓN]",
  "serving_weight_g": <tổng khối lượng 1 khẩu phần, số nguyên>,
  "calories": <kcal/khẩu phần>,
  "protein_g": <số>, "carbs_g": <số>, "fat_g": <số>,
  "ingredients": [ {"name":"<nguyên liệu>", "grams":<gram cho 1 khẩu phần>} ],
  "recipe_steps": ["Bước 1 ...", "Bước 2 ...", "Bước 3 ..."]
}
Yêu cầu: khẩu phần 1 người ăn thực tế kiểu Việt; tổng grams của ingredients ≈ serving_weight_g;
macro hợp lý với nguyên liệu; recipe_steps tiếng Việt, 3–6 bước ngắn gọn, có nhiệt độ/thời gian nếu cần.
Chỉ trả JSON.
```

**Cách dùng output:** gom JSON các món → tôi (Claude Code) sinh migration `V2x__seed_dish_recipe.sql` để đổ `serving_weight_g`, `recipe_steps`, và gram từng nguyên liệu vào DB (sau khi thêm cột tương ứng).
