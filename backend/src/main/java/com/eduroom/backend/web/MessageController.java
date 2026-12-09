package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.MessageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/conversations")
@Tag(name = "Tin nhắn", description = "Hội thoại và tin nhắn của giáo viên")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    public record SendMessageRequest(
            @NotBlank(message = "Tin nhắn không được để trống") @Size(max = 2000) String body) {
    }

    @GetMapping
    @Operation(summary = "Danh sách hội thoại của tôi")
    public List<MessageService.ThreadDto> threads() {
        return messageService.threads(CurrentUser.require());
    }

    @GetMapping("/{id}/messages")
    @Operation(summary = "Lịch sử tin nhắn của một hội thoại (đánh dấu đã đọc)")
    public List<MessageService.MessageDto> messages(@PathVariable long id) {
        return messageService.messages(id, CurrentUser.require());
    }

    @PostMapping("/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Gửi tin nhắn vào hội thoại")
    public MessageService.MessageDto send(@PathVariable long id, @Valid @RequestBody SendMessageRequest request) {
        return messageService.send(id, CurrentUser.require(), request.body());
    }
}
