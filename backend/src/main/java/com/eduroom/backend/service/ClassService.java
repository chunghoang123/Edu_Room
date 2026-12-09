package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.domain.ClassEnrollment;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.SchoolClassRepository;
import com.eduroom.backend.repository.UserRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nghiệp vụ lớp học: danh sách/lọc, tạo, sửa, xóa mềm, ghi danh học sinh. */
@Service
@Transactional
public class ClassService {

    private final SchoolClassRepository classRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public ClassService(SchoolClassRepository classRepository,
                        ClassEnrollmentRepository enrollmentRepository,
                        UserRepository userRepository,
                        AuditService auditService) {
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    /** Định dạng trả về khớp trực tiếp với kiểu ClassItem của giao diện. */
    public record ClassDto(String id, String title, String subject, String grade, String teacher,
                           String schedule, String time, int students, int capacity, int progress,
                           int todo, String status, String gradient, String accent, int pattern,
                           String icon) {
    }

    public record StudentDto(Long id, String fullName, String email) {
    }

    public record CreateClassCommand(String title, String subject, String grade, String time,
                                     String schedule, Integer capacity) {
    }

    public record UpdateClassCommand(String title, String subject, String grade, String time,
                                     String schedule, Integer capacity, Integer progress, String status) {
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
    public List<ClassDto> list(String status, String query) {
        SchoolClass.ClassStatus parsedStatus = null;
        if (status != null && !status.isBlank()) {
            try {
                parsedStatus = SchoolClass.ClassStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("INVALID_STATUS", "Trạng thái lớp không hợp lệ: " + status);
            }
        }
        String q = query == null ? "" : query.trim();
        return classRepository.search(parsedStatus, q).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public ClassDto get(long classId) {
        return toDto(loadActive(classId));
    }

    public ClassDto create(AppUserPrincipal me, CreateClassCommand command) {
        requireTeacherOrAdmin(me);
        User teacher = loadUser(me.userId());
        Visual visual = SUBJECT_VISUALS.getOrDefault(command.subject(), DEFAULT_VISUAL);

        SchoolClass entity = new SchoolClass();
        entity.setTitle(command.title().trim());
        entity.setSubject(command.subject().trim());
        entity.setGrade(command.grade().trim());
        entity.setTeacher(teacher);
        entity.setSchedule(isBlank(command.schedule()) ? "Thứ 2, 4, 6" : command.schedule().trim());
        entity.setTime(command.time().trim());
        entity.setCapacity(command.capacity() != null ? command.capacity() : 30);
        entity.setProgress(0);
        entity.setStatus(SchoolClass.ClassStatus.UPCOMING);
        entity.setGradient(visual.gradient());
        entity.setAccent(visual.accent());
        entity.setIcon(visual.icon());
        entity.setPattern((int) ((classRepository.count() % 6) + 1));
        entity.setTodoCount(0);
        classRepository.save(entity);

        auditService.log(teacher, "CLASS_CREATED", "Class", entity.getId(), entity.getTitle());
        return toDto(entity);
    }

    public ClassDto update(long classId, AppUserPrincipal me, UpdateClassCommand command) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        if (!isBlank(command.title())) entity.setTitle(command.title().trim());
        if (!isBlank(command.subject())) entity.setSubject(command.subject().trim());
        if (!isBlank(command.grade())) entity.setGrade(command.grade().trim());
        if (!isBlank(command.time())) entity.setTime(command.time().trim());
        if (!isBlank(command.schedule())) entity.setSchedule(command.schedule().trim());
        if (command.capacity() != null) entity.setCapacity(command.capacity());
        if (command.progress() != null) entity.setProgress(clampProgress(command.progress()));
        if (!isBlank(command.status())) {
            try {
                entity.setStatus(SchoolClass.ClassStatus.valueOf(command.status().trim().toUpperCase(Locale.ROOT)));
            } catch (IllegalArgumentException e) {
                throw ApiException.badRequest("INVALID_STATUS", "Trạng thái lớp không hợp lệ: " + command.status());
            }
        }
        classRepository.save(entity);
        auditService.logById(me.userId(), "CLASS_UPDATED", "Class", entity.getId(), entity.getTitle());
        return toDto(entity);
    }

    public void delete(long classId, AppUserPrincipal me) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        entity.markDeleted();
        classRepository.save(entity);
        auditService.logById(me.userId(), "CLASS_DELETED", "Class", entity.getId(), entity.getTitle());
    }

    public StudentDto enroll(long classId, AppUserPrincipal me, long studentId) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        User student = loadUser(studentId);
        if (student.getRole() != User.Role.STUDENT) {
            throw ApiException.badRequest("NOT_A_STUDENT", "Người dùng này không có vai trò học sinh");
        }
        if (enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, studentId)) {
            throw ApiException.conflict("ALREADY_ENROLLED", "Học sinh đã ở trong lớp này");
        }
        enrollmentRepository.save(new ClassEnrollment(entity, student));
        auditService.logById(me.userId(), "CLASS_ENROLLED", "Class", classId, student.getEmail());
        return new StudentDto(student.getId(), student.getFullName(), student.getEmail());
    }

    public void unenroll(long classId, AppUserPrincipal me, long studentId) {
        SchoolClass entity = loadActive(classId);
        requireClassOwner(entity, me);
        if (!enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, studentId)) {
            throw ApiException.notFound("Ghi danh", studentId + " trong lớp " + classId);
        }
        enrollmentRepository.deleteBySchoolClassIdAndStudentId(classId, studentId);
        auditService.logById(me.userId(), "CLASS_UNENROLLED", "Class", classId, String.valueOf(studentId));
    }

    @Transactional(readOnly = true)
    public List<StudentDto> students(long classId) {
        loadActive(classId);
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
                entity.getIcon());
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

    public void requireClassOwner(SchoolClass entity, AppUserPrincipal me) {
        if (!me.isAdmin() && !entity.getTeacher().getId().equals(me.userId())) {
            throw ApiException.forbidden("Bạn không phải giáo viên của lớp này");
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static int clampProgress(int progress) {
        return Math.max(0, Math.min(100, progress));
    }
}
