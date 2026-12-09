package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Xác thực", description = "Đăng ký, đăng nhập, làm mới và thu hồi token")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    public record RegisterRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email,
            @NotBlank(message = "Mật khẩu không được để trống") @Size(min = 6, max = 100) String password,
            @NotBlank(message = "Họ tên không được để trống") @Size(max = 100) String fullName) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email,
            @NotBlank(message = "Mật khẩu không được để trống") String password) {
    }

    public record RefreshRequest(@NotBlank(message = "Refresh token không được để trống") String refreshToken) {
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Đăng ký tài khoản học sinh mới")
    public AuthService.AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request.email(), request.password(), request.fullName());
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

    @GetMapping("/me")
    @Operation(summary = "Thông tin người dùng hiện tại")
    public AuthService.UserDto me() {
        return authService.me(CurrentUser.requireId());
    }
}
