package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.config.BackendProperties;
import com.eduroom.backend.domain.PasswordResetToken;
import com.eduroom.backend.domain.RefreshToken;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.PasswordResetTokenRepository;
import com.eduroom.backend.repository.RefreshTokenRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import com.eduroom.backend.security.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Xác thực: đăng ký, đăng nhập, cấp/cấp lại JWT kèm refresh token (xoay vòng mỗi lần dùng),
 * đăng xuất, đặt lại mật khẩu qua token gửi email (FR-ORG-01).
 */
@Service
@Transactional
public class AuthService {

    private static final int RESET_TOKEN_MINUTES = 30;

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BackendProperties properties;
    private final AuditService auditService;
    private final OrganizationService organizationService;
    private final Environment environment;

    public AuthService(UserRepository userRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordResetTokenRepository resetTokenRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       BackendProperties properties,
                       AuditService auditService,
                       OrganizationService organizationService,
                       Environment environment) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.properties = properties;
        this.auditService = auditService;
        this.organizationService = organizationService;
        this.environment = environment;
    }

    public record UserDto(Long id, String email, String fullName, String role, boolean enabled,
                          String dateOfBirth) {
    }

    public record AuthResponse(String accessToken, String refreshToken, String tokenType, UserDto user,
                               List<OrganizationService.OrgDto> organizations) {
    }

    public record PasswordResetResponse(String message, String resetToken, int expiresInMinutes) {
    }

    public AuthResponse register(String email, String rawPassword, String fullName,
                                 String accountRole, String organizationName, LocalDate dateOfBirth) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("EMAIL_EXISTS", "Email đã được đăng ký");
        }
        User.Role role = parseRegistrationRole(accountRole);
        // Học sinh tự đăng ký bắt buộc ngày sinh để xác định nhóm tuổi/đồng thuận giám hộ (FR-ORG-12).
        if (role == User.Role.STUDENT && dateOfBirth == null) {
            throw ApiException.badRequest("DATE_OF_BIRTH_REQUIRED",
                    "Học sinh cần khai báo ngày sinh để xác định nhóm tuổi");
        }
        User user = new User(normalizedEmail, passwordEncoder.encode(rawPassword), fullName.trim(), role);
        user.setDateOfBirth(dateOfBirth);
        userRepository.save(user);

        if (role == User.Role.TEACHER) {
            if (organizationName == null || organizationName.isBlank()) {
                organizationService.createPersonalOrganization(user);
            } else {
                organizationService.createForUser(user, organizationName.trim(),
                        com.eduroom.backend.domain.Organization.Type.SCHOOL);
            }
        }
        auditService.log(user, "REGISTER", "User", user.getId(), normalizedEmail);
        return tokensFor(user);
    }

    public AuthResponse login(String email, String rawPassword) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .orElseThrow(this::invalidCredentials);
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
                .orElseThrow(this::invalidRefresh);
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw invalidRefresh();
        }
        User user = stored.getUser();
        if (!user.isEnabled() || user.isDeleted()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Tài khoản đã bị khóa");
        }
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

    /**
     * Gửi yêu cầu đặt lại mật khẩu. Trong môi trường phát triển (chưa cấu hình SMTP)
     * token được trả về để demo; production chỉ gửi qua email và luôn trả thông báo chung.
     */
    public PasswordResetResponse requestPasswordReset(String email) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String genericMessage = "Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi.";
        var user = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (user.isEmpty()) {
            return new PasswordResetResponse(genericMessage, null, RESET_TOKEN_MINUTES);
        }
        User found = user.get();
        resetTokenRepository.deleteByUserIdAndUsedFalse(found.getId());
        String rawToken = generateOpaqueToken();
        resetTokenRepository.save(new PasswordResetToken(found, sha256Hex(rawToken),
                LocalDateTime.now().plusMinutes(RESET_TOKEN_MINUTES)));
        auditService.log(found, "PASSWORD_RESET_REQUESTED", "User", found.getId(), normalizedEmail);
        String exposedToken = environment.acceptsProfiles(Profiles.of("dev", "test")) ? rawToken : null;
        return new PasswordResetResponse(genericMessage, exposedToken, RESET_TOKEN_MINUTES);
    }

    public void resetPassword(String rawToken, String newPassword) {
        PasswordResetToken token = resetTokenRepository.findByTokenHash(sha256Hex(rawToken))
                .orElseThrow(() -> ApiException.badRequest("INVALID_RESET_TOKEN",
                        "Token đặt lại mật khẩu không hợp lệ"));
        if (token.isUsed() || token.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("RESET_TOKEN_EXPIRED",
                    "Token đặt lại mật khẩu đã hết hạn hoặc đã được sử dụng");
        }
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        token.setUsed(true);
        resetTokenRepository.save(token);
        refreshTokenRepository.deleteByUserId(user.getId());
        auditService.log(user, "PASSWORD_RESET", "User", user.getId(), user.getEmail());
    }

    public void changePassword(long userId, String oldPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Người dùng", userId));
        if (!passwordEncoder.matches(oldPassword, user.getPasswordHash())) {
            throw ApiException.badRequest("WRONG_PASSWORD", "Mật khẩu hiện tại không đúng");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        refreshTokenRepository.deleteByUserId(userId);
        auditService.log(user, "PASSWORD_CHANGED", "User", user.getId(), user.getEmail());
    }

    @Transactional(readOnly = true)
    public UserDto me(long userId) {
        User user = userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.unauthorized("UNAUTHORIZED", "Người dùng không tồn tại"));
        return toDto(user);
    }

    /**
     * Người dùng chỉ tự bổ sung ngày sinh khi chưa từng khai báo (ví dụ thành viên được mời).
     * Đã có ngày sinh thì không tự sửa được — tránh sửa tuổi để qua cổng đồng thuận giám hộ;
     * sai sót cần quản trị viên tổ chức xử lý.
     */
    public UserDto updateMyDateOfBirth(long userId, LocalDate dateOfBirth) {
        User user = userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.unauthorized("UNAUTHORIZED", "Người dùng không tồn tại"));
        if (user.getDateOfBirth() != null) {
            throw ApiException.badRequest("DATE_OF_BIRTH_ALREADY_SET",
                    "Ngày sinh đã được khai báo, không thể tự sửa. Hãy liên hệ quản trị viên tổ chức nếu khai sai.");
        }
        user.setDateOfBirth(dateOfBirth);
        userRepository.save(user);
        auditService.log(user, "DATE_OF_BIRTH_UPDATED", "User", user.getId(), String.valueOf(dateOfBirth));
        return toDto(user);
    }

    public static UserDto toDto(User user) {
        return new UserDto(user.getId(), user.getEmail(), user.getFullName(), user.getRole().name(),
                user.isEnabled(),
                user.getDateOfBirth() == null ? null : user.getDateOfBirth().toString());
    }

    private AuthResponse tokensFor(User user) {
        String accessToken = jwtService.generateAccessToken(
                user.getId(), user.getEmail(), List.of(user.getRole().name()));
        String rawRefresh = generateOpaqueToken();
        LocalDateTime expiresAt = LocalDateTime.now().plusDays(properties.getJwt().getRefreshDays());
        refreshTokenRepository.save(new RefreshToken(user, sha256Hex(rawRefresh), expiresAt));
        AppUserPrincipal principal = new AppUserPrincipal(user.getId(), user.getEmail(),
                List.of(user.getRole().name()));
        return new AuthResponse(accessToken, rawRefresh, "Bearer", toDto(user),
                organizationService.mine(principal));
    }

    private User.Role parseRegistrationRole(String rawRole) {
        if (rawRole == null || rawRole.isBlank()) {
            return User.Role.STUDENT;
        }
        String normalized = rawRole.trim().toUpperCase(Locale.ROOT);
        if ("TEACHER".equals(normalized)) {
            return User.Role.TEACHER;
        }
        if ("STUDENT".equals(normalized)) {
            return User.Role.STUDENT;
        }
        throw ApiException.badRequest("INVALID_ROLE",
                "Chỉ có thể đăng ký với vai trò TEACHER hoặc STUDENT");
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Không băm được token", e);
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
