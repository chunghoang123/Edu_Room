package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.ClassSession;
import com.eduroom.backend.domain.Consent;
import com.eduroom.backend.domain.Organization;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.ClassSessionRepository;
import com.eduroom.backend.repository.ConsentRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Đồng thuận của người dùng (ví dụ cho phép ghi hình buổi học).
 * Mỗi cặp (người dùng, buổi học, mục đích) chỉ có một bản ghi: đồng ý lại sẽ cập nhật
 * bản ghi cũ, thu hồi sẽ đặt granted=false — nhờ đó điều kiện BR-10 được kiểm tra lại
 * ngay lập tức thay vì vẫn thấy bản ghi đồng ý trước đó.
 *
 * <p>Với trẻ em dưới 16 tuổi (hoặc học sinh chưa rõ ngày sinh), đồng thuận phải do
 * người giám hộ đưa ra kèm thông tin giám hộ, và trẻ từ đủ 7 đến dưới 16 cần tự
 * đồng thuận thêm (FR-ORG-10, Luật 91/2025 Điều 24). Org-ADMIN có thể ghi hộ cho
 * học sinh thuộc tổ chức của mình; phụ huynh tự xác nhận là lộ trình GĐ2.
 */
@Service
@Transactional
public class ConsentService {

    private final ConsentRepository consentRepository;
    private final ClassSessionRepository sessionRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final ClassService classService;
    private final AuditService auditService;
    private final OrganizationService organizationService;

    public ConsentService(ConsentRepository consentRepository,
                          ClassSessionRepository sessionRepository,
                          ClassEnrollmentRepository enrollmentRepository,
                          ClassService classService,
                          AuditService auditService,
                          OrganizationService organizationService) {
        this.consentRepository = consentRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classService = classService;
        this.auditService = auditService;
        this.organizationService = organizationService;
    }

    public record ConsentDto(Long id, Long userId, Long sessionId, String purpose,
                             boolean granted, String decidedAt,
                             Long organizationId, String status, String givenBy,
                             String guardianName, String guardianRelation, String guardianContact,
                             Long guardianUserId, boolean childAssent,
                             String evidenceFileKey, String policyVersion) {
    }

    public record CreateConsentCommand(Long sessionId, String purpose, Boolean granted,
                                       Long subjectUserId, String givenBy,
                                       String guardianName, String guardianRelation, String guardianContact,
                                       Long guardianUserId, Boolean childAssent,
                                       String evidenceFileKey, String policyVersion,
                                       Long organizationId) {
    }

    public ConsentDto create(AppUserPrincipal me, CreateConsentCommand command) {
        boolean onBehalf = command.subjectUserId() != null && command.subjectUserId() != me.userId();
        User subject = onBehalf
                ? classService.loadUser(command.subjectUserId())
                : classService.loadUser(me.userId());
        User caller = me.userId() == subject.getId() ? subject : classService.loadUser(me.userId());

        ClassSession session = null;
        if (command.sessionId() != null) {
            session = sessionRepository.findByIdAndDeletedAtIsNull(command.sessionId())
                    .orElseThrow(() -> ApiException.notFound("Buổi học", command.sessionId()));
            requireParticipant(session, subject.getId());
        }

        Organization organization = resolveOrganization(command, session, subject, onBehalf, me);

        if (onBehalf) {
            if (organization == null
                    || !organizationService.isTenantMember(organization.getId(), subject.getId())
                    || (!me.isAdmin() && !organizationService.isOrgAdmin(organization.getId(), me))) {
                throw ApiException.forbidden(
                        "Chỉ quản trị viên tổ chức của học sinh mới ghi hộ được đồng thuận");
            }
        }

        String purpose = isBlank(command.purpose())
                ? "RECORDING"
                : command.purpose().trim().toUpperCase(Locale.ROOT);
        if ("AI_SUMMARY".equals(purpose) && organization != null
                && Boolean.FALSE.equals(organization.isAllowAi())) {
            throw ApiException.badRequest("AI_DISABLED_BY_ORG",
                    "Tổ chức đã tắt tính năng AI, không thể ghi nhận đồng thuận AI");
        }

        User guardianUser = resolveGuardianUser(command.guardianUserId());
        boolean granted = command.granted() == null || command.granted();
        Consent.GivenBy givenBy = parseGivenBy(command.givenBy());
        if (granted) {
            validateGuardianConsent(subject, givenBy, command, guardianUser);
        }

        // Bản ghi toàn cục (session=null) được tách theo tổ chức: cùng học sinh thuộc nhiều tổ chức
        // có consent riêng ở từng tổ chức, ghi hộ/thu hồi ở tổ chức này không ghi đè tổ chức khác.
        Optional<Consent> existing;
        if (session != null) {
            existing = consentRepository.findFirstByUserIdAndSessionIdAndPurposeOrderByDecidedAtDesc(
                    subject.getId(), session.getId(), purpose);
        } else if (organization != null) {
            existing = consentRepository
                    .findFirstByUserIdAndOrganizationIdAndPurposeAndSessionIsNullOrderByDecidedAtDesc(
                            subject.getId(), organization.getId(), purpose);
        } else {
            existing = consentRepository
                    .findFirstByUserIdAndPurposeAndSessionIsNullAndOrganizationIsNullOrderByDecidedAtDesc(
                            subject.getId(), purpose);
        }
        Consent consent = existing.orElseGet(Consent::new);
        consent.setUser(subject);
        consent.setSession(session);
        consent.setPurpose(purpose);
        consent.setGranted(granted);
        consent.setStatus(granted ? Consent.ConsentStatus.VALID : Consent.ConsentStatus.WITHDRAWN);
        consent.setDecidedAt(LocalDateTime.now());
        consent.setOrganization(organization);
        consent.setGivenBy(givenBy);
        consent.setGuardianName(blankToNull(command.guardianName()));
        consent.setGuardianRelation(blankToNull(command.guardianRelation()));
        consent.setGuardianContact(blankToNull(command.guardianContact()));
        consent.setGuardianUser(guardianUser);
        consent.setChildAssent(Boolean.TRUE.equals(command.childAssent()));
        consent.setEvidenceFileKey(blankToNull(command.evidenceFileKey()));
        consent.setPolicyVersion(isBlank(command.policyVersion()) ? "1.0" : command.policyVersion().trim());
        consentRepository.save(consent);
        auditService.record(caller, organization == null ? null : organization.getId(), consent.isGranted() ? "CONSENT_GRANTED" : "CONSENT_REVOKED",
                "Consent", consent.getId(),
                purpose + (session == null ? "" : " (session " + session.getId() + ")")
                        + (onBehalf ? " (subject " + subject.getId() + " ghi hộ bởi " + caller.getId() + ")" : ""));
        return toDto(consent);
    }

    @Transactional(readOnly = true)
    public List<ConsentDto> mine(AppUserPrincipal me) {
        return consentRepository.findByUserIdOrderByCreatedAtDesc(me.userId()).stream()
                .map(this::toDto)
                .toList();
    }

    /** Danh sách consent thuộc một tổ chức cho trang quản trị tổ chức: chỉ global ADMIN hoặc org-ADMIN ACTIVE của tổ chức đó. */
    @Transactional(readOnly = true)
    public List<ConsentDto> listByOrganization(long orgId, AppUserPrincipal me) {
        if (!me.isAdmin() && !organizationService.isOrgAdmin(orgId, me)) {
            throw ApiException.forbidden("Chỉ quản trị viên tổ chức mới xem được danh sách đồng thuận của tổ chức");
        }
        return consentRepository.findByOrganizationIdOrderByDecidedAtDesc(orgId).stream()
                .limit(200)
                .map(this::toDto)
                .toList();
    }

    /**
     * Tổ chức của consent luôn suy từ máy chủ: tổ chức của lớp thuộc buổi học, hoặc tổ chức
     * ACTIVE đầu tiên của chủ thể. {@code organizationId} do client gửi không được tin tưởng:
     * nếu lệch tổ chức đã suy ra thì từ chối, để không thể giả mạo tổ chức của mình khi ghi hộ
     * hay qua cổng AI theo tổ chức của buổi học.
     */
    private Organization resolveOrganization(CreateConsentCommand command, ClassSession session, User subject,
                                             boolean onBehalf, AppUserPrincipal caller) {
        Organization derived = null;
        if (session != null && session.getSchoolClass().getOrganization() != null) {
            derived = session.getSchoolClass().getOrganization();
        } else {
            AppUserPrincipal subjectPrincipal = new AppUserPrincipal(subject.getId(), subject.getEmail(),
                    List.of(subject.getRole().name()));
            derived = organizationService.mine(subjectPrincipal).stream()
                    .findFirst()
                    .map(org -> organizationService.loadOrg(org.id()))
                    .orElse(null);
        }
        if (command.organizationId() != null) {
            if (derived != null && !derived.getId().equals(command.organizationId())) {
                // Ngoại lệ ghi hộ đa tổ chức chỉ áp dụng cho consent toàn cục (không gắn buổi học):
                // chấp nhận tổ chức client chọn nếu caller là org-ADMIN của tổ chức đó và chủ thể là
                // thành viên của tổ chức. Có session thì tổ chức của buổi học luôn thắng (chống giả mạo
                // cổng theo tổ chức của buổi, ví dụ allowAi), kể cả khi ghi hộ.
                if (onBehalf && session == null) {
                    Organization candidate = organizationService.loadOrg(command.organizationId());
                    if ((caller.isAdmin() || organizationService.isOrgAdmin(candidate.getId(), caller))
                            && organizationService.isTenantMember(candidate.getId(), subject.getId())) {
                        return candidate;
                    }
                }
                throw ApiException.badRequest("ORGANIZATION_MISMATCH",
                        "Tổ chức không khớp với tổ chức của buổi học/chủ thể");
            }
            if (derived == null) {
                Organization candidate = organizationService.loadOrg(command.organizationId());
                if (!organizationService.isTenantMember(candidate.getId(), subject.getId())) {
                    throw ApiException.forbidden("Chủ thể không thuộc tổ chức đã chỉ định");
                }
                return candidate;
            }
        }
        return derived;
    }

    private User resolveGuardianUser(Long guardianUserId) {
        if (guardianUserId == null) {
            return null;
        }
        try {
            return classService.loadUser(guardianUserId);
        } catch (ApiException e) {
            throw ApiException.badRequest("GUARDIAN_NOT_FOUND",
                    "Người giám hộ (guardianUserId=" + guardianUserId + ") không tồn tại");
        }
    }

    /**
     * Cổng pháp lý cho đồng thuận có hiệu lực: trẻ dưới 16 (hoặc STUDENT chưa rõ ngày sinh)
     * bắt buộc người giám hộ; trẻ 7–<16 bắt buộc thêm đồng thuận của chính trẻ.
     */
    private void validateGuardianConsent(User subject, Consent.GivenBy givenBy,
                                         CreateConsentCommand command, User guardianUser) {
        Integer age = subject.ageYearsAt(LocalDate.now());
        boolean needsGuardian = (age != null && age < 16)
                || (age == null && subject.getRole() == User.Role.STUDENT);
        if (!needsGuardian) {
            return;
        }
        boolean hasGuardianIdentity = guardianUser != null
                || (!isBlank(command.guardianName()) && !isBlank(command.guardianContact()));
        if (givenBy != Consent.GivenBy.GUARDIAN || !hasGuardianIdentity) {
            throw ApiException.badRequest("GUARDIAN_CONSENT_REQUIRED",
                    "Học sinh dưới 16 tuổi (hoặc chưa xác minh tuổi) cần đồng thuận của người giám hộ");
        }
        if (age != null && age >= 7 && age < 16 && !Boolean.TRUE.equals(command.childAssent())) {
            throw ApiException.badRequest("GUARDIAN_CONSENT_REQUIRED",
                    "Trẻ từ đủ 7 đến dưới 16 tuổi cần tự đồng thuận bên cạnh người giám hộ");
        }
    }

    private Consent.GivenBy parseGivenBy(String raw) {
        if (isBlank(raw)) {
            return Consent.GivenBy.SELF;
        }
        try {
            return Consent.GivenBy.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_GIVEN_BY",
                    "givenBy chỉ nhận SELF hoặc GUARDIAN");
        }
    }

    private void requireParticipant(ClassSession session, long userId) {
        if (session.getSchoolClass().getTeacher().getId() == userId) {
            return;
        }
        if (enrollmentRepository.existsBySchoolClassIdAndStudentId(
                session.getSchoolClass().getId(), userId)) {
            return;
        }
        if (classService.loadUser(userId).getRole() == User.Role.ADMIN) {
            return;
        }
        throw ApiException.forbidden("Bạn không tham gia buổi học này");
    }

    private ConsentDto toDto(Consent consent) {
        // Bản ghi cũ có thể thiếu status/givenBy: suy ra từ granted để không lộ null ra frontend.
        String status = consent.getStatus() != null
                ? consent.getStatus().name()
                : (consent.isGranted() ? Consent.ConsentStatus.VALID.name()
                        : Consent.ConsentStatus.WITHDRAWN.name());
        return new ConsentDto(
                consent.getId(),
                consent.getUser().getId(),
                consent.getSession() == null ? null : consent.getSession().getId(),
                consent.getPurpose(),
                consent.isGranted(),
                consent.getDecidedAt() == null ? null : consent.getDecidedAt().toString(),
                consent.getOrganization() == null ? null : consent.getOrganization().getId(),
                status,
                consent.getGivenBy() == null ? Consent.GivenBy.SELF.name() : consent.getGivenBy().name(),
                consent.getGuardianName(),
                consent.getGuardianRelation(),
                consent.getGuardianContact(),
                consent.getGuardianUser() == null ? null : consent.getGuardianUser().getId(),
                consent.isChildAssent(),
                consent.getEvidenceFileKey(),
                consent.getPolicyVersion());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }
}
