package com.example.fitchallenge.nutrition;

import com.example.fitchallenge.DTO.HealthProfileDTO.HealthProfileRequest;
import com.example.fitchallenge.DTO.UserBodyProfileDTO.UserBodyProfileRequest;
import com.example.fitchallenge.DTO.UserBodyProfileDTO.UserBodyProfileResponse;
import com.example.fitchallenge.Entity.HealthProfile;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.Entity.UserBodyProfile;
import com.example.fitchallenge.config.NotificationResponse;
import com.example.fitchallenge.repository.GoalRepository;
import com.example.fitchallenge.repository.HealthProfileRepository;
import com.example.fitchallenge.repository.TrainingPlanRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.repository.UserBodyProfileRepository;
import com.example.fitchallenge.service.impl.HealthProfileServiceImpl;
import com.example.fitchallenge.service.impl.UserBodyProfileServiceImpl;
import com.example.fitchallenge.utils.NutritionTargets;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * STD-01: H1 (đối tượng đặc biệt chỉ được tính giữ cân) và H3 (không nhận cân nặng
 * mục tiêu có BMI &lt; 18,5). Số kỳ vọng tính tay theo Mifflin-St Jeor.
 */
class MedicalCautionTest {

    private static UserBodyProfile profile(double kg, double cm, int age, String gender,
                                           String activity, String goal) {
        UserBodyProfile p = new UserBodyProfile();
        p.setWeight(BigDecimal.valueOf(kg));
        p.setHeight(BigDecimal.valueOf(cm));
        p.setAge(age);
        p.setGender(gender);
        p.setActivityLevel(activity);
        p.setGoal(goal);
        return p;
    }

    private static void assertKcal(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "kỳ vọng " + expected + " nhưng ra " + actual);
    }

    // ── H1: tính calo ─────────────────────────────────────────────────────

    @Test
    void duoi18TuoiChonGiamCan_chiTinhGiuCan() {
        // BMR = 600 + 1.000 − 80 − 161 = 1.359; × 1,55 = 2.106,45 → 2.106 (không −500)
        UserBodyProfile p = profile(60, 160, 16, "FEMALE", "moderate", "Weight Loss");
        assertTrue(NutritionTargets.needsMedicalCaution(p));
        assertKcal("2106", NutritionTargets.caloriesGoal(p));
        // Đạm theo mức giữ cân 1,6 g/kg, không phải 2,2 g/kg của giảm cân
        assertKcal("96", NutritionTargets.targets(p).protein());
    }

    @Test
    void du18Tuoi_khongBiCoiLaChuaThanhNien() {
        // BMR = 600 + 1.000 − 90 − 161 = 1.349; × 1,55 = 2.090,95; − 500 = 1.590,95 → 1.591
        UserBodyProfile p = profile(60, 160, 18, "FEMALE", "moderate", "Weight Loss");
        assertFalse(NutritionTargets.needsMedicalCaution(p));
        assertKcal("1591", NutritionTargets.caloriesGoal(p));
    }

    @Test
    void mangThaiHoacChoConBu_khongThamHut() {
        // BMR = 620 + 987,5 − 140 − 161 = 1.306,5; × 1,375 = 1.796,44 → 1.796
        UserBodyProfile p = profile(62, 158, 28, "FEMALE", "light", "Weight Loss");
        p.setPregnantOrBreastfeeding(true);
        assertKcal("1796", NutritionTargets.caloriesGoal(p));
    }

    @Test
    void benhManTinh_khongThamHutCungKhongDuCalo() {
        // BMR = 800 + 1.093,75 − 225 + 5 = 1.673,75; × 1,55 = 2.594,31 → 2.594
        UserBodyProfile tang = profile(80, 175, 45, "MALE", "moderate", "muscle_gain");
        tang.setChronicCondition(true);
        assertKcal("2594", NutritionTargets.caloriesGoal(tang));

        UserBodyProfile giam = profile(80, 175, 45, "MALE", "moderate", "weight_loss");
        giam.setChronicCondition(true);
        assertKcal("2594", NutritionTargets.caloriesGoal(giam));
    }

    @Test
    void nguoiLonKhongCoDauHieu_vanThamHut500() {
        UserBodyProfile p = profile(80, 175, 45, "MALE", "moderate", "weight_loss");
        assertFalse(NutritionTargets.needsMedicalCaution(p));
        assertKcal("2094", NutritionTargets.caloriesGoal(p)); // 2.594,31 − 500
    }

    // ── H3: cân nặng mục tiêu ─────────────────────────────────────────────

    @Test
    void canNangMucTieuToiThieu_theoBmi185() {
        // 18,5 × 1,70² = 53,465 → làm tròn lên 53,5 kg
        assertKcal("53.5", NutritionTargets.minGoalWeightKg(new BigDecimal("170")));
        assertTrue(NutritionTargets.isGoalWeightTooLow(new BigDecimal("53.4"), new BigDecimal("170")));
        assertFalse(NutritionTargets.isGoalWeightTooLow(new BigDecimal("53.5"), new BigDecimal("170")));
        assertFalse(NutritionTargets.isGoalWeightTooLow(new BigDecimal("40"), null));
    }

    private static User userWithBody(double heightCm) {
        User u = new User();
        u.setId(7L);
        UserBodyProfile body = profile(70, heightCm, 30, "MALE", "moderate", "weight_loss");
        body.setUser(u);
        u.setUserBodyProfiles(new java.util.ArrayList<>(List.of(body)));
        return u;
    }

    @Test
    void healthProfile_tuChoiMucTieuBmiDuoi185_vaKhongSuaHoSo() {
        HealthProfileRepository repo = mock(HealthProfileRepository.class);
        UserRepository users = mock(UserRepository.class);
        User u = userWithBody(170);
        HealthProfile existing = new HealthProfile();
        existing.setUser(u);
        existing.setWaistCm(new BigDecimal("80"));
        when(users.findById(7L)).thenReturn(Optional.of(u));
        when(repo.findByUser_Id(7L)).thenReturn(Optional.of(existing));

        HealthProfileServiceImpl svc = new HealthProfileServiceImpl(repo, users, mock(TrainingPlanRepository.class));
        HealthProfileRequest req = new HealthProfileRequest();
        req.setGoalWeightKg(new BigDecimal("50")); // BMI 17,3
        req.setWaistCm(new BigDecimal("75"));

        NotificationResponse res = svc.createOrUpdateHealthProfile(7L, req);
        assertFalse(res.isSuccess());
        assertTrue(res.getMessage().contains("53,5 kg"), res.getMessage());
        verify(repo, never()).save(any());
        // Bị từ chối thì không được sửa entity (tránh flush một nửa)
        assertEquals(0, new BigDecimal("80").compareTo(existing.getWaistCm()));
    }

    @Test
    void healthProfile_khongTinChieuCaoClientGui() {
        // Người cao 170 cm gửi heightCm=120 giả để mục tiêu 30 kg lọt kiểm tra → vẫn bị từ chối
        HealthProfileRepository repo = mock(HealthProfileRepository.class);
        UserRepository users = mock(UserRepository.class);
        User u = userWithBody(170);
        when(users.findById(7L)).thenReturn(Optional.of(u));
        when(repo.findByUser_Id(7L)).thenReturn(Optional.empty());
        HealthProfileServiceImpl svc = new HealthProfileServiceImpl(repo, users, mock(TrainingPlanRepository.class));
        HealthProfileRequest req = new HealthProfileRequest();
        req.setHeightCm(new BigDecimal("120"));
        req.setGoalWeightKg(new BigDecimal("30"));
        NotificationResponse res = svc.createOrUpdateHealthProfile(7L, req);
        assertFalse(res.isSuccess());
        verify(repo, never()).save(any());
    }

    @Test
    void healthProfile_chuaCoChieuCao_khongNhanMucTieu() {
        HealthProfileRepository repo = mock(HealthProfileRepository.class);
        UserRepository users = mock(UserRepository.class);
        User u = new User();
        u.setId(7L);
        when(users.findById(7L)).thenReturn(Optional.of(u));
        when(repo.findByUser_Id(7L)).thenReturn(Optional.empty());
        HealthProfileServiceImpl svc = new HealthProfileServiceImpl(repo, users, mock(TrainingPlanRepository.class));
        HealthProfileRequest req = new HealthProfileRequest();
        req.setGoalWeightKg(new BigDecimal("60"));
        NotificationResponse res = svc.createOrUpdateHealthProfile(7L, req);
        assertFalse(res.isSuccess());
        assertTrue(res.getMessage().contains("chiều cao"), res.getMessage());
    }

    @Test
    void coMangThaiKhongTinhKhiGioiTinhLaNam() {
        UserBodyProfile p = profile(70, 175, 30, "MALE", "moderate", "weight_loss");
        p.setPregnantOrBreastfeeding(true);
        assertFalse(NutritionTargets.needsMedicalCaution(p));
    }

    @Test
    void bodyProfile_doiSangNam_xoaCoMangThai() {
        UserBodyProfileRepository repo = mock(UserBodyProfileRepository.class);
        User u = new User();
        u.setId(7L);
        UserBodyProfile existing = profile(60, 160, 30, "FEMALE", "light", "Weight Loss");
        existing.setUser(u);
        existing.setPregnantOrBreastfeeding(true);
        when(repo.findByUser_Id(7L)).thenReturn(Optional.of(existing));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        UserBodyProfileRequest req = new UserBodyProfileRequest();
        req.setGender("MALE");
        NotificationResponse res = bodyService(repo, u).createOrUpdateBodyProfile(7L, req);
        assertTrue(res.isSuccess(), res.getMessage());
        assertFalse(existing.getPregnantOrBreastfeeding());
    }

    @Test
    void healthProfile_nhanMucTieuHopLe() {
        HealthProfileRepository repo = mock(HealthProfileRepository.class);
        UserRepository users = mock(UserRepository.class);
        User u = userWithBody(170);
        when(users.findById(7L)).thenReturn(Optional.of(u));
        when(repo.findByUser_Id(7L)).thenReturn(Optional.empty());
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        HealthProfileServiceImpl svc = new HealthProfileServiceImpl(repo, users, mock(TrainingPlanRepository.class));
        HealthProfileRequest req = new HealthProfileRequest();
        req.setGoalWeightKg(new BigDecimal("60"));

        NotificationResponse res = svc.createOrUpdateHealthProfile(7L, req);
        assertTrue(res.isSuccess(), res.getMessage());
        verify(repo).save(any());
    }

    // ── Lưu hồ sơ cơ thể ──────────────────────────────────────────────────

    private UserBodyProfileServiceImpl bodyService(UserBodyProfileRepository repo, User u) {
        UserRepository users = mock(UserRepository.class);
        when(users.findById(7L)).thenReturn(Optional.of(u));
        GoalRepository goals = mock(GoalRepository.class);
        when(goals.findAll()).thenReturn(List.of());
        return new UserBodyProfileServiceImpl(repo, users, goals, mock(HealthProfileRepository.class));
    }

    @Test
    void bodyProfile_luuCoTuKhai_vaTraVeMedicalCaution() {
        UserBodyProfileRepository repo = mock(UserBodyProfileRepository.class);
        User u = new User();
        u.setId(7L);
        when(repo.findByUser_Id(7L)).thenReturn(Optional.empty());
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserBodyProfileRequest req = new UserBodyProfileRequest();
        req.setHeight(160.0); req.setWeight(62.0); req.setAge(30); req.setGender("FEMALE");
        req.setGoal("Weight Loss"); req.setActivityLevel("light");
        req.setPregnantOrBreastfeeding(true); req.setChronicCondition(false);

        NotificationResponse res = bodyService(repo, u).createOrUpdateBodyProfile(7L, req);
        assertTrue(res.isSuccess(), res.getMessage());
        UserBodyProfileResponse body = (UserBodyProfileResponse) res.getData();
        assertTrue(body.getPregnantOrBreastfeeding());
        assertFalse(body.getChronicCondition());
        assertTrue(body.getMedicalCaution());
    }

    @Test
    void bodyProfile_tuoiNgoaiKhoang_khongLuu() {
        UserBodyProfileRepository repo = mock(UserBodyProfileRepository.class);
        User u = new User();
        u.setId(7L);
        for (int age : new int[]{9, 101}) {
            UserBodyProfileRequest req = new UserBodyProfileRequest();
            req.setAge(age);
            NotificationResponse res = bodyService(repo, u).createOrUpdateBodyProfile(7L, req);
            assertFalse(res.isSuccess());
            assertTrue(res.getMessage().contains("10–100"), res.getMessage());
        }
        verify(repo, never()).save(any());
        verify(repo, never()).findByUser_Id(any());
    }

    @Test
    void bodyProfile_tuoi85_luuDuoc() {
        UserBodyProfileRepository repo = mock(UserBodyProfileRepository.class);
        User u = new User();
        u.setId(7L);
        when(repo.findByUser_Id(7L)).thenReturn(Optional.empty());
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        UserBodyProfileRequest req = new UserBodyProfileRequest();
        req.setAge(85);
        NotificationResponse res = bodyService(repo, u).createOrUpdateBodyProfile(7L, req);
        assertTrue(res.isSuccess(), res.getMessage());
    }
}
