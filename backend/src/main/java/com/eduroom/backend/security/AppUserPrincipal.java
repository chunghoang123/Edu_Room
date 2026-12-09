package com.eduroom.backend.security;

import java.util.List;

/** Danh tính người dùng đang đăng nhập, lấy từ JWT và đặt vào SecurityContext. */
public record AppUserPrincipal(long userId, String email, List<String> roles) {

    public boolean hasRole(String role) {
        return roles.contains(role);
    }

    public boolean isTeacherOrAdmin() {
        return hasRole("TEACHER") || hasRole("ADMIN") || hasRole("ASSISTANT");
    }

    public boolean isAdmin() {
        return hasRole("ADMIN");
    }
}
