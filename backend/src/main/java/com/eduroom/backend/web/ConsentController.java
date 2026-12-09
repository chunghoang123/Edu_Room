package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.ConsentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/consents")
@Tag(name = "Đồng thuận", description = "Ghi nhận đồng thuận (ví dụ cho phép ghi hình buổi học)")
public class ConsentController {

    private final ConsentService consentService;

    public ConsentController(ConsentService consentService) {
        this.consentService = consentService;
    }

    public record CreateConsentRequest(Long sessionId, String purpose, Boolean granted) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Ghi nhận đồng thuận của tôi")
    public ConsentService.ConsentDto create(@RequestBody CreateConsentRequest request) {
        return consentService.create(CurrentUser.require(), new ConsentService.CreateConsentCommand(
                request == null ? null : request.sessionId(),
                request == null ? null : request.purpose(),
                request == null ? null : request.granted()));
    }

    @GetMapping("/mine")
    @Operation(summary = "Các đồng thuận của tôi")
    public List<ConsentService.ConsentDto> mine() {
        return consentService.mine(CurrentUser.require());
    }
}
