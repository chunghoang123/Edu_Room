package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.Course;
import com.eduroom.backend.domain.OrgMember;
import com.eduroom.backend.domain.Organization;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.CourseRepository;
import com.eduroom.backend.repository.OrgMemberRepository;
import com.eduroom.backend.repository.OrganizationRepository;
import com.eduroom.backend.repository.SchoolClassRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tổ chức, thành viên và khóa học.
 * Đây là nền tảng của RBAC theo tenant: vai trò được kiểm tra theo từng tổ chức
 * (FR-ORG-03/04/06, BR-09) thay vì chỉ dựa vào vai trò toàn cục của tài khoản.
 */
@Service
@Transactional
public class OrganizationService {

    private static final String TEMP_PASSWORD_CHARS =
            "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#";

    private final OrganizationRepository organizationRepository;
    private final OrgMemberRepository memberRepository;
    private final CourseRepository courseRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public OrganizationService(OrganizationRepository organizationRepository,
                               OrgMemberRepository memberRepository,
                               CourseRepository courseRepository,
                               SchoolClassRepository classRepository,
                               UserRepository userRepository,
                               PasswordEncoder passwordEncoder,
                               AuditService auditService) {
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.courseRepository = courseRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public record OrgDto(Long id, String name, String slug, String type, String description,
                         long memberCount, long classCount, String myRole, boolean enabled,
                         String timezone, boolean allowRecording, boolean allowAi,
                         int recordingRetentionDays, String myStatus) {
    }

    public record MemberDto(Long userId, String email, String fullName, String role, String status,
                            String joinedAt, boolean accountEnabled) {
    }

    public record MemberCreatedDto(MemberDto member, String temporaryPassword) {
    }

    public record CourseDto(Long id, Long organizationId, String name, String subject, String grade,
                            String description, String status, long classCount) {
    }

    public record CreateOrgCommand(String name, String type, String description) {
    }

    public record UpdateOrgSettingsCommand(String timezone, Boolean allowRecording, Boolean allowAi,
                                           Integer recordingRetentionDays) {
    }

    public record AddMemberCommand(String email, String fullName, String role) {
    }

    public record CreateCourseCommand(String name, String subject, String grade, String description) {
    }

    public record UpdateCourseCommand(String name, String subject, String grade, String description,
                                      String status) {
    }

    public OrgDto create(AppUserPrincipal me, CreateOrgCommand command) {
        User creator = loadUser(me.userId());
        Organization organization = new Organization();
        organization.setName(command.name().trim());
        organization.setSlug(uniqueSlug(command.name()));
        organization.setType(parseOrgType(command.type()));
        organization.setDescription(command.description());
        organizationRepository.save(organization);

        memberRepository.save(new OrgMember(organization, creator, OrgMember.Role.ADMIN, OrgMember.Status.ACTIVE));
        auditService.record(creator, organization.getId(), "ORG_CREATED", "Organization", organization.getId(), organization.getName());
        return toDto(organization, me);
    }

    /** Tạo không gian riêng cho giáo viên ngay khi đăng ký (FR-ORG-02). */
    public Organization createPersonalOrganization(User user) {
        return createForUser(user, "Không gian của " + user.getFullName(),
                Organization.Type.INDEPENDENT_TEACHER);
    }

    /** Tạo tổ chức và gán người dùng làm quản trị viên (dùng khi đăng ký hoặc tạo mới). */
    public Organization createForUser(User user, String name, Organization.Type type) {
        Organization organization = new Organization();
        organization.setName(name.trim());
        organization.setSlug(uniqueSlug(name + "-" + user.getId()));
        organization.setType(type);
        organization.setDescription("Tổ chức được tạo bởi " + user.getFullName() + ".");
        organizationRepository.save(organization);
        memberRepository.save(new OrgMember(organization, user, OrgMember.Role.ADMIN, OrgMember.Status.ACTIVE));
        auditService.record(user, organization.getId(), "ORG_CREATED", "Organization", organization.getId(), organization.getName());
        return organization;
    }

    /** Cập nhật cài đặt vận hành của tổ chức (FR-ORG-11): chỉ org-ADMIN; trường null nghĩa là giữ nguyên. */
    public OrgDto updateSettings(long orgId, AppUserPrincipal me, UpdateOrgSettingsCommand command) {
        Organization organization = loadOrg(orgId);
        requireOrgAdmin(organization, me);
        if (command.timezone() != null && !command.timezone().isBlank()) {
            try {
                ZoneId.of(command.timezone().trim());
            } catch (java.time.DateTimeException e) {
                throw ApiException.badRequest("INVALID_TIMEZONE",
                        "Múi giờ không hợp lệ: " + command.timezone());
            }
            organization.setTimezone(command.timezone().trim());
        }
        if (command.allowRecording() != null) {
            organization.setAllowRecording(command.allowRecording());
        }
        if (command.allowAi() != null) {
            organization.setAllowAi(command.allowAi());
        }
        if (command.recordingRetentionDays() != null) {
            int retention = command.recordingRetentionDays();
            if (retention < 1 || retention > 3650) {
                throw ApiException.badRequest("INVALID_RETENTION_DAYS",
                        "Thời hạn lưu ghi hình phải từ 1 đến 3650 ngày");
            }
            organization.setRecordingRetentionDays(retention);
        }
        organizationRepository.save(organization);
        auditService.record(me.userId(), organization.getId(), "ORG_SETTINGS_UPDATED", "Organization", organization.getId(),
                "timezone=" + organization.getTimezone()
                        + ", allowRecording=" + organization.isAllowRecording()
                        + ", allowAi=" + organization.isAllowAi()
                        + ", recordingRetentionDays=" + organization.getRecordingRetentionDays());
        return toDto(organization, me);
    }

    @Transactional(readOnly = true)
    public List<OrgDto> mine(AppUserPrincipal me) {
        return memberRepository.findByUserIdAndDeletedAtIsNullOrderByIdAsc(me.userId()).stream()
                .filter(member -> member.getStatus() != OrgMember.Status.DISABLED)
                .map(member -> toDto(member.getOrganization(), me))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrgDto get(long orgId, AppUserPrincipal me) {
        Organization organization = loadOrg(orgId);
        requireMember(organization, me);
        return toDto(organization, me);
    }

    @Transactional(readOnly = true)
    public List<MemberDto> members(long orgId, AppUserPrincipal me) {
        Organization organization = loadOrg(orgId);
        requireOrgStaff(organization, me);
        return memberRepository.findByOrganizationIdAndDeletedAtIsNullOrderByIdAsc(orgId).stream()
                .map(this::toMemberDto)
                .toList();
    }

    public MemberCreatedDto addMember(long orgId, AppUserPrincipal me, AddMemberCommand command) {
        Organization organization = loadOrg(orgId);
        requireOrgAdmin(organization, me);
        OrgMember.Role role = parseMemberRole(command.role());
        String email = command.email().trim().toLowerCase(Locale.ROOT);

        Optional<User> existing = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email);
        String temporaryPassword = null;
        User user;
        if (existing.isPresent()) {
            user = existing.get();
        } else {
            if (command.fullName() == null || command.fullName().isBlank()) {
                throw ApiException.badRequest("FULL_NAME_REQUIRED", "Cần họ tên khi mời người dùng mới");
            }
            temporaryPassword = generateTemporaryPassword();
            user = new User(email, passwordEncoder.encode(temporaryPassword),
                    command.fullName().trim(), toGlobalRole(role, me));
            userRepository.save(user);
        }

        OrgMember member = memberRepository
                .findByOrganizationIdAndUserIdAndDeletedAtIsNull(orgId, user.getId())
                .orElseGet(() -> new OrgMember(organization, user, role, OrgMember.Status.INVITED));
        if (member.getId() != null && member.getStatus() == OrgMember.Status.DISABLED) {
            throw ApiException.conflict("MEMBER_DISABLED", "Thành viên đã bị vô hiệu hóa trong tổ chức này");
        }
        OrgMember.Role previousRole = member.getRole();
        member.setRole(role);
        if (member.getStatus() != OrgMember.Status.ACTIVE) {
            member.setStatus(OrgMember.Status.INVITED);
        }
        if (previousRole == OrgMember.Role.ADMIN && role != OrgMember.Role.ADMIN) {
            // Không được tự hạ vai trò quản trị viên cuối cùng của tổ chức.
            long activeAdmins = memberRepository.findByOrganizationIdAndDeletedAtIsNullOrderByIdAsc(orgId).stream()
                    .filter(m -> m.getRole() == OrgMember.Role.ADMIN && m.getStatus() == OrgMember.Status.ACTIVE)
                    .count();
            if (activeAdmins <= 1) {
                throw ApiException.badRequest("LAST_ADMIN", "Tổ chức phải còn ít nhất một quản trị viên đang hoạt động");
            }
        }
        memberRepository.save(member);
        auditService.record(me.userId(), orgId, "ORG_MEMBER_ADDED", "Organization", orgId,
                email + " → " + role);
        return new MemberCreatedDto(toMemberDto(member), temporaryPassword);
    }

    public MemberDto updateMemberStatus(long orgId, long userId, AppUserPrincipal me,
                                        String rawStatus) {
        Organization organization = loadOrg(orgId);
        requireOrgAdmin(organization, me);
        OrgMember member = memberRepository.findByOrganizationIdAndUserIdAndDeletedAtIsNull(orgId, userId)
                .orElseThrow(() -> ApiException.notFound("Thành viên tổ chức", userId));
        OrgMember.Status status = parseMemberStatus(rawStatus);
        if (member.getUser().getId().equals(me.userId())
                && (status == OrgMember.Status.LOCKED || status == OrgMember.Status.DISABLED)) {
            throw ApiException.badRequest("CANNOT_LOCK_SELF", "Bạn không thể tự khóa tài khoản của mình");
        }
        if (member.getRole() == OrgMember.Role.ADMIN && status != OrgMember.Status.ACTIVE) {
            long activeAdmins = memberRepository.findByOrganizationIdAndDeletedAtIsNullOrderByIdAsc(orgId).stream()
                    .filter(m -> m.getRole() == OrgMember.Role.ADMIN && m.getStatus() == OrgMember.Status.ACTIVE)
                    .count();
            if (activeAdmins <= 1) {
                throw ApiException.badRequest("LAST_ADMIN", "Tổ chức phải còn ít nhất một quản trị viên đang hoạt động");
            }
        }
        member.setStatus(status);
        memberRepository.save(member);
        auditService.record(me.userId(), orgId, "ORG_MEMBER_STATUS", "Organization", orgId,
                userId + " → " + status);
        return toMemberDto(member);
    }

    @Transactional(readOnly = true)
    public List<CourseDto> courses(long orgId, AppUserPrincipal me) {
        Organization organization = loadOrg(orgId);
        requireMember(organization, me);
        return courseRepository.findByOrganizationIdAndDeletedAtIsNullOrderByNameAsc(orgId).stream()
                .map(this::toCourseDto)
                .toList();
    }

    public CourseDto createCourse(long orgId, AppUserPrincipal me, CreateCourseCommand command) {
        Organization organization = loadOrg(orgId);
        requireOrgStaff(organization, me);
        if (courseRepository.existsByOrganizationIdAndSubjectIgnoreCaseAndNameIgnoreCaseAndDeletedAtIsNull(
                orgId, command.subject(), command.name())) {
            throw ApiException.conflict("COURSE_EXISTS", "Khóa học này đã tồn tại trong tổ chức");
        }
        Course course = new Course(organization, command.subject().trim(), command.name().trim(),
                command.grade() == null ? null : command.grade().trim());
        course.setDescription(command.description());
        courseRepository.save(course);
        auditService.record(me.userId(), course.getOrganization().getId(), "COURSE_CREATED", "Course", course.getId(), course.getName());
        return toCourseDto(course);
    }

    public CourseDto updateCourse(long courseId, AppUserPrincipal me, UpdateCourseCommand command) {
        Course course = courseRepository.findByIdAndDeletedAtIsNull(courseId)
                .orElseThrow(() -> ApiException.notFound("Khóa học", courseId));
        requireOrgStaff(course.getOrganization(), me);
        if (command.name() != null && !command.name().isBlank()) {
            course.setName(command.name().trim());
        }
        if (command.subject() != null && !command.subject().isBlank()) {
            course.setSubject(command.subject().trim());
        }
        if (command.grade() != null) {
            course.setGrade(command.grade().trim());
        }
        if (command.description() != null) {
            course.setDescription(command.description());
        }
        if (command.status() != null && !command.status().isBlank()) {
            course.setStatus(parseCourseStatus(command.status()));
        }
        courseRepository.save(course);
        auditService.record(me.userId(), course.getOrganization().getId(), "COURSE_UPDATED", "Course", courseId, course.getName());
        return toCourseDto(course);
    }

    // ------------------------------------------------------------------
    // Các hàm hỗ trợ phân quyền được dùng bởi ClassService/SessionService...
    // ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<Long> activeOrganizationIds(AppUserPrincipal me) {
        return memberRepository.findByUserIdAndDeletedAtIsNullOrderByIdAsc(me.userId()).stream()
                .filter(member -> member.getStatus() == OrgMember.Status.ACTIVE
                        || member.getStatus() == OrgMember.Status.INVITED)
                .map(member -> member.getOrganization().getId())
                .distinct()
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<OrgMember> membership(long orgId, AppUserPrincipal me) {
        return memberRepository.findByOrganizationIdAndUserIdAndDeletedAtIsNull(orgId, me.userId())
                .filter(member -> member.getStatus() != OrgMember.Status.DISABLED);
    }

    @Transactional(readOnly = true)
    public boolean isOrgAdmin(long orgId, AppUserPrincipal me) {
        return membership(orgId, me)
                .map(member -> member.getRole() == OrgMember.Role.ADMIN
                        && member.getStatus() == OrgMember.Status.ACTIVE)
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public boolean isOrgStaff(long orgId, AppUserPrincipal me) {
        return me.isAdmin() || membership(orgId, me)
                .map(member -> (member.getRole() == OrgMember.Role.ADMIN
                        || member.getRole() == OrgMember.Role.TEACHER
                        || member.getRole() == OrgMember.Role.ASSISTANT)
                        && member.getStatus() == OrgMember.Status.ACTIVE)
                .orElse(false);
    }

    /** Kiểm tra người dùng có là thành viên (chưa bị khóa) của tổ chức hay không (BR-09). */
    public boolean isTenantMember(long orgId, long userId) {
        return memberRepository.findByOrganizationIdAndUserIdAndDeletedAtIsNull(orgId, userId)
                .map(member -> member.getStatus() != OrgMember.Status.DISABLED)
                .orElse(false);
    }

    public void requireMember(Organization organization, AppUserPrincipal me) {
        if (me.isAdmin()) {
            return;
        }
        OrgMember member = membership(organization.getId(), me)
                .orElseThrow(() -> ApiException.forbidden("Bạn không thuộc tổ chức này"));
        if (member.getStatus() == OrgMember.Status.LOCKED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ORG_MEMBER_LOCKED",
                    "Tài khoản của bạn đã bị khóa trong tổ chức này");
        }
    }

    public void requireOrgStaff(Organization organization, AppUserPrincipal me) {
        if (!isOrgStaff(organization.getId(), me)) {
            throw ApiException.forbidden("Chỉ quản trị viên, giáo viên hoặc trợ giảng của tổ chức mới thực hiện được");
        }
    }

    public void requireOrgAdmin(Organization organization, AppUserPrincipal me) {
        if (!me.isAdmin() && !isOrgAdmin(organization.getId(), me)) {
            throw ApiException.forbidden("Chỉ quản trị viên tổ chức mới thực hiện được thao tác này");
        }
    }

    public Organization loadOrg(long orgId) {
        return organizationRepository.findById(orgId)
                .filter(org -> !org.isDeleted() && org.isEnabled())
                .orElseThrow(() -> ApiException.notFound("Tổ chức", orgId));
    }

    public User loadUser(long userId) {
        return userRepository.findById(userId)
                .filter(user -> !user.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Người dùng", userId));
    }

    private OrgDto toDto(Organization organization, AppUserPrincipal me) {
        long memberCount = memberRepository.findByOrganizationIdAndDeletedAtIsNullOrderByIdAsc(organization.getId())
                .stream()
                .filter(member -> member.getStatus() == OrgMember.Status.ACTIVE)
                .count();
        long classCount = classRepository.countByOrganizationIdAndDeletedAtIsNull(organization.getId());
        String myRole = me.isAdmin() ? "ADMIN" : membership(organization.getId(), me)
                .map(member -> member.getRole().name())
                .orElse(null);
        String myStatus = membership(organization.getId(), me)
                .map(member -> member.getStatus().name())
                .orElse(null);
        // Hàng cũ trước khi có các cột mới: fallback về mặc định an toàn thay vì trả null/0 ra ngoài.
        String timezone = organization.getTimezone() == null || organization.getTimezone().isBlank()
                ? "Asia/Ho_Chi_Minh" : organization.getTimezone();
        int retention = organization.getRecordingRetentionDays() <= 0
                ? 365 : organization.getRecordingRetentionDays();
        return new OrgDto(organization.getId(), organization.getName(), organization.getSlug(),
                organization.getType().name(), organization.getDescription(), memberCount, classCount,
                // Hàng cũ chưa backfill (null) coi như chưa tắt tính năng, giống giá trị mặc định khi tạo mới.
                myRole, organization.isEnabled(), timezone, !Boolean.FALSE.equals(organization.isAllowRecording()),
                !Boolean.FALSE.equals(organization.isAllowAi()), retention, myStatus);
    }

    private MemberDto toMemberDto(OrgMember member) {
        return new MemberDto(member.getUser().getId(), member.getUser().getEmail(),
                member.getUser().getFullName(), member.getRole().name(), member.getStatus().name(),
                member.getJoinedAt() == null ? null : member.getJoinedAt().toString(),
                member.getUser().isEnabled());
    }

    private CourseDto toCourseDto(Course course) {
        long classCount = classRepository.countByCourseIdAndDeletedAtIsNull(course.getId());
        return new CourseDto(course.getId(), course.getOrganization().getId(), course.getName(),
                course.getSubject(), course.getGrade(), course.getDescription(), course.getStatus().name(),
                classCount);
    }

    private Organization.Type parseOrgType(String raw) {
        if (raw == null || raw.isBlank()) {
            return Organization.Type.SCHOOL;
        }
        try {
            return Organization.Type.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_ORG_TYPE", "Loại tổ chức không hợp lệ: " + raw);
        }
    }

    private OrgMember.Role parseMemberRole(String raw) {
        if (raw == null || raw.isBlank()) {
            return OrgMember.Role.STUDENT;
        }
        try {
            return OrgMember.Role.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_ROLE", "Vai trò không hợp lệ: " + raw);
        }
    }

    private OrgMember.Status parseMemberStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            throw ApiException.badRequest("INVALID_STATUS", "Thiếu trạng thái thành viên");
        }
        try {
            return OrgMember.Status.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_STATUS", "Trạng thái thành viên không hợp lệ: " + raw);
        }
    }

    private Course.Status parseCourseStatus(String raw) {
        try {
            return Course.Status.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_STATUS", "Trạng thái khóa học không hợp lệ: " + raw);
        }
    }

    private User.Role toGlobalRole(OrgMember.Role role, AppUserPrincipal caller) {
        return switch (role) {
            case ADMIN -> caller.isAdmin() ? User.Role.ADMIN : User.Role.TEACHER;
            case TEACHER -> User.Role.TEACHER;
            case ASSISTANT -> User.Role.ASSISTANT;
            case STUDENT -> User.Role.STUDENT;
            case PARENT -> User.Role.PARENT;
        };
    }

    private String uniqueSlug(String source) {
        String base = slugify(source);
        if (base.isBlank()) {
            base = "to-chuc";
        }
        String candidate = base;
        int suffix = 2;
        while (organizationRepository.existsBySlug(candidate)) {
            candidate = base + "-" + suffix++;
        }
        return candidate;
    }

    private static String slugify(String source) {
        String normalized = Normalizer.normalize(source == null ? "" : source, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT);
        return normalized.replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
    }

    private static String generateTemporaryPassword() {
        SecureRandom random = new SecureRandom();
        StringBuilder builder = new StringBuilder(10);
        for (int i = 0; i < 10; i++) {
            builder.append(TEMP_PASSWORD_CHARS.charAt(random.nextInt(TEMP_PASSWORD_CHARS.length())));
        }
        return builder.toString();
    }
}
