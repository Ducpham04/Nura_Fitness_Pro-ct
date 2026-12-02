package com.example.fitchallenge.service;

import com.example.fitchallenge.Entity.AiPackage;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.exception.QuotaExceededException;
import com.example.fitchallenge.repository.User.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * DEC-03: gói miễn phí ghi dinh dưỡng 6 lần/ngày; lần thứ 7 bị chặn; sang ngày mới thì tính lại.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class LogLimitServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private LogLimitService service;

    private User user;

    @BeforeEach
    void setUp() {
        user = new User();
        user.setId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private static AiPackage pkg(int nutritionPerDay, int trainingPerDay) {
        AiPackage p = new AiPackage();
        p.setCode("FREE");
        p.setMaxNutritionLogPerDay(nutritionPerDay);
        p.setMaxTrainingLogPerDay(trainingPerDay);
        return p;
    }

    @Test
    void freePackageAllowsSixNutritionLogsThenBlocksSeventh() {
        user.setAiPackage(pkg(6, -1));
        for (int i = 0; i < 6; i++) {
            service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION);
        }
        assertEquals(6, user.getNutritionLogToday());
        QuotaExceededException ex = assertThrows(QuotaExceededException.class,
                () -> service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION));
        assertTrue(ex.getMessage().contains("6 lượt"), ex.getMessage());
        assertEquals(6, user.getNutritionLogToday(), "lần bị chặn không được cộng thêm");
    }

    @Test
    void userWithoutPackageFallsBackToFreeLimits() {
        user.setAiPackage(null);
        for (int i = 0; i < LogLimitService.DEFAULT_NUTRITION_LOG_PER_DAY; i++) {
            service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION);
        }
        assertEquals(6, LogLimitService.DEFAULT_NUTRITION_LOG_PER_DAY);
        assertThrows(QuotaExceededException.class,
                () -> service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION));

        // Giống gói FREE từ V17: ghi tập không giới hạn
        for (int i = 0; i < 20; i++) {
            service.ensureAndConsume(1L, LogLimitService.LogType.TRAINING);
        }
        assertEquals(20, user.getTrainingLogToday());
    }

    @Test
    void unlimitedPackageNeverBlocks() {
        user.setAiPackage(pkg(-1, -1));
        for (int i = 0; i < 50; i++) {
            service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION);
        }
        assertEquals(50, user.getNutritionLogToday());
    }

    @Test
    void counterResetsOnNewDay() {
        user.setAiPackage(pkg(6, -1));
        user.setNutritionLogToday(6);
        user.setLogResetDate(LocalDate.now().minusDays(1));
        assertDoesNotThrow(() -> service.ensureAndConsume(1L, LogLimitService.LogType.NUTRITION));
        assertEquals(1, user.getNutritionLogToday());
    }
}
