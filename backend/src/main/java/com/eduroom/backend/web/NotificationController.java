package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Thông báo", description = "Thông báo trong ứng dụng của người dùng hiện tại (FR-ACA-11)")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    public record UnreadCountDto(long count) {
    }

    @GetMapping
    @Operation(summary = "Danh sách thông báo của tôi (mới nhất trước)")
    public List<NotificationService.NotificationDto> mine(
            @RequestParam(name = "unreadOnly", required = false, defaultValue = "false") boolean unreadOnly) {
        return notificationService.mine(CurrentUser.require(), unreadOnly);
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Số thông báo chưa đọc của tôi")
    public UnreadCountDto unreadCount() {
        return new UnreadCountDto(notificationService.unreadCount(CurrentUser.require()));
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Đánh dấu một thông báo là đã đọc")
    public NotificationService.NotificationDto markRead(@PathVariable long id) {
        return notificationService.markRead(CurrentUser.require(), id);
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Đánh dấu tất cả thông báo là đã đọc; trả số thông báo vừa cập nhật")
    public long markAllRead() {
        return notificationService.markAllRead(CurrentUser.require());
    }
}
