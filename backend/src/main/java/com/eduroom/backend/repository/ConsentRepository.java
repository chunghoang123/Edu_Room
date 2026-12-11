package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Consent;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentRepository extends JpaRepository<Consent, Long> {

    List<Consent> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Consent> findByOrganizationIdOrderByDecidedAtDesc(Long organizationId);

    boolean existsByUserIdAndSessionIdAndPurposeAndGrantedTrue(Long userId, Long sessionId, String purpose);

    boolean existsByUserIdAndPurposeAndGrantedTrueAndSessionIsNull(Long userId, String purpose);

    Optional<Consent> findFirstByUserIdAndSessionIdAndPurposeOrderByDecidedAtDesc(
            Long userId, Long sessionId, String purpose);

    Optional<Consent> findFirstByUserIdAndPurposeAndSessionIsNullOrderByDecidedAtDesc(
            Long userId, String purpose);

    Optional<Consent> findFirstByUserIdAndOrganizationIdAndPurposeAndSessionIsNullOrderByDecidedAtDesc(
            Long userId, Long organizationId, String purpose);

    Optional<Consent> findFirstByUserIdAndPurposeAndSessionIsNullAndOrganizationIsNullOrderByDecidedAtDesc(
            Long userId, String purpose);
}
