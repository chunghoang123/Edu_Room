package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Attendance;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    List<Attendance> findBySessionIdOrderByJoinedAtAsc(Long sessionId);

    Optional<Attendance> findBySessionIdAndUserId(Long sessionId, Long userId);

    long countBySessionId(Long sessionId);
}
