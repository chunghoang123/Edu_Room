package com.eduroom.backend.service;

import com.eduroom.backend.domain.AuditLog;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.AuditLogRepository;
import com.eduroom.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/** Ghi nhật ký kiểm toán cho các hành động quan trọng (hỗ trợ JSON diff old/new, IP và xuất CSV). */
@Service
@Transactional
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this(auditLogRepository, userRepository, new ObjectMapper());
    }

    @Autowired
    public AuditService(AuditLogRepository auditLogRepository,
                        UserRepository userRepository,
                        ObjectMapper objectMapper) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    public record AuditDto(
            Long id,
            String actorName,
            Long organizationId,
            String action,
            String entityType,
            Long entityId,
            String details,
            String oldValue,
            String newValue,
            String ipAddress,
            LocalDateTime createdAt
    ) {
    }

    public void log(User actor, String action, String entityType, Long entityId, String details) {
        record(actor, null, action, entityType, entityId, details, null, null, null);
    }

    public void logById(Long actorId, String action, String entityType, Long entityId, String details) {
        record(actorId, null, action, entityType, entityId, details, null, null, null);
    }

    /** Ghi nhật ký kèm tổ chức (tiện ích không có old/new value, IP tự suy từ request hiện tại). */
    public void record(User actor, Long organizationId, String action, String entityType, Long entityId, String details) {
        record(actor, organizationId, action, entityType, entityId, details, null, null);
    }

    public void record(Long actorId, Long organizationId, String action, String entityType, Long entityId, String details) {
        record(actorId, organizationId, action, entityType, entityId, details, null, null);
    }

    public void record(Long actorId, String action, String details) {
        record(actorId, null, action, null, null, details, null, null, null);
    }

    public void record(User actor, String action, String details) {
        record(actor, null, action, null, null, details, null, null, null);
    }

    public void record(Long actorId, String action, String entityType, Long entityId) {
        record(actorId, null, action, entityType, entityId, null, null, null, null);
    }

    public void record(User actor, String action, String entityType, Long entityId) {
        record(actor, null, action, entityType, entityId, null, null, null, null);
    }

    public void record(Long actorId, String action, String entityType, Long entityId, String details) {
        record(actorId, null, action, entityType, entityId, details, null, null, null);
    }

    public void record(User actor, String action, String entityType, Long entityId, String details) {
        record(actor, null, action, entityType, entityId, details, null, null, null);
    }

    public void record(Long actorId, Long organizationId, String action, String entityType,
                       Long entityId, String details, Object oldValue, Object newValue) {
        record(actorId, organizationId, action, entityType, entityId, details, oldValue, newValue, null);
    }

    public void record(Long actorId, Long organizationId, String action, String entityType,
                       Long entityId, String details, Object oldValue, Object newValue, String ipAddress) {
        User actor = actorId == null ? null : userRepository.findById(actorId).orElse(null);
        record(actor, organizationId, action, entityType, entityId, details, oldValue, newValue, ipAddress);
    }

    public void record(User actor, Long organizationId, String action, String entityType,
                       Long entityId, String details, Object oldValue, Object newValue) {
        record(actor, organizationId, action, entityType, entityId, details, oldValue, newValue, null);
    }

    public void record(User actor, Long organizationId, String action, String entityType,
                       Long entityId, String details, Object oldValue, Object newValue, String ipAddress) {
        String resolvedIp = (ipAddress != null && !ipAddress.isBlank())
                ? ipAddress.trim()
                : resolveCurrentRequestIp();
        AuditLog entry = new AuditLog(
                actor,
                organizationId,
                action,
                entityType,
                entityId,
                details,
                toJsonOrText(oldValue),
                toJsonOrText(newValue),
                resolvedIp
        );
        auditLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public Page<AuditDto> recent(int page, int size) {
        return recent(page, size, null);
    }

    @Transactional(readOnly = true)
    public Page<AuditDto> recent(int page, int size, Long organizationId) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize);
        Page<AuditLog> result = organizationId == null
                ? auditLogRepository.findAllByOrderByCreatedAtDesc(pageable)
                : auditLogRepository.findByOrganizationIdOrderByCreatedAtDesc(organizationId, pageable);
        return result.map(this::toDto);
    }

    @Transactional(readOnly = true)
    public List<AuditDto> recentList(int page, int size) {
        return recent(page, size, null).getContent();
    }

    @Transactional(readOnly = true)
    public List<AuditDto> recentList(int page, int size, Long organizationId) {
        return recent(page, size, organizationId).getContent();
    }

    /** Xuất tối đa 1000 dòng nhật ký kiểm toán mới nhất ra CSV có UTF-8 BOM cho Excel. */
    @Transactional(readOnly = true)
    public byte[] exportCsv(Long organizationId) {
        List<AuditLog> logs = organizationId == null
                ? auditLogRepository.findTop1000ByOrderByCreatedAtDesc()
                : auditLogRepository.findTop1000ByOrganizationIdOrderByCreatedAtDesc(organizationId);

        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF');
        sb.append("id,createdAt,organizationId,actorName,action,entityType,entityId,ipAddress,details,oldValue,newValue\r\n");
        for (AuditLog log : logs) {
            sb.append(csvCell(log.getId())).append(',')
                    .append(csvCell(log.getCreatedAt())).append(',')
                    .append(csvCell(log.getOrganizationId())).append(',')
                    .append(csvCell(log.getActor() == null ? null : log.getActor().getFullName())).append(',')
                    .append(csvCell(log.getAction())).append(',')
                    .append(csvCell(log.getEntityType())).append(',')
                    .append(csvCell(log.getEntityId())).append(',')
                    .append(csvCell(log.getIpAddress())).append(',')
                    .append(csvCell(log.getDetails())).append(',')
                    .append(csvCell(log.getOldValue())).append(',')
                    .append(csvCell(log.getNewValue())).append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private AuditDto toDto(AuditLog log) {
        return new AuditDto(
                log.getId(),
                log.getActor() == null ? null : log.getActor().getFullName(),
                log.getOrganizationId(),
                log.getAction(),
                log.getEntityType(),
                log.getEntityId(),
                log.getDetails(),
                log.getOldValue(),
                log.getNewValue(),
                log.getIpAddress(),
                log.getCreatedAt()
        );
    }

    private String toJsonOrText(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof String str) {
            return str;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JacksonException e) {
            return String.valueOf(value);
        }
    }

    private static String csvCell(Object raw) {
        if (raw == null) {
            return "";
        }
        String text = String.valueOf(raw);
        boolean needsQuotes = text.indexOf(',') >= 0
                || text.indexOf('"') >= 0
                || text.indexOf('\n') >= 0
                || text.indexOf('\r') >= 0;
        if (!needsQuotes) {
            return text;
        }
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }

    private static String resolveCurrentRequestIp() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes servletAttrs) {
            HttpServletRequest req = servletAttrs.getRequest();
            String xff = req.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                int comma = xff.indexOf(',');
                String first = (comma >= 0 ? xff.substring(0, comma) : xff).trim();
                if (!first.isEmpty()) {
                    return first;
                }
            }
            return req.getRemoteAddr();
        }
        return null;
    }
}
