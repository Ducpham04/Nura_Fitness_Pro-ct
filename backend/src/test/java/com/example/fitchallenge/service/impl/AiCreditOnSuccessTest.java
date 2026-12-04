package com.example.fitchallenge.service.impl;

import com.example.fitchallenge.Entity.DailyNutritionLog;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.config.NotificationResponse;
import com.example.fitchallenge.exception.QuotaExceededException;
import com.example.fitchallenge.repository.DailyNutritionLogRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.service.AiCreditCost;
import com.example.fitchallenge.service.AiUsageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * QA-08: gọi AI lỗi (mất kết nối, trả rỗng, success=false) thì KHÔNG trừ lượt;
 * chỉ trừ khi AI trả kết quả thành công. Hết lượt thì chặn trước khi gọi AI.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AiCreditOnSuccessTest {

    private static final long USER_ID = 7L;

    @Mock private AiUsageService aiUsageService;
    @Mock private RestTemplate restTemplate;
    @Mock private UserRepository userRepository;
    @Mock private DailyNutritionLogRepository dailyNutritionLogRepository;
    @Mock private com.example.fitchallenge.repository.UserBodyProfileRepository bodyProfileRepository;

    @InjectMocks private AIGatewayServiceImpl service;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "aiServiceUrl", "http://ai.test");
        User user = new User();
        user.setId(USER_ID);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(dailyNutritionLogRepository.save(any(DailyNutritionLog.class))).thenAnswer(inv -> {
            DailyNutritionLog row = inv.getArgument(0);
            row.setId(99L);
            return row;
        });
    }

    private void aiDown(String path) {
        when(restTemplate.postForEntity(eq("http://ai.test" + path), any(), eq(Map.class)))
                .thenThrow(new ResourceAccessException("I/O error on POST request: Connection refused"));
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private void aiReturns(String path, Map<String, Object> body) {
        when(restTemplate.postForEntity(eq("http://ai.test" + path), any(), eq(Map.class)))
                .thenReturn((ResponseEntity) ResponseEntity.ok(body));
    }

    private static Map<String, Object> req(Object... kv) {
        Map<String, Object> m = new HashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    // ── Tủ lạnh: gợi ý mua sắm ───────────────────────────────────────────────

    @Test
    void goiYMuaSamAiLoiKhongTruLuot() {
        aiDown("/suggest-shopping");
        NotificationResponse res = service.suggestShoppingList(req("inventory", "", "budget", 0), USER_ID);
        assertFalse(res.isSuccess());
        verify(aiUsageService).ensureQuota(USER_ID, AiCreditCost.CHAT);
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
        verify(aiUsageService, never()).ensureAndConsume(anyLong(), anyInt());
    }

    @Test
    void goiYMuaSamAiTraSuccessFalseKhongTruLuot() {
        aiReturns("/suggest-shopping", new HashMap<>(Map.of("success", false)));
        assertFalse(service.suggestShoppingList(req("inventory", "trứng"), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
    }

    @Test
    void goiYMuaSamThanhCongTruDungMotLuot() {
        aiReturns("/suggest-shopping", new HashMap<>(Map.of("success", true,
                "items", List.of(Map.of("name", "Rau cải", "reason", "Thêm chất xơ")))));
        assertTrue(service.suggestShoppingList(req("inventory", "trứng"), USER_ID).isSuccess());
        verify(aiUsageService, times(1)).consume(USER_ID, AiCreditCost.CHAT);
    }

    @Test
    void goiYMuaSamDanhSachRongKhongTruLuot() {
        // ai-service nuốt lỗi LLM và trả {success:true, items:[]}
        aiReturns("/suggest-shopping", new HashMap<>(Map.of("success", true, "items", List.of())));
        assertFalse(service.suggestShoppingList(req("inventory", "trứng"), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
    }

    @Test
    void hetLuotThiKhongGoiAi() {
        doThrow(new QuotaExceededException("Bạn đã hết lượt AI tháng này"))
                .when(aiUsageService).ensureQuota(USER_ID, AiCreditCost.CHAT);
        assertThrows(QuotaExceededException.class,
                () -> service.suggestShoppingList(req("inventory", "trứng"), USER_ID));
        verifyNoInteractions(restTemplate);
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
    }

    // ── Gợi ý món từ nguyên liệu ─────────────────────────────────────────────

    @Test
    void goiYMonAiLoiKhongTruLuotThanhCongTruMotLuot() {
        aiDown("/suggest-dishes");
        assertFalse(service.suggestDishesFromIngredients(req("ingredients", "mực"), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());

        reset(restTemplate);
        aiReturns("/suggest-dishes", new HashMap<>(Map.of("success", true, "dishes", List.of())));
        assertFalse(service.suggestDishesFromIngredients(req("ingredients", "mực"), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());

        reset(restTemplate);
        aiReturns("/suggest-dishes", new HashMap<>(Map.of("success", true,
                "dishes", List.of(Map.of("name", "Mực xào cần tây")))));
        assertTrue(service.suggestDishesFromIngredients(req("ingredients", "mực"), USER_ID).isSuccess());
        verify(aiUsageService, times(1)).consume(USER_ID, AiCreditCost.CHAT);
    }

    // ── Ghi bữa bằng chữ ─────────────────────────────────────────────────────

    @Test
    void ghiBuaBangChuAiLoiKhongTruLuotKhongLuuBua() {
        aiDown("/log-food-natural");
        NotificationResponse res = service.logFoodNatural(req("text", "1 bát phở bò"), USER_ID);
        assertFalse(res.isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
        verify(dailyNutritionLogRepository, never()).save(any());
    }

    @Test
    void ghiBuaBangChuThanhCongLuuBuaRoiTruMotLuot() {
        Map<String, Object> parsed = new HashMap<>();
        parsed.put("total", Map.of("calories", 450, "protein_g", 25, "carb_g", 55, "fat_g", 12));
        aiReturns("/log-food-natural", parsed);
        NotificationResponse res = service.logFoodNatural(req("text", "1 bát phở bò", "meal_time", "BREAKFAST"), USER_ID);
        assertTrue(res.isSuccess());
        verify(dailyNutritionLogRepository).save(any(DailyNutritionLog.class));
        verify(aiUsageService, times(1)).consume(USER_ID, AiCreditCost.CHAT);
    }

    @Test
    void ghiBuaBangChuAiKhongBocDuocMonKhongLuuKhongTru() {
        aiReturns("/log-food-natural", new HashMap<>(Map.of("meal_time", "BREAKFAST", "source_text", "abc")));
        assertFalse(service.logFoodNatural(req("text", "abc"), USER_ID).isSuccess());
        verify(dailyNutritionLogRepository, never()).save(any());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
    }

    @Test
    void ghiBuaBangChuLuuDbLoiKhongTruLuot() {
        aiReturns("/log-food-natural", new HashMap<>(Map.of("total", Map.of("calories", 450))));
        when(dailyNutritionLogRepository.save(any())).thenThrow(new RuntimeException("db down"));
        assertFalse(service.logFoodNatural(req("text", "phở"), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());
    }

    // ── AI Coach ─────────────────────────────────────────────────────────────

    @Test
    void chatAiLoiHoacSuccessFalseKhongTruLuot() {
        aiDown("/chat");
        assertFalse(service.chatWithCoach(req("message", "chào", "user_context", Map.of()), USER_ID).isSuccess());
        verify(restTemplate).postForEntity(eq("http://ai.test/chat"), any(), eq(Map.class));
        reset(restTemplate);
        aiReturns("/chat", new HashMap<>(Map.of("success", false)));
        assertFalse(service.chatWithCoach(req("message", "chào", "user_context", Map.of()), USER_ID).isSuccess());
        verify(restTemplate).postForEntity(eq("http://ai.test/chat"), any(), eq(Map.class));
        reset(restTemplate);
        // LLM lỗi: ai-service trả câu dự phòng kèm fallback=true
        aiReturns("/chat", new HashMap<>(Map.of("success", true, "response", "Xin lỗi…", "fallback", true)));
        assertFalse(service.chatWithCoach(req("message", "chào", "user_context", Map.of()), USER_ID).isSuccess());
        verify(aiUsageService, never()).consume(anyLong(), anyInt());

        reset(restTemplate);
        aiReturns("/chat", new HashMap<>(Map.of("success", true, "response", "Chào bạn", "fallback", false)));
        NotificationResponse ok = service.chatWithCoach(req("message", "chào", "user_context", Map.of()), USER_ID);
        assertTrue(ok.isSuccess(), ok.getMessage());
        verify(aiUsageService, times(1)).consume(USER_ID, AiCreditCost.CHAT);
    }

    // ── Kiểm tra tĩnh: không còn chỗ nào trừ lượt trước khi gọi AI ───────────

    @Test
    void khongConTruLuotTruocKhiGoiAi() throws IOException {
        for (String f : List.of(
                "src/main/java/com/example/fitchallenge/service/impl/AIGatewayServiceImpl.java",
                "src/main/java/com/example/fitchallenge/controller/FoodAnalysisController.java")) {
            String src = Files.readString(Paths.get(f), StandardCharsets.UTF_8);
            assertFalse(src.contains("aiUsageService.ensureAndConsume("),
                    f + ": dùng ensureQuota trước khi gọi AI và consume sau khi AI thành công (QA-08)");
        }
        String chat = Files.readString(Paths.get(
                "src/main/java/com/example/fitchallenge/service/impl/AIGatewayServiceImpl.java"), StandardCharsets.UTF_8);
        int i = chat.indexOf("public NotificationResponse chatWithCoach");
        String before = chat.substring(Math.max(0, i - 200), i);
        assertFalse(before.contains("readOnly = true"),
                "chatWithCoach không được readOnly, nếu không lệnh trừ lượt sau khi AI trả lời bị bỏ qua");
    }
}
