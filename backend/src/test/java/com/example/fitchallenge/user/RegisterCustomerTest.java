package com.example.fitchallenge.user;

import com.example.fitchallenge.DTO.user.RegisterRequestCustomer;
import com.example.fitchallenge.Entity.Role;
import com.example.fitchallenge.Entity.User;
import com.example.fitchallenge.Security.JWT.JwtTokenProvider;
import com.example.fitchallenge.exception.DuplicateResourceException;
import com.example.fitchallenge.repository.RoleRepository;
import com.example.fitchallenge.repository.User.UserRepository;
import com.example.fitchallenge.service.impl.UserServiceImpl;
import jakarta.persistence.Column;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * QA-06: hai người trùng họ tên phải đăng ký được (username là tên hiển thị, không duy nhất),
 * và đăng ký trùng email (kể cả khi 2 request chạy song song) trả 409 thay vì 500.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RegisterCustomerTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock RoleRepository roleRepository;

    @InjectMocks UserServiceImpl userService;

    private final AtomicLong ids = new AtomicLong(1);

    @BeforeEach
    void setUp() {
        Role role = new Role();
        role.setRoleName("USER");
        when(roleRepository.findById(5L)).thenReturn(Optional.of(role));
        when(passwordEncoder.encode(anyString())).thenReturn("hashed");
        when(jwtTokenProvider.generateToken(anyString(), anyString())).thenReturn("token");
        when(jwtTokenProvider.generateRefreshToken(anyString())).thenReturn("refresh");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(ids.getAndIncrement());
            return u;
        });
    }

    private static RegisterRequestCustomer req(String email, String fullName) {
        RegisterRequestCustomer r = new RegisterRequestCustomer();
        r.setEmail(email);
        r.setPassword("matkhau123");
        r.setFullName(fullName);
        return r;
    }

    @Test
    void haiNguoiTrungHoTen_dangKyDuocCaHai() {
        when(userRepository.existsByEmail(anyString())).thenReturn(false);

        var a = userService.registerCustomer(req("an1@viway.test", "Nguyễn Văn An"));
        var b = userService.registerCustomer(req("an2@viway.test", "Nguyễn Văn An"));

        assertNotNull(a);
        assertNotNull(b);
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository, times(2)).save(saved.capture());
        List<User> users = saved.getAllValues();
        assertEquals("Nguyễn Văn An", users.get(0).getFullName());
        assertEquals("Nguyễn Văn An", users.get(1).getFullName());
        assertNotEquals(users.get(0).getEmail(), users.get(1).getEmail());
    }

    @Test
    void cotUsername_khongCoRangBuocDuyNhat() throws Exception {
        // ddl-auto=update ở local sẽ tạo lại UNIQUE nếu entity còn unique=true → giữ test này để chặn hồi quy.
        Column col = User.class.getDeclaredField("userName").getAnnotation(Column.class);
        assertFalse(col.unique(), "users.username là tên hiển thị, không được UNIQUE (QA-06)");
        Column email = User.class.getDeclaredField("email").getAnnotation(Column.class);
        assertTrue(email.unique(), "email vẫn là định danh duy nhất");
    }

    @Test
    void emailDaCo_tra409() {
        when(userRepository.existsByEmail("an@viway.test")).thenReturn(true);
        var ex = assertThrows(DuplicateResourceException.class,
                () -> userService.registerCustomer(req("An@Viway.test ", "An")));
        assertEquals("Email này đã được đăng ký!", ex.getMessage());
        verify(userRepository, never()).save(any());
    }

    @Test
    void haiRequestCungEmailChaySongSong_tra409KhongPhai500() {
        // Lần kiểm tra đầu chưa thấy email, nhưng DB chặn khi lưu vì request kia đã lưu trước.
        when(userRepository.existsByEmail("an@viway.test")).thenReturn(false, true);
        when(userRepository.save(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key (email)"));

        var ex = assertThrows(DuplicateResourceException.class,
                () -> userService.registerCustomer(req("an@viway.test", "An")));
        assertEquals("Email này đã được đăng ký!", ex.getMessage());
    }

    @Test
    void viPhamRangBuocKhac_giuNguyenDeHandlerTra409() {
        when(userRepository.existsByEmail(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key (referral_code)"));
        assertThrows(DataIntegrityViolationException.class,
                () -> userService.registerCustomer(req("c@viway.test", "C")));
    }

    @Test
    void loiLuuKhac_khongLoThongDiepNoiBo() {
        when(userRepository.existsByEmail(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class)))
                .thenThrow(new IllegalStateException("could not execute statement [SQL ...]"));

        var ex = assertThrows(RuntimeException.class,
                () -> userService.registerCustomer(req("b@viway.test", "B")));
        assertEquals("Không lưu được tài khoản, vui lòng thử lại.", ex.getMessage());
        assertFalse(ex.getMessage().contains("SQL"));
    }
}
