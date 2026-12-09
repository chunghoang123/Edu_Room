package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.config.BackendProperties;
import com.eduroom.backend.domain.RefreshToken;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.RefreshTokenRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Xác thực: đăng ký (mặc định vai trò STUDENT để tránh leo quyền), đăng nhập,
 * cấp/cấp lại JWT kèm refresh token (xoay vòng mỗi lần dùng), đăng xuất.
 */
@Service
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BackendProperties properties;
    private final AuditService auditService;

    public AuthService(UserRepository userRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       BackendProperties properties,
                       AuditService auditService) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.properties = properties;
        this.auditService = auditService;
    }

    public record UserDto(Long id, String email, String fullName, String role) {
    }

    public record AuthResponse(String accessToken, String refreshToken, String tokenType, UserDto user) {
    }

    public AuthResponse register(String email, String rawPassword, String fullName) {
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("EMAIL_EXISTS", "Email đã được đăng ký");
        }
        User user = new User(normalizedEmail, passwordEncoder.encode(rawPassword), fullName.trim(), User.Role.STUDENT);
        userRepository.save(user);
        auditService.log(user, "REGISTER", "User", user.getId(), normalizedEmail);
        return tokensFor(user);
    }

    public AuthResponse login(String email, String rawPassword) {
        String normalizedEmail = email.trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .orElseThrow(() -> invalidCredentials());
        if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            throw invalidCredentials();
        }
        if (!user.isEnabled()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Tài khoản đã bị khóa");
        }
        auditService.log(user, "LOGIN", "User", user.getId(), normalizedEmail);
        return tokensFor(user);
    }

    public AuthResponse refresh(String rawRefreshToken) {
        RefreshToken stored = refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken))
                .orElseThrow(() -> invalidRefresh());
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw invalidRefresh();
        }
        User user = stored.getUser();
        if (!user.isEnabled() || user.isDeleted()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Tài khoản đã bị khóa");
        }
        // Xoay vòng: xóa refresh token cũ, cấp cặp token mới.
        refreshTokenRepository.delete(stored);
        return tokensFor(user);
    }

    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken))
                .ifPresent(refreshTokenRepository::delete);
    }

    @Transactional(readOnly = true)
    public UserDto me(long userId) {
        User user = userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.unauthorized("UNAUTHORIZED", "Người dùng không tồn tại"));
        return toDto(user);
    }

    public static UserDto toDto(User user) {
        return new UserDto(user.getId(), user.getEmail(), user.getFullName(), user.getRole().name());
    }

    private AuthResponse tokensFor(User user) {
        String accessToken = jwtService.generateAccessToken(
                user.getId(), user.getEmail(), List.of(user.getRole().name()));
        String rawRefresh = generateRefreshTokenRaw();
        LocalDateTime expiresAt = LocalDateTime.now().plusDays(properties.getJwt().getRefreshDays());
        refreshTokenRepository.save(new RefreshToken(user, sha256Hex(rawRefresh), expiresAt));
        return new AuthResponse(accessToken, rawRefresh, "Bearer", toDto(user));
    }

    private String generateRefreshTokenRaw() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Không băm được refresh token", e);
        }
    }

    private ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                "Email hoặc mật khẩu không đúng");
    }

    private ApiException invalidRefresh() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                "Refresh token không hợp lệ hoặc đã hết hạn");
    }
}
