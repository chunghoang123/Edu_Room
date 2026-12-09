package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Conversation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    List<Conversation> findByOwnerIdAndDeletedAtIsNullOrderByLastMessageAtDesc(Long ownerId);

    Optional<Conversation> findByIdAndOwnerIdAndDeletedAtIsNull(Long id, Long ownerId);
}
