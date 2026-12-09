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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bài tập, bài nộp và chấm điểm. Số đã nộp/tổng số học sinh và trạng thái hiển thị
 * (open/grading/closed) được suy ra từ dữ liệu thật thay vì lưu cứng.
 */
@Service
@Transactional
public class AssignmentService {

    private final AssignmentRepository assignmentRepository;
    private final SubmissionRepository submissionRepository;
    private final ClassEnrollmentRepository enrollmentRepository;
    private final ClassService classService;
    private final AuditService auditService;

    public AssignmentService(AssignmentRepository assignmentRepository,
                              SubmissionRepository submissionRepository,
                              ClassEnrollmentRepository enrollmentRepository,
                              ClassService classService,
                              AuditService auditService) {
        this.assignmentRepository = assignmentRepository;
        this.submissionRepository = submissionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classService = classService;
        this.auditService = auditService;
    }

    public record AssignmentDto(String id, String title, String className, String due,
                                long submitted, long total, String status, String type) {
    }

    public record SubmissionDto(Long id, Long assignmentId, Long studentId, String studentName,
                                String content, Double score, String feedback, String submittedAt,
                                boolean graded) {
    }

    public record CreateAssignmentCommand(Long classId, String title, String type,
                                          String description, LocalDateTime dueAt) {
    }

    @Transactional(readOnly = true)
    public List<AssignmentDto> list(String query, String statusFilter) {
        String q = query == null ? "" : query.trim();
        List<AssignmentDto> all = assignmentRepository.search(q).stream().map(this::toDto).toList();
        if (statusFilter == null || statusFilter.isBlank()) {
            return all;
        }
        String wanted = statusFilter.trim().toLowerCase(Locale.ROOT);
        return all.stream().filter(a -> a.status().equals(wanted)).toList();
    }

    @Transactional(readOnly = true)
    public AssignmentDto get(long assignmentId) {
        return toDto(loadActive(assignmentId));
    }

    public AssignmentDto create(AppUserPrincipal me, CreateAssignmentCommand command) {
        SchoolClass schoolClass = classService.loadActive(command.classId());
        classService.requireClassOwner(schoolClass, me);
        Assignment assignment = new Assignment();
        assignment.setSchoolClass(schoolClass);
        assignment.setTitle(command.title().trim());
        assignment.setType(command.type() == null || command.type().isBlank() ? "Bài tập" : command.type().trim());
        assignment.setDescription(command.description());
        assignment.setDueAt(command.dueAt());
        assignment.setStatus(Assignment.AssignmentStatus.OPEN);
        assignmentRepository.save(assignment);
        auditService.logById(me.userId(), "ASSIGNMENT_CREATED", "Assignment", assignment.getId(), assignment.getTitle());
        return toDto(assignment);
    }

    public SubmissionDto submit(long assignmentId, AppUserPrincipal me, String content) {
        Assignment assignment = loadActive(assignmentId);
        if (assignment.getStatus() == Assignment.AssignmentStatus.CLOSED) {
            throw new ApiException(HttpStatus.CONFLICT, "ASSIGNMENT_CLOSED", "Bài tập đã đóng");
        }
        if (LocalDateTime.now().isAfter(assignment.getDueAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "DUE_PASSED", "Đã quá hạn nộp bài");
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
        submission.setContent(content.trim());
        submissionRepository.save(submission);
        auditService.log(student, "ASSIGNMENT_SUBMITTED", "Assignment", assignmentId, student.getEmail());
        return toSubmissionDto(submission);
    }

    public SubmissionDto grade(long submissionId, AppUserPrincipal me, double score, String feedback) {
        Submission submission = submissionRepository.findById(submissionId)
                .filter(s -> !s.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Bài nộp", submissionId));
        classService.requireClassOwner(submission.getAssignment().getSchoolClass(), me);
        if (score < 0 || score > 10) {
            throw ApiException.badRequest("INVALID_SCORE", "Điểm phải nằm trong khoảng 0 đến 10");
        }
        submission.setScore(score);
        submission.setFeedback(feedback);
        submission.setGradedAt(LocalDateTime.now());
        submissionRepository.save(submission);
        auditService.logById(me.userId(), "ASSIGNMENT_GRADED", "Submission", submissionId,
                submission.getStudent().getFullName() + ": " + score);
        return toSubmissionDto(submission);
    }

    @Transactional(readOnly = true)
    public List<SubmissionDto> submissions(long assignmentId, AppUserPrincipal me) {
        Assignment assignment = loadActive(assignmentId);
        if (me.roles().contains("STUDENT")) {
            return submissionRepository.findByAssignmentIdAndStudentId(assignmentId, me.userId())
                    .map(s -> List.of(toSubmissionDto(s)))
                    .orElse(List.of());
        }
        classService.requireClassOwner(assignment.getSchoolClass(), me);
        return submissionRepository.findByAssignmentIdOrderByCreatedAtAsc(assignmentId).stream()
                .map(this::toSubmissionDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AssignmentDto toDto(Assignment assignment) {
        long total = enrollmentRepository.countBySchoolClassId(assignment.getSchoolClass().getId());
        long submitted = submissionRepository.countByAssignmentId(assignment.getId());
        long ungraded = submissionRepository.countByAssignmentIdAndScoreIsNull(assignment.getId());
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
                assignment.getType());
    }

    private SubmissionDto toSubmissionDto(Submission submission) {
        return new SubmissionDto(
                submission.getId(),
                submission.getAssignment().getId(),
                submission.getStudent().getId(),
                submission.getStudent().getFullName(),
                submission.getContent(),
                submission.getScore(),
                submission.getFeedback(),
                submission.getCreatedAt() == null ? null : submission.getCreatedAt().toString(),
                submission.getScore() != null);
    }

    private Assignment loadActive(long assignmentId) {
        return assignmentRepository.findByIdAndDeletedAtIsNull(assignmentId)
                .orElseThrow(() -> ApiException.notFound("Bài tập", assignmentId));
    }
}
