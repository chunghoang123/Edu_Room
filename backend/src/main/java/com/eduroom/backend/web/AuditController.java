package com.eduroom.backend.web;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.security.AppUserPrincipal;
import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.AuditService;
import com.eduroom.backend.service.OrganizationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/audit-logs")
@Tag(name = "Nhật ký kiểm toán", description = "ADMIN hệ thống xem toàn cục; org-ADMIN chỉ xem trong tổ chức mình quản lý")
public class AuditController {

    private final AuditService auditService;
    private final OrganizationService organizationService;

    public AuditController(AuditService auditService, OrganizationService organizationService) {
        this.auditService = auditService;
        this.organizationService = organizationService;
    }

    private void requireAuditAccess(AppUserPrincipal me, Long organizationId) {
        if (me.isAdmin()) {
            return;
        }
        if (organizationId != null && organizationService.isOrgAdmin(organizationId, me)) {
            return;
        }
        throw ApiException.forbidden(
                "Chỉ quản trị viên hệ thống hoặc quản trị viên của tổ chức mới xem được nhật ký kiểm toán");
    }

    @GetMapping
    @Operation(summary = "Danh sách nhật ký mới nhất (phân trang, lọc tùy chọn theo organizationId)")
    public List<AuditService.AuditDto> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) Long organizationId) {
        requireAuditAccess(CurrentUser.require(), organizationId);
        return auditService.recentList(page, size, organizationId);
    }

    @GetMapping(value = "/export", produces = "text/csv;charset=UTF-8")
    @Operation(summary = "Xuất nhật ký kiểm toán ra tệp CSV (UTF-8 BOM)")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) Long organizationId) {
        requireAuditAccess(CurrentUser.require(), organizationId);
        byte[] csvBytes = auditService.exportCsv(organizationId);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename("audit-logs.csv", StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, "text/csv;charset=UTF-8")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentLength(csvBytes.length)
                .body(csvBytes);
    }
}
