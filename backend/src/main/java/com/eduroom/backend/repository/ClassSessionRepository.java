package com.eduroom.backend.repository;

import com.eduroom.backend.domain.ClassSession;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassSessionRepository extends JpaRepository<ClassSession, Long> {

    List<ClassSession> findByStartsAtBetweenAndDeletedAtIsNullOrderByStartsAtAsc(
            LocalDateTime from, LocalDateTime to);

    List<ClassSession> findBySchoolClassIdAndDeletedAtIsNullOrderByStartsAtAsc(Long classId);

    Optional<ClassSession> findByIdAndDeletedAtIsNull(Long id);
}
