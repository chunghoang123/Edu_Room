package com.eduroom.backend.security;

import com.eduroom.backend.common.ApiException;
import org.springframework.security.core.context.SecurityContextHolder;

/** Tiện ích lấy người dùng đang đăng nhập từ SecurityContext. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static AppUserPrincipal require() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AppUserPrincipal principal)) {
            throw ApiException.unauthorized("UNAUTHORIZED", "Chưa đăng nhập");
        }
        return principal;
    }

    public static long requireId() {
        return require().userId();
    }
}
