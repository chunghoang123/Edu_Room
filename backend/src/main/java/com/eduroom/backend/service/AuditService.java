package com.eduroom.backend.service;

import com.eduroom.backend.domain.AuditLog;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.AuditLogRepository;
import com.eduroom.backend.repository.UserRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Ghi nhật ký kiểm toán cho các hành động quan trọng (đăng nhập, tạo lớp, chấm bài...). */
@Service
@Transactional
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    public record AuditDto(Long id, String actorName, String action, String entityType,
                           Long entityId, String details, LocalDateTime createdAt) {
    }

    public void log(User actor, String action, String entityType, Long entityId, String details) {
        auditLogRepository.save(new AuditLog(actor, action, entityType, entityId, details));
    }

    public void logById(Long actorId, String action, String entityType, Long entityId, String details) {
        User actor = actorId == null ? null
                : userRepository.findById(actorId).orElse(null);
        log(actor, action, entityType, entityId, details);
    }

    @Transactional(readOnly = true)
    public Page<AuditDto> recent(int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<AuditLog> result = auditLogRepository.findAllByOrderByCreatedAtDesc(
                PageRequest.of(Math.max(page, 0), safeSize));
        return result.map(log -> new AuditDto(
                log.getId(),
                log.getActor() == null ? null : log.getActor().getFullName(),
                log.getAction(),
                log.getEntityType(),
                log.getEntityId(),
                log.getDetails(),
                log.getCreatedAt()));
    }

    @Transactional(readOnly = true)
    public List<AuditDto> recentList(int page, int size) {
        return recent(page, size).getContent();
    }
}
