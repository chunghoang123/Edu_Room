package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.OrganizationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/organizations")
@Tag(name = "Tổ chức & thành viên", description = "Tạo tổ chức, mời thành viên, khóa/mở khóa và quản lý khóa học")
public class OrganizationController {

    private final OrganizationService organizationService;

    public OrganizationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    public record CreateOrgRequest(
            @NotBlank(message = "Tên tổ chức không được để trống") @Size(max = 150) String name,
            String type,
            @Size(max = 1000) String description) {
    }

    public record AddMemberRequest(
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không đúng định dạng") String email,
            @Size(max = 100) String fullName,
            @NotBlank(message = "Thiếu vai trò") String role) {
    }

    public record UpdateMemberStatusRequest(@NotBlank(message = "Thiếu trạng thái") String status) {
    }

    public record CreateCourseRequest(
            @NotBlank(message = "Tên khóa học không được để trống") @Size(max = 150) String name,
            @NotBlank(message = "Môn học không được để trống") @Size(max = 100) String subject,
            @Size(max = 50) String grade,
            @Size(max = 1000) String description) {
    }

    public record UpdateCourseRequest(String name, String subject, String grade, String description,
                                      String status) {
    }

    public record UpdateOrgSettingsRequest(String timezone, Boolean allowRecording, Boolean allowAi,
                                           Integer recordingRetentionDays) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo tổ chức mới; người tạo trở thành quản trị viên của tổ chức")
    public OrganizationService.OrgDto create(@Valid @RequestBody CreateOrgRequest request) {
        return organizationService.create(CurrentUser.require(), new OrganizationService.CreateOrgCommand(
                request.name(), request.type(), request.description()));
    }

    @PatchMapping("/{id}/settings")
    @Operation(summary = "Cập nhật cài đặt tổ chức: múi giờ, cờ ghi hình/AI, thời hạn lưu (FR-ORG-11)")
    public OrganizationService.OrgDto updateSettings(@PathVariable long id,
                                                     @RequestBody UpdateOrgSettingsRequest request) {
        return organizationService.updateSettings(id, CurrentUser.require(),
                new OrganizationService.UpdateOrgSettingsCommand(
                        request == null ? null : request.timezone(),
                        request == null ? null : request.allowRecording(),
                        request == null ? null : request.allowAi(),
                        request == null ? null : request.recordingRetentionDays()));
    }

    @GetMapping("/mine")
    @Operation(summary = "Các tổ chức tôi thuộc về kèm vai trò của tôi")
    public List<OrganizationService.OrgDto> mine() {
        return organizationService.mine(CurrentUser.require());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Thông tin một tổ chức")
    public OrganizationService.OrgDto get(@PathVariable long id) {
        return organizationService.get(id, CurrentUser.require());
    }

    @GetMapping("/{id}/members")
    @Operation(summary = "Danh sách thành viên (quản trị viên/giáo viên tổ chức)")
    public List<OrganizationService.MemberDto> members(@PathVariable long id) {
        return organizationService.members(id, CurrentUser.require());
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Mời/thêm thành viên; trả mật khẩu tạm nếu tài khoản được tạo mới")
    public OrganizationService.MemberCreatedDto addMember(@PathVariable long id,
                                                          @Valid @RequestBody AddMemberRequest request) {
        return organizationService.addMember(id, CurrentUser.require(),
                new OrganizationService.AddMemberCommand(request.email(), request.fullName(), request.role()));
    }

    @PatchMapping("/{id}/members/{userId}/status")
    @Operation(summary = "Khóa/mở khóa/vô hiệu hóa thành viên trong tổ chức (FR-ORG-06)")
    public OrganizationService.MemberDto updateMemberStatus(@PathVariable long id, @PathVariable long userId,
                                                            @Valid @RequestBody UpdateMemberStatusRequest request) {
        return organizationService.updateMemberStatus(id, userId, CurrentUser.require(), request.status());
    }

    @GetMapping("/{id}/courses")
    @Operation(summary = "Danh sách khóa học của tổ chức")
    public List<OrganizationService.CourseDto> courses(@PathVariable long id) {
        return organizationService.courses(id, CurrentUser.require());
    }

    @PostMapping("/{id}/courses")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo khóa học thuộc tổ chức (FR-ACA-02)")
    public OrganizationService.CourseDto createCourse(@PathVariable long id,
                                                      @Valid @RequestBody CreateCourseRequest request) {
        return organizationService.createCourse(id, CurrentUser.require(),
                new OrganizationService.CreateCourseCommand(
                        request.name(), request.subject(), request.grade(), request.description()));
    }

    @PatchMapping("/courses/{courseId}")
    @Operation(summary = "Cập nhật khóa học")
    public OrganizationService.CourseDto updateCourse(@PathVariable long courseId,
                                                      @Valid @RequestBody UpdateCourseRequest request) {
        return organizationService.updateCourse(courseId, CurrentUser.require(),
                new OrganizationService.UpdateCourseCommand(
                        request.name(), request.subject(), request.grade(), request.description(),
                        request.status()));
    }
}
