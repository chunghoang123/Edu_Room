package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Xác thực", description = "Đăng ký, đăng nhập, quên/đặt lại mật khẩu và quản lý token")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    public record RegisterRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email,
            @NotBlank(message = "Mật khẩu không được để trống") @Size(min = 6, max = 100) String password,
            @NotBlank(message = "Họ tên không được để trống") @Size(max = 100) String fullName,
            String role,
            @Size(max = 150) String organizationName,
            @Past(message = "Ngày sinh phải ở quá khứ") LocalDate dateOfBirth) {
    }

    public record UpdateMeRequest(
            @NotNull(message = "Thiếu ngày sinh") @Past(message = "Ngày sinh phải ở quá khứ") LocalDate dateOfBirth) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email,
            @NotBlank(message = "Mật khẩu không được để trống") String password) {
    }

    public record RefreshRequest(@NotBlank(message = "Refresh token không được để trống") String refreshToken) {
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Thiếu token đặt lại mật khẩu") String token,
            @NotBlank(message = "Mật khẩu mới không được để trống") @Size(min = 6, max = 100) String newPassword) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Thiếu mật khẩu hiện tại") String currentPassword,
            @NotBlank(message = "Mật khẩu mới không được để trống") @Size(min = 6, max = 100) String newPassword) {
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Đăng ký tài khoản học sinh hoặc giáo viên (giáo viên được tạo tổ chức cá nhân)")
    public AuthService.AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request.email(), request.password(), request.fullName(),
                request.role(), request.organizationName(), request.dateOfBirth());
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập (nhận JWT access token + refresh token)")
    public AuthService.AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request.email(), request.password());
    }

    @PostMapping("/refresh")
    @Operation(summary = "Cấp token mới từ refresh token (token cũ bị thu hồi)")
    public AuthService.AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Đăng xuất (thu hồi refresh token)")
    public void logout(@Valid @RequestBody RefreshRequest request) {
        authService.logout(request.refreshToken());
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Yêu cầu đặt lại mật khẩu qua email (dev trả token để thử nghiệm)")
    public AuthService.PasswordResetResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        return authService.requestPasswordReset(request.email());
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Đặt lại mật khẩu bằng token một lần")
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
    }

    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Đổi mật khẩu khi đang đăng nhập")
    public void changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(CurrentUser.requireId(), request.currentPassword(), request.newPassword());
    }

    @GetMapping("/me")
    @Operation(summary = "Thông tin người dùng hiện tại")
    public AuthService.UserDto me() {
        return authService.me(CurrentUser.requireId());
    }

    @PatchMapping("/me")
    @Operation(summary = "Tự bổ sung/cập nhật ngày sinh của chính mình")
    public AuthService.UserDto updateMe(@Valid @RequestBody UpdateMeRequest request) {
        return authService.updateMyDateOfBirth(CurrentUser.requireId(), request.dateOfBirth());
    }
}
