package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Poll;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PollRepository extends JpaRepository<Poll, Long> {

    List<Poll> findBySessionIdOrderByCreatedAtDesc(Long sessionId);

    Optional<Poll> findFirstBySessionIdOrderByCreatedAtDesc(Long sessionId);
}
