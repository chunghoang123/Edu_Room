package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Submission;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {

    long countByAssignmentId(Long assignmentId);

    long countByAssignmentIdAndScoreIsNull(Long assignmentId);

    List<Submission> findByAssignmentIdOrderByCreatedAtAsc(Long assignmentId);

    Optional<Submission> findByAssignmentIdAndStudentId(Long assignmentId, Long studentId);
}
