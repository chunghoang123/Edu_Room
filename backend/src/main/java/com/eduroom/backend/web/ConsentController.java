package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.ConsentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
@RequestMapping("/api/consents")
@Tag(name = "Đồng thuận", description = "Ghi nhận đồng thuận (ví dụ cho phép ghi hình buổi học)")
public class ConsentController {

    private final ConsentService consentService;

    public ConsentController(ConsentService consentService) {
        this.consentService = consentService;
    }

    public record CreateConsentRequest(
            Long sessionId,
            @Size(max = 50, message = "Mục đích đồng thuận tối đa 50 ký tự") String purpose,
            Boolean granted,
            Long subjectUserId,
            @Size(max = 20, message = "givenBy tối đa 20 ký tự") String givenBy,
            @Size(max = 150, message = "Tên người giám hộ tối đa 150 ký tự") String guardianName,
            @Size(max = 80, message = "Quan hệ với người giám hộ tối đa 80 ký tự") String guardianRelation,
            @Size(max = 150, message = "Liên hệ người giám hộ tối đa 150 ký tự") String guardianContact,
            Long guardianUserId,
            Boolean childAssent,
            @Size(max = 500, message = "evidenceFileKey tối đa 500 ký tự") String evidenceFileKey,
            @Size(max = 20, message = "policyVersion tối đa 20 ký tự") String policyVersion,
            Long organizationId) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Ghi nhận đồng thuận của tôi (hoặc ghi hộ học sinh nếu là org-ADMIN)")
    public ConsentService.ConsentDto create(@Valid @RequestBody CreateConsentRequest request) {
        return consentService.create(CurrentUser.require(), new ConsentService.CreateConsentCommand(
                request == null ? null : request.sessionId(),
                request == null ? null : request.purpose(),
                request == null ? null : request.granted(),
                request == null ? null : request.subjectUserId(),
                request == null ? null : request.givenBy(),
                request == null ? null : request.guardianName(),
                request == null ? null : request.guardianRelation(),
                request == null ? null : request.guardianContact(),
                request == null ? null : request.guardianUserId(),
                request == null ? null : request.childAssent(),
                request == null ? null : request.evidenceFileKey(),
                request == null ? null : request.policyVersion(),
                request == null ? null : request.organizationId()));
    }

    @GetMapping("/mine")
    @Operation(summary = "Các đồng thuận của tôi")
    public List<ConsentService.ConsentDto> mine() {
        return consentService.mine(CurrentUser.require());
    }

    @GetMapping("/organization/{id}")
    @Operation(summary = "Danh sách đồng thuận của một tổ chức (org-ADMIN của tổ chức hoặc ADMIN hệ thống)")
    public List<ConsentService.ConsentDto> byOrganization(@PathVariable long id) {
        return consentService.listByOrganization(id, CurrentUser.require());
    }
}
