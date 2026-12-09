package com.eduroom.backend.service;

import com.eduroom.backend.domain.ClassSession;
import com.eduroom.backend.domain.Consent;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.ClassSessionRepository;
import com.eduroom.backend.repository.ConsentRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import com.eduroom.backend.common.ApiException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Đồng thuận của người dùng (ví dụ cho phép ghi hình buổi học). */
@Service
@Transactional
public class ConsentService {

    private final ConsentRepository consentRepository;
    private final ClassSessionRepository sessionRepository;
    private final ClassService classService;

    public ConsentService(ConsentRepository consentRepository,
                          ClassSessionRepository sessionRepository,
                          ClassService classService) {
        this.consentRepository = consentRepository;
        this.sessionRepository = sessionRepository;
        this.classService = classService;
    }

    public record ConsentDto(Long id, Long userId, Long sessionId, String purpose,
                             boolean granted, String decidedAt) {
    }

    public record CreateConsentCommand(Long sessionId, String purpose, Boolean granted) {
    }

    public ConsentDto create(AppUserPrincipal me, CreateConsentCommand command) {
        User user = classService.loadUser(me.userId());
        ClassSession session = null;
        if (command.sessionId() != null) {
            session = sessionRepository.findByIdAndDeletedAtIsNull(command.sessionId())
                    .orElseThrow(() -> ApiException.notFound("Buổi học", command.sessionId()));
        }
        Consent consent = new Consent();
        consent.setUser(user);
        consent.setSession(session);
        consent.setPurpose(isBlank(command.purpose()) ? "RECORDING" : command.purpose().trim().toUpperCase(Locale.ROOT));
        consent.setGranted(command.granted() == null || command.granted());
        consent.setDecidedAt(LocalDateTime.now());
        consentRepository.save(consent);
        return toDto(consent);
    }

    @Transactional(readOnly = true)
    public List<ConsentDto> mine(AppUserPrincipal me) {
        return consentRepository.findByUserIdOrderByCreatedAtDesc(me.userId()).stream()
                .map(this::toDto)
                .toList();
    }

    private ConsentDto toDto(Consent consent) {
        return new ConsentDto(
                consent.getId(),
                consent.getUser().getId(),
                consent.getSession() == null ? null : consent.getSession().getId(),
                consent.getPurpose(),
                consent.isGranted(),
                consent.getDecidedAt() == null ? null : consent.getDecidedAt().toString());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
