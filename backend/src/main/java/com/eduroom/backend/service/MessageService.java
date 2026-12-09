package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.common.TimeFormatter;
import com.eduroom.backend.domain.ChatMessage;
import com.eduroom.backend.domain.Conversation;
import com.eduroom.backend.repository.ChatMessageRepository;
import com.eduroom.backend.repository.ConversationRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Hộp tin nhắn của giáo viên: danh sách hội thoại, lịch sử tin và gửi tin.
 * Chat trong phòng học trực tuyến thuộc SessionService (theo buổi học).
 */
@Service
@Transactional
public class MessageService {

    private static final int PREVIEW_MAX_LENGTH = 38;

    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final ClassService classService;

    public MessageService(ConversationRepository conversationRepository,
                          ChatMessageRepository chatMessageRepository,
                          ClassService classService) {
        this.conversationRepository = conversationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.classService = classService;
    }

    public record ThreadDto(String id, String name, String preview, String time, int unread,
                            Boolean online, Boolean group) {
    }

    public record MessageDto(String id, String author, String text, String time, boolean mine) {
    }

    @Transactional(readOnly = true)
    public List<ThreadDto> threads(AppUserPrincipal me) {
        return conversationRepository.findByOwnerIdAndDeletedAtIsNullOrderByLastMessageAtDesc(me.userId())
                .stream()
                .map(this::toThreadDto)
                .toList();
    }

    public List<MessageDto> messages(long conversationId, AppUserPrincipal me) {
        Conversation conversation = loadOwned(conversationId, me);
        List<MessageDto> result = chatMessageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream()
                .map(message -> toMessageDto(message, me))
                .toList();
        if (conversation.getUnreadCount() > 0) {
            conversation.setUnreadCount(0);
            conversationRepository.save(conversation);
        }
        return result;
    }

    public MessageDto send(long conversationId, AppUserPrincipal me, String body) {
        Conversation conversation = loadOwned(conversationId, me);
        ChatMessage message = new ChatMessage();
        message.setConversation(conversation);
        message.setSender(classService.loadUser(me.userId()));
        message.setBody(body.trim());
        chatMessageRepository.saveAndFlush(message);

        conversation.setLastMessageAt(message.getCreatedAt() != null ? message.getCreatedAt() : LocalDateTime.now());
        conversation.setUnreadCount(0);
        conversationRepository.save(conversation);
        return toMessageDto(message, me);
    }

    private ThreadDto toThreadDto(Conversation conversation) {
        ChatMessage last = chatMessageRepository.findTopByConversationIdOrderByCreatedAtDesc(conversation.getId())
                .orElse(null);
        String preview = "";
        String time = "";
        if (last != null) {
            boolean fromOwner = last.getSender().getId().equals(conversation.getOwner().getId());
            String prefix = fromOwner ? "" : shortName(last.getSender().getFullName()) + ": ";
            preview = truncate(prefix + last.getBody(), PREVIEW_MAX_LENGTH);
            time = TimeFormatter.threadTimeLabel(last.getCreatedAt());
        }
        return new ThreadDto(
                String.valueOf(conversation.getId()),
                conversation.getName(),
                preview,
                time,
                conversation.getUnreadCount(),
                conversation.isOnline() ? Boolean.TRUE : null,
                conversation.isGroup() ? Boolean.TRUE : null);
    }

    private MessageDto toMessageDto(ChatMessage message, AppUserPrincipal me) {
        return new MessageDto(
                String.valueOf(message.getId()),
                message.getSender().getFullName(),
                message.getBody(),
                TimeFormatter.clockLabel(message.getCreatedAt()),
                message.getSender().getId().equals(me.userId()));
    }

    private Conversation loadOwned(long conversationId, AppUserPrincipal me) {
        return conversationRepository.findByIdAndOwnerIdAndDeletedAtIsNull(conversationId, me.userId())
                .orElseThrow(() -> ApiException.notFound("Hội thoại", conversationId));
    }

    /** Tên ngắn gồm hai từ cuối, ví dụ "Nguyễn Minh Anh" → "Minh Anh". */
    private static String shortName(String fullName) {
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length <= 2) {
            return fullName.trim();
        }
        return parts[parts.length - 2] + " " + parts[parts.length - 1];
    }

    private static String truncate(String text, int maxLength) {
        if (text.length() <= maxLength) {
            return text;
        }
        return text.substring(0, maxLength - 3) + "...";
    }
}
