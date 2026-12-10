package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Notification;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findByRecipientIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long recipientId);

    List<Notification> findByRecipientIdAndReadAtIsNullAndDeletedAtIsNullOrderByCreatedAtDesc(Long recipientId);

    long countByRecipientIdAndReadAtIsNullAndDeletedAtIsNull(Long recipientId);

    Optional<Notification> findByIdAndRecipientIdAndDeletedAtIsNull(Long id, Long recipientId);

    List<Notification> findByRecipientIdAndReadAtIsNullAndDeletedAtIsNull(Long recipientId);
}
