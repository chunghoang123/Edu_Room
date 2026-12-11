package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.common.TimeFormatter;
import com.eduroom.backend.domain.Assignment;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.Submission;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.AssignmentRepository;
import com.eduroom.backend.repository.ClassEnrollmentRepository;
import com.eduroom.backend.repository.SubmissionRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bài tập, bài nộp và chấm điểm.
 * - BR-05: bài nộp sau hạn vẫn được nhận và tự đánh dấu late.
 * - FR-LMS-02: điểm tối đa cấu hình theo từng bài (maxScore).
 * - FR-LMS-04: học sinh chỉ thấy điểm sau khi giáo viên công bố (gradesPublished).
 */
@Service
@Transactional
public class AssignmentService {

    private final AssignmentRepository assignmentRepository;
    private final SubmissionRepository submissionRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final ClassService classService;
    private final AuditService auditService;
    private final NotificationService notificationService;

    public AssignmentService(AssignmentRepository assignmentRepository,
                              SubmissionRepository submissionRepository,
                              ClassEnrollmentRepository enrollmentRepository,
                              ClassService classService,
                              AuditService auditService,
                              NotificationService notificationService) {
        this.assignmentRepository = assignmentRepository;
        this.submissionRepository = submissionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classService = classService;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    public record AssignmentDto(String id, String title, String className, String due,
                                long submitted, long total, String status, String type,
                                Long classId, double maxScore, boolean gradesPublished,
                                String dueAt, long lateCount) {
    }

    public record SubmissionDto(Long id, Long assignmentId, Long studentId, String studentName,
                                String content, Double score, String feedback, String submittedAt,
                                boolean graded, boolean late, boolean published) {
    }

    public record CreateAssignmentCommand(Long classId, String title, String type,
                                          String description, LocalDateTime dueAt, Double maxScore) {
    }

    @Transactional(readOnly = true)
    public List<AssignmentDto> list(AppUserPrincipal me, String query, String statusFilter) {
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        Set<Long> accessibleClassIds = classService.accessibleClasses(me).stream()
                .map(SchoolClass::getId)
                .collect(Collectors.toSet());
        List<AssignmentDto> all = assignmentRepository.findByDeletedAtIsNullOrderByDueAtAsc().stream()
                .filter(assignment -> accessibleClassIds.contains(assignment.getSchoolClass().getId())
                        || me.isAdmin())
                .filter(assignment -> q.isEmpty()
                        || assignment.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || assignment.getType().toLowerCase(Locale.ROOT).contains(q)
                        || assignment.getSchoolClass().getGrade().toLowerCase(Locale.ROOT).contains(q))
                .map(this::toDto)
                .toList();
        if (statusFilter == null || statusFilter.isBlank()) {
            return all;
        }
        String wanted = statusFilter.trim().toLowerCase(Locale.ROOT);
        return all.stream().filter(a -> a.status().equals(wanted)).toList();
    }

    @Transactional(readOnly = true)
    public AssignmentDto get(AppUserPrincipal me, long assignmentId) {
        Assignment assignment = loadActive(assignmentId);
        classService.requireReadAccess(assignment.getSchoolClass(), me);
        return toDto(assignment);
    }

    public AssignmentDto create(AppUserPrincipal me, CreateAssignmentCommand command) {
        SchoolClass schoolClass = classService.loadActive(command.classId());
        classService.requireClassOwner(schoolClass, me);
        if (command.dueAt() == null) {
            throw ApiException.badRequest("DUE_REQUIRED", "Thiếu hạn nộp bài");
        }
        double maxScore = command.maxScore() == null ? 10.0 : command.maxScore();
        if (maxScore <= 0 || maxScore > 1000) {
            throw ApiException.badRequest("INVALID_MAX_SCORE", "Điểm tối đa phải lớn hơn 0 và không vượt quá 1000");
        }
        Assignment assignment = new Assignment();
        assignment.setSchoolClass(schoolClass);
        assignment.setTitle(command.title().trim());
        assignment.setType(command.type() == null || command.type().isBlank() ? "Bài tập" : command.type().trim());
        assignment.setDescription(command.description());
        assignment.setDueAt(command.dueAt());
        assignment.setMaxScore(maxScore);
        assignment.setGradesPublished(false);
        assignment.setStatus(Assignment.AssignmentStatus.OPEN);
        assignmentRepository.save(assignment);
        auditService.record(me.userId(), orgIdOf(schoolClass), "ASSIGNMENT_CREATED", "Assignment", assignment.getId(), assignment.getTitle());
        notificationService.notifyStudents(me, schoolClass.getOrganization(), enrolledStudents(schoolClass.getId()),
                "ASSIGNMENT_CREATED", "Bài tập mới", assignment.getTitle(), "Assignment", assignment.getId());
        return toDto(assignment);
    }

    public SubmissionDto submit(long assignmentId, AppUserPrincipal me, String content) {
        Assignment assignment = loadActive(assignmentId);
        if (assignment.getStatus() == Assignment.AssignmentStatus.CLOSED) {
            throw new ApiException(HttpStatus.CONFLICT, "ASSIGNMENT_CLOSED", "Bài tập đã đóng");
        }
        long classId = assignment.getSchoolClass().getId();
        if (!enrollmentRepository.existsBySchoolClassIdAndStudentId(classId, me.userId())) {
            throw ApiException.forbidden("Bạn không thuộc lớp của bài tập này");
        }
        User student = classService.loadUser(me.userId());
        Submission submission = submissionRepository.findByAssignmentIdAndStudentId(assignmentId, me.userId())
                .orElseGet(() -> {
                    Submission created = new Submission();
                    created.setAssignment(assignment);
                    created.setStudent(student);
                    return created;
                });
        if (submission.getScore() != null) {
            throw ApiException.conflict("ALREADY_GRADED", "Bài làm đã được chấm, không thể nộp lại");
        }
        if (content == null || content.isBlank()) {
            throw ApiException.badRequest("EMPTY_SUBMISSION", "Nội dung bài nộp không được để trống");
        }
        submission.setContent(content.trim());
        submission.setLate(LocalDateTime.now().isAfter(assignment.getDueAt()));
        submissionRepository.save(submission);
        auditService.record(student, orgIdOf(assignment.getSchoolClass()), submission.isLate() ? "ASSIGNMENT_SUBMITTED_LATE" : "ASSIGNMENT_SUBMITTED",
                "Assignment", assignmentId, student.getEmail());
        return toSubmissionDto(submission, false);
    }

    public SubmissionDto grade(long submissionId, AppUserPrincipal me, double score, String feedback) {
        Submission submission = submissionRepository.findById(submissionId)
                .filter(s -> !s.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Bài nộp", submissionId));
        Assignment assignment = submission.getAssignment();
        classService.requireClassOwner(assignment.getSchoolClass(), me);
        if (score < 0 || score > assignment.getMaxScore()) {
            throw ApiException.badRequest("INVALID_SCORE",
                    "Điểm phải nằm trong khoảng 0 đến " + assignment.getMaxScore());
        }
        submission.setScore(score);
        submission.setFeedback(feedback);
        submission.setGradedAt(LocalDateTime.now());
        submissionRepository.save(submission);
        auditService.record(me.userId(), orgIdOf(submission.getAssignment().getSchoolClass()), "ASSIGNMENT_GRADED", "Submission", submissionId,
                submission.getStudent().getFullName() + ": " + score + "/" + assignment.getMaxScore());
        return toSubmissionDto(submission, false);
    }

    private List<User> enrolledStudents(long classId) {
        return enrollmentRepository.findBySchoolClassIdOrderByIdAsc(classId).stream()
                .map(enrollment -> enrollment.getStudent())
                .toList();
    }

    /** Công bố điểm cho học sinh (FR-LMS-04). */
    public AssignmentDto publishGrades(long assignmentId, AppUserPrincipal me, boolean published) {
        Assignment assignment = loadActive(assignmentId);
        classService.requireClassOwner(assignment.getSchoolClass(), me);
        assignment.setGradesPublished(published);
        assignmentRepository.save(assignment);
        auditService.record(me.userId(), orgIdOf(assignment.getSchoolClass()), published ? "ASSIGNMENT_GRADES_PUBLISHED" : "ASSIGNMENT_GRADES_HIDDEN",
                "Assignment", assignmentId, assignment.getTitle());
        if (published) {
            notificationService.notifyStudents(me, assignment.getSchoolClass().getOrganization(),
                    enrolledStudents(assignment.getSchoolClass().getId()),
                    "GRADES_PUBLISHED", "Đã công bố điểm", assignment.getTitle(), "Assignment", assignment.getId());
        }
        return toDto(assignment);
    }

    @Transactional(readOnly = true)
    public List<SubmissionDto> submissions(long assignmentId, AppUserPrincipal me) {
        Assignment assignment = loadActive(assignmentId);
        if (me.hasRole("STUDENT")) {
            boolean published = assignment.isGradesPublished();
            return submissionRepository.findByAssignmentIdAndStudentId(assignmentId, me.userId())
                    .map(s -> List.of(toSubmissionDto(s, !published)))
                    .orElse(List.of());
        }
        classService.requireClassStaff(assignment.getSchoolClass(), me);
        return submissionRepository.findByAssignmentIdOrderByCreatedAtAsc(assignmentId).stream()
                .map(s -> toSubmissionDto(s, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public AssignmentDto toDto(Assignment assignment) {
        long total = enrollmentRepository.countBySchoolClassId(assignment.getSchoolClass().getId());
        long submitted = submissionRepository.countByAssignmentId(assignment.getId());
        long ungraded = submissionRepository.countByAssignmentIdAndScoreIsNull(assignment.getId());
        long lateCount = submissionRepository.countByAssignmentIdAndLateTrue(assignment.getId());
        String derivedStatus;
        if (assignment.getStatus() == Assignment.AssignmentStatus.CLOSED) {
            derivedStatus = "closed";
        } else if (ungraded > 0) {
            derivedStatus = "grading";
        } else {
            derivedStatus = "open";
        }
        return new AssignmentDto(
                String.valueOf(assignment.getId()),
                assignment.getTitle(),
                assignment.getSchoolClass().getGrade(),
                TimeFormatter.dueLabel(assignment.getDueAt(), assignment.getStatus() == Assignment.AssignmentStatus.CLOSED),
                submitted,
                total,
                derivedStatus,
                assignment.getType(),
                assignment.getSchoolClass().getId(),
                assignment.getMaxScore(),
                assignment.isGradesPublished(),
                assignment.getDueAt().toString(),
                lateCount);
    }

    private SubmissionDto toSubmissionDto(Submission submission, boolean hideResult) {
        Double score = hideResult ? null : submission.getScore();
        String feedback = hideResult ? null : submission.getFeedback();
        return new SubmissionDto(
                submission.getId(),
                submission.getAssignment().getId(),
                submission.getStudent().getId(),
                submission.getStudent().getFullName(),
                submission.getContent(),
                score,
                feedback,
                submission.getCreatedAt() == null ? null : submission.getCreatedAt().toString(),
                !hideResult && submission.getScore() != null,
                submission.isLate(),
                submission.getAssignment().isGradesPublished());
    }

    private Assignment loadActive(long assignmentId) {
        return assignmentRepository.findByIdAndDeletedAtIsNull(assignmentId)
                .orElseThrow(() -> ApiException.notFound("Bài tập", assignmentId));
    }

    private static Long orgIdOf(com.eduroom.backend.domain.SchoolClass schoolClass) {
        return schoolClass == null || schoolClass.getOrganization() == null
                ? null : schoolClass.getOrganization().getId();
    }
}
