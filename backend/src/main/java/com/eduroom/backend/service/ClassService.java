package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.ClassEnrollment;
import com.eduroom.backend.domain.Course;
import com.eduroom.backend.domain.OrgMember;
import com.eduroom.backend.domain.Organization;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.CourseRepository;
import com.eduroom.backend.repository.SchoolClassRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nghiệp vụ lớp học: danh sách/lọc, tạo, sửa, xóa mềm, ghi danh học sinh. */
@Service
@Transactional
public class ClassService {

    private final SchoolClassRepository classRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final OrganizationService organizationService;
    private final AuditService auditService;

    public ClassService(SchoolClassRepository classRepository,
                        ClassEnrollmentRepository enrollmentRepository,
                        CourseRepository courseRepository,
                        UserRepository userRepository,
                        OrganizationService organizationService,
                        AuditService auditService) {
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.organizationService = organizationService;
        this.auditService = auditService;
    }

    /** Định dạng trả về khớp trực tiếp với kiểu ClassItem của giao diện. */
    public record ClassDto(String id, String title, String subject, String grade, String teacher,
                           String schedule, String time, int students, int capacity, int progress,
                           int todo, String status, String gradient, String accent, int pattern,
                           String icon, Long organizationId, String organizationName, Long courseId,
                           String mode, LocalDate startsOn) {
    }

    public record StudentDto(Long id, String fullName, String email) {
    }

    public record CreateClassCommand(String title, String subject, String grade, String time,
                                     String schedule, Integer capacity, Long organizationId,
                                     Long courseId, String mode, LocalDate startsOn) {
    }

    public record UpdateClassCommand(String title, String subject, String grade, String time,
                                     String schedule, Integer capacity, Integer progress, String status,
                                     String mode, LocalDate startsOn) {
    }

    private record Visual(String gradient, String accent, String icon) {
    }

    // Khớp với bảng subjectVisuals phía frontend (App.tsx).
    private static final Map<String, Visual> SUBJECT_VISUALS = Map.of(
            "Toán học", new Visual("linear-gradient(135deg, #0b5e50 0%, #0e8a72 48%, #b8e86a 100%)", "#0e7c66", "math"),
            "Vật lý", new Visual("linear-gradient(135deg, #25324a 0%, #4b6a9b 55%, #b4c5ff 100%)", "#4c7dff", "physics"),
            "Tiếng Anh", new Visual("linear-gradient(135deg, #4c1d95 0%, #c026d3 55%, #f9a8d4 100%)", "#c026d3", "english"),
            "Ngữ văn", new Visual("linear-gradient(135deg, #7c2d12 0%, #d97706 52%, #fde68a 100%)", "#d97706", "literature"),
            "Hóa học", new Visual("linear-gradient(135deg, #064e3b 0%, #0d9488 55%, #99f6e4 100%)", "#0d9488", "chemistry"),
            "Lịch sử", new Visual("linear-gradient(135deg, #172554 0%, #2563eb 55%, #bfdbfe 100%)", "#2563eb", "history")
    );

    private static final Visual DEFAULT_VISUAL = SUBJECT_VISUALS.get("Toán học");

    @Transactional(readOnly = true)
    public List<ClassDto> list(AppUserPrincipal me, String status, String query) {
        final SchoolClass.ClassStatus parsedStatus = parseClassStatus(status);
        final String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);

        List<SchoolClass> accessible = accessibleClasses(me);
        return accessible.stream()
                .filter(entity -> parsedStatus == null || entity.getStatus() == parsedStatus)
                .filter(entity -> q.isEmpty()
                        || entity.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || entity.getSubject().toLowerCase(Locale.ROOT).contains(q)
                        || entity.getGrade().toLowerCase(Locale.ROOT).contains(q)
                        || entity.getTeacher().getFullName().toLowerCase(Locale.ROOT).contains(q))
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClassDto get(AppUserPrincipal me, long classId) {
        SchoolClass entity = loadActive(classId);
        requireReadAccess(entity, me);
        return toDto(entity);
    }

    public ClassDto create(AppUserPrincipal me, CreateClassCommand command) {
        if (!me.isTeacherOrAdmin()) {
            boolean staffSomewhere = organizationService.activeOrganizationIds(me).stream()
                    .anyMatch(orgId -> organizationService.isOrgStaff(orgId, me));
            if (!staffSomewhere) {
                throw ApiException.forbidden("Chỉ giáo viên, trợ giảng hoặc quản trị mới tạo được lớp học");
            }
        }
        Organization organization = resolveOrganization(me, command.organizationId());
        Course course = null;
        if (command.courseId() != null) {
            course = courseRepository.findByIdAndDeletedAtIsNull(command.courseId())
                    .orElseThrow(() -> ApiException.notFound("Khóa học", command.courseId()));
            if (!course.getOrganization().getId().equals(organization.getId())) {
                throw ApiException.badRequest("COURSE_ORG_MISMATCH",
                        "Khóa học không thuộc tổ chức đã chọn");
            }
        }
        User teacher = loadUser(me.userId());
        Visual visual = SUBJECT_VISUALS.getOrDefault(command.subject(), DEFAULT_VISUAL);

        SchoolClass entity = new SchoolClass();
        entity.setOrganization(organization);
        entity.setCourse(course);
        entity.setTitle(command.title().trim());
        entity.setSubject(command.subject().trim());
        entity.setGrade(command.grade().trim());
        entity.setTeacher(teacher);
        entity.setSchedule(isBlank(command.schedule()) ? "Thứ 2, 4, 6" : command.schedule().trim());
        entity.setTime(command.time().trim());
        entity.setCapacity(command.capacity() != null ? command.capacity() : 30);
        entity.setMode(parseMode(command.mode()));
        entity.setStartsOn(command.startsOn());
        entity.setProgress(0);
        entity.setStatus(SchoolClass.ClassStatus.UPCOMING);
        entity.setGradient(visual.gradient());
        entity.setAccent(visual.accent());
        entity.setIcon(visual.icon());
        entity.setPattern((int) ((classRepository.count() % 6) + 1));
        entity.setTodoCount(0);
        classRepository.save(entity);

        auditService.record(teacher, orgIdOf(entity), "CLASS_CREATED", "Class", entity.getId(), entity.getTitle());
        return toDto(entity);
    }

    public ClassDto update(long classId, AppUserPrincipal me, UpdateClassCommand command) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        if (command.capacity() != null) {
            long currentStudents = enrollmentRepository.countBySchoolClassId(classId);
            if (command.capacity() < currentStudents) {
                throw ApiException.badRequest("CAPACITY_TOO_SMALL",
                        "Sĩ số tối đa không được nhỏ hơn số học sinh hiện tại (" + currentStudents + ")");
            }
            entity.setCapacity(command.capacity());
        }
        if (!isBlank(command.title())) entity.setTitle(command.title().trim());
        if (!isBlank(command.subject())) entity.setSubject(command.subject().trim());
        if (!isBlank(command.grade())) entity.setGrade(command.grade().trim());
        if (!isBlank(command.time())) entity.setTime(command.time().trim());
        if (!isBlank(command.schedule())) entity.setSchedule(command.schedule().trim());
        if (command.progress() != null) entity.setProgress(clampProgress(command.progress()));
        if (!isBlank(command.status())) {
            try {
                entity.setStatus(SchoolClass.ClassStatus.valueOf(command.status().trim().toUpperCase(Locale.ROOT)));
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("INVALID_STATUS", "Trạng thái lớp không hợp lệ: " + command.status());
            }
        }
        if (command.mode() != null) entity.setMode(parseMode(command.mode()));
        if (command.startsOn() != null) entity.setStartsOn(command.startsOn());
        classRepository.save(entity);
        auditService.record(me.userId(), orgIdOf(entity), "CLASS_UPDATED", "Class", entity.getId(), entity.getTitle());
        return toDto(entity);
    }

    public void delete(long classId, AppUserPrincipal me) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        entity.markDeleted();
        classRepository.save(entity);
        auditService.record(me.userId(), orgIdOf(entity), "CLASS_DELETED", "Class", entity.getId(), entity.getTitle());
    }

    public StudentDto enroll(long classId, AppUserPrincipal me, long studentId) {
        return enroll(classId, me, Long.valueOf(studentId), null);
    }

    public StudentDto enroll(long classId, AppUserPrincipal me, Long studentId, String studentEmail) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        User student;
        if (studentId != null) {
            student = loadUser(studentId);
        } else if (!isBlank(studentEmail)) {
            String normalizedEmail = studentEmail.trim().toLowerCase(Locale.ROOT);
            student = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                    .orElseThrow(() -> ApiException.notFound("Học sinh", normalizedEmail));
        } else {
            throw ApiException.badRequest("STUDENT_REQUIRED", "Cần cung cấp studentId hoặc studentEmail");
        }
        long resolvedStudentId = student.getId();
        if (student.getRole() != User.Role.STUDENT) {
            throw ApiException.badRequest("NOT_A_STUDENT", "Người dùng này không có vai trò học sinh");
        }
        if (entity.getOrganization() != null
                && !organizationService.isTenantMember(entity.getOrganization().getId(), resolvedStudentId)) {
            throw ApiException.badRequest("NOT_ORG_MEMBER",
                    "Học sinh cần là thành viên của tổ chức của lớp trước khi ghi danh vào lớp");
        }
        if (enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, resolvedStudentId)) {
            throw ApiException.conflict("ALREADY_ENROLLED", "Học sinh đã ở trong lớp này");
        }
        long currentStudents = enrollmentRepository.countBySchoolClassId(classId);
        if (currentStudents >= entity.getCapacity()) {
            throw new ApiException(HttpStatus.CONFLICT, "CLASS_FULL",
                    "Lớp đã đủ sĩ số tối đa (" + entity.getCapacity() + ") — BR-01");
        }
        enrollmentRepository.save(new ClassEnrollment(entity, student));
        auditService.record(me.userId(), orgIdOf(entity), "CLASS_ENROLLED", "Class", classId, student.getEmail());
        return new StudentDto(student.getId(), student.getFullName(), student.getEmail());
    }

    public void unenroll(long classId, AppUserPrincipal me, long studentId) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        if (!enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, studentId)) {
            throw ApiException.notFound("Ghi danh", studentId + " trong lớp " + classId);
        }
        enrollmentRepository.deleteBySchoolClassIdAndStudentId(classId, studentId);
        auditService.record(me.userId(), orgIdOf(entity), "CLASS_UNENROLLED", "Class", classId, String.valueOf(studentId));
    }

    @Transactional(readOnly = true)
    public List<StudentDto> students(long classId, AppUserPrincipal me) {
        SchoolClass entity = loadActive(classId);
        requireClassStaff(entity, me);
        return enrollmentRepository.findBySchoolClassIdOrderByIdAsc(classId).stream()
                .map(e -> new StudentDto(e.getStudent().getId(), e.getStudent().getFullName(), e.getStudent().getEmail()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ClassDto toDto(SchoolClass entity) {
        int students = (int) enrollmentRepository.countBySchoolClassId(entity.getId());
        return new ClassDto(
                String.valueOf(entity.getId()),
                entity.getTitle(),
                entity.getSubject(),
                entity.getGrade(),
                entity.getTeacher().getFullName(),
                entity.getSchedule(),
                entity.getTime(),
                students,
                entity.getCapacity(),
                entity.getProgress(),
                entity.getTodoCount(),
                entity.getStatus().name().toLowerCase(Locale.ROOT),
                entity.getGradient(),
                entity.getAccent(),
                entity.getPattern(),
                entity.getIcon(),
                entity.getOrganization() == null ? null : entity.getOrganization().getId(),
                entity.getOrganization() == null ? null : entity.getOrganization().getName(),
                entity.getCourse() == null ? null : entity.getCourse().getId(),
                entity.getMode().name().toLowerCase(Locale.ROOT),
                entity.getStartsOn());
    }

    public SchoolClass loadActive(long classId) {
        return classRepository.findByIdAndDeletedAtIsNull(classId)
                .orElseThrow(() -> ApiException.notFound("Lớp học", classId));
    }

    public User loadUser(long userId) {
        return userRepository.findById(userId)
                .filter(u -> !u.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Người dùng", userId));
    }

    public void requireTeacherOrAdmin(AppUserPrincipal me) {
        if (!me.isTeacherOrAdmin()) {
            throw ApiException.forbidden("Chỉ giáo viên, trợ giảng hoặc quản trị mới thực hiện được thao tác này");
        }
    }

    /** Giáo viên phụ trách, quản trị toàn cục hoặc quản trị tổ chức của lớp. */
    public void requireClassOwner(SchoolClass entity, AppUserPrincipal me) {
        if (entity.getTeacher().getId().equals(me.userId()) || me.isAdmin()) {
            return;
        }
        if (entity.getOrganization() != null
                && organizationService.isOrgAdmin(entity.getOrganization().getId(), me)) {
            return;
        }
        throw ApiException.forbidden("Bạn không phải giáo viên của lớp này");
    }

    /** Chỉ giáo viên phụ trách/trợ giảng hoặc quản trị tổ chức mới xem được danh sách học sinh, điểm. */
    public void requireClassStaff(SchoolClass entity, AppUserPrincipal me) {
        if (entity.getTeacher().getId().equals(me.userId()) || me.isAdmin()) {
            return;
        }
        if (entity.getOrganization() != null && organizationService.isOrgStaff(entity.getOrganization().getId(), me)) {
            return;
        }
        throw ApiException.forbidden("Bạn không có quyền xem dữ liệu của lớp này");
    }

    /**
     * Giáo viên phụ trách lớp hoặc quản trị tổ chức được phép ghi danh cho học sinh
     * trong lớp (FR-ACA-04); trợ giảng có thể hỗ trợ khi được phân công.
     */
    public void requireAttendanceRecorder(SchoolClass entity, long userId, AppUserPrincipal me) {
        boolean isClassTeacher = entity.getTeacher().getId().equals(me.userId());
        boolean isOrgStaff = !me.isAdmin() && !isClassTeacher && entity.getOrganization() != null
                && organizationService.isOrgStaff(entity.getOrganization().getId(), me);
        boolean targetInClass = entity.getTeacher().getId().equals(userId)
                || enrollmentRepository.existsBySchoolClassIdAndStudentId(entity.getId(), userId);
        if (me.isAdmin() || isClassTeacher || isOrgStaff) {
            if (targetInClass) {
                return;
            }
            throw ApiException.forbidden("Bạn không thể ghi danh cho người không thuộc lớp này");
        }
        throw ApiException.forbidden("Bạn không có quyền ghi danh cho người dùng này trong lớp");
    }

    public void requireReadAccess(SchoolClass entity, AppUserPrincipal me) {
        if (entity.getTeacher().getId().equals(me.userId()) || me.isAdmin()) {
            return;
        }
        if (enrollmentRepository.existsBySchoolClassIdAndStudentId(entity.getId(), me.userId())) {
            return;
        }
        if (entity.getOrganization() != null && organizationService.isOrgStaff(entity.getOrganization().getId(), me)) {
            return;
        }
        throw ApiException.forbidden("Bạn không có quyền truy cập lớp này");
    }

    @Transactional(readOnly = true)
    public List<SchoolClass> accessibleClasses(AppUserPrincipal me) {
        if (me.isAdmin()) {
            return classRepository.findByDeletedAtIsNullOrderByIdAsc();
        }
        List<Long> orgIds = organizationService.activeOrganizationIds(me);
        Map<Long, SchoolClass> result = new LinkedHashMap<>();
        List<Long> studentOrgIds = new ArrayList<>();
        if (!orgIds.isEmpty()) {
            for (Long orgId : orgIds) {
                Optional<OrgMember> membership = organizationService.membership(orgId, me);
                if (membership.isEmpty()) {
                    continue;
                }
                OrgMember member = membership.get();
                if (member.getRole() == OrgMember.Role.STUDENT) {
                    // Học sinh chỉ tiếp cận lớp do chính mình ghi danh (xử lý ở vòng sau).
                    studentOrgIds.add(orgId);
                    continue;
                }
                if (member.getRole() == OrgMember.Role.PARENT) {
                    // Phụ huynh chưa được liên kết học sinh (Phase 2 PARENT_LINKS) nên không xem toàn bộ lớp của tổ chức.
                    continue;
                }
                if (organizationService.isOrgStaff(orgId, me)) {
                    // Giáo viên/trợ giảng/quản trị tổ chức: toàn bộ lớp của tổ chức.
                    classRepository.findByOrganizationIdAndDeletedAtIsNullOrderByIdAsc(orgId)
                            .forEach(entity -> result.put(entity.getId(), entity));
                }
            }
        }
        for (Long orgId : studentOrgIds) {
            enrollmentRepository.findByStudentIdAndSchoolClassOrganizationIdInAndSchoolClassDeletedAtIsNullOrderByIdAsc(
                            me.userId(), List.of(orgId))
                    .forEach(enrollment -> result.put(enrollment.getSchoolClass().getId(), enrollment.getSchoolClass()));
        }
        // Lớp do chính người dùng dạy (của tổ chức khác hoặc lớp cũ chưa gán tổ chức).
        classRepository.findByTeacherIdAndDeletedAtIsNullOrderByIdAsc(me.userId())
                .forEach(entity -> result.put(entity.getId(), entity));
        return List.copyOf(result.values());
    }

    private Organization resolveOrganization(AppUserPrincipal me, Long requestedOrgId) {
        if (requestedOrgId != null) {
            Organization organization = organizationService.loadOrg(requestedOrgId);
            organizationService.requireMember(organization, me);
            return organization;
        }
        List<Long> orgIds = organizationService.activeOrganizationIds(me);
        if (orgIds.isEmpty()) {
            throw ApiException.badRequest("ORG_REQUIRED",
                    "Bạn cần tạo hoặc tham gia một tổ chức trước khi tạo lớp học");
        }
        for (Long orgId : orgIds) {
            OrgMember membership = organizationService.membership(orgId, me).orElse(null);
            if (membership != null && (membership.getRole() == OrgMember.Role.ADMIN
                    || membership.getRole() == OrgMember.Role.TEACHER
                    || membership.getRole() == OrgMember.Role.ASSISTANT)) {
                return organizationService.loadOrg(orgId);
            }
        }
        if (me.isAdmin()) {
            return organizationService.loadOrg(orgIds.get(0));
        }
        throw ApiException.forbidden("Bạn không phải giáo viên của tổ chức nào");
    }

    private static SchoolClass.ClassStatus parseClassStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return SchoolClass.ClassStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_STATUS", "Trạng thái lớp không hợp lệ: " + raw);
        }
    }

    private static SchoolClass.Mode parseMode(String raw) {
        if (raw == null || raw.isBlank()) {
            return SchoolClass.Mode.ONLINE;
        }
        try {
            return SchoolClass.Mode.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_MODE", "Hình thức lớp không hợp lệ: " + raw);
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static int clampProgress(int progress) {
        return Math.max(0, Math.min(100, progress));
    }

    private static Long orgIdOf(com.eduroom.backend.domain.SchoolClass schoolClass) {
        return schoolClass == null || schoolClass.getOrganization() == null
                ? null : schoolClass.getOrganization().getId();
    }
}
