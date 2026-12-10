package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.Notification;
import com.eduroom.backend.domain.Organization;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.NotificationRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Thông báo trong ứng dụng (FR-ACA-11): tạo cho học sinh khi có sự kiện lớp bắt buộc
 * (tạo/hủy buổi học, tạo bài tập, công bố điểm). Người thao tác không tự nhận thông báo
 * của chính mình, và mỗi người chỉ đọc/đánh dấu được thông báo của mình.
 */
@Service
@Transactional
public class NotificationService {

    private static final int MAX_LIST_SIZE = 100;

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    public record NotificationDto(Long id, Long organizationId, String type, String title, String body,
                                  String entityType, Long entityId, String channel,
                                  boolean read, String createdAt) {
    }

    public Notification notify(User recipient, Organization organization, String type, String title,
                               String body, String entityType, Long entityId) {
        if (recipient == null) {
            return null;
        }
        Notification notification = new Notification();
        notification.setOrganization(organization);
        notification.setRecipient(recipient);
        notification.setType(type);
        notification.setTitle(title);
        notification.setBody(body);
        notification.setEntityType(entityType);
        notification.setEntityId(entityId);
        notification.setChannel("IN_APP");
        return notificationRepository.save(notification);
    }

    /** Gửi cho danh sách học sinh: khử trùng theo id và bỏ qua chính người thao tác. */
    public void notifyStudents(AppUserPrincipal actor, Organization organization, List<User> students,
                               String type, String title, String body, String entityType, Long entityId) {
        LinkedHashSet<Long> seen = new LinkedHashSet<>();
        for (User student : students) {
            if (student == null || student.getId() == actor.userId() || !seen.add(student.getId())) {
                continue;
            }
            notify(student, organization, type, title, body, entityType, entityId);
        }
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> mine(AppUserPrincipal me, boolean unreadOnly) {
        List<Notification> notifications = unreadOnly
                ? notificationRepository.findByRecipientIdAndReadAtIsNullAndDeletedAtIsNullOrderByCreatedAtDesc(me.userId())
                : notificationRepository.findByRecipientIdAndDeletedAtIsNullOrderByCreatedAtDesc(me.userId());
        return notifications.stream().limit(MAX_LIST_SIZE).map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(AppUserPrincipal me) {
        return notificationRepository.countByRecipientIdAndReadAtIsNullAndDeletedAtIsNull(me.userId());
    }

    public NotificationDto markRead(AppUserPrincipal me, long notificationId) {
        Notification notification = notificationRepository
                .findByIdAndRecipientIdAndDeletedAtIsNull(notificationId, me.userId())
                .orElseThrow(() -> ApiException.notFound("Thông báo", notificationId));
        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now());
            notificationRepository.save(notification);
        }
        return toDto(notification);
    }

    public long markAllRead(AppUserPrincipal me) {
        List<Notification> unread = notificationRepository
                .findByRecipientIdAndReadAtIsNullAndDeletedAtIsNull(me.userId());
        LocalDateTime now = LocalDateTime.now();
        unread.forEach(notification -> notification.setReadAt(now));
        notificationRepository.saveAll(unread);
        return unread.size();
    }

    private NotificationDto toDto(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getOrganization() == null ? null : notification.getOrganization().getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getBody(),
                notification.getEntityType(),
                notification.getEntityId(),
                notification.getChannel(),
                notification.getReadAt() != null,
                notification.getCreatedAt() == null ? null : notification.getCreatedAt().toString());
    }
}
