package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Consent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentRepository extends JpaRepository<Consent, Long> {

    List<Consent> findByUserIdOrderByCreatedAtDesc(Long userId);

    boolean existsByUserIdAndSessionIdAndPurposeAndGrantedTrue(Long userId, Long sessionId, String purpose);
}
