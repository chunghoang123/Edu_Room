package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.MaterialService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/materials")
@Tag(name = "Kho tài liệu", description = "Siêu dữ liệu học liệu (nội dung tệp lưu trữ ở giai đoạn S3)")
public class MaterialController {

    private final MaterialService materialService;

    public MaterialController(MaterialService materialService) {
        this.materialService = materialService;
    }

    public record CreateMaterialRequest(
            @NotBlank(message = "Tên tài liệu không được để trống") String name,
            String type,
            @Min(value = 0, message = "Dung lượng không hợp lệ") Long sizeBytes,
            Long classId,
            String color) {
    }

    @GetMapping
    @Operation(summary = "Danh sách tài liệu (tìm theo tên/loại: pdf|doc|video|slide|image)")
    public List<MaterialService.MaterialDto> list(
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "search", required = false) String search,
            @RequestParam(required = false) String type) {
        return materialService.list(q != null ? q : search, type);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm tài liệu mới vào kho (metadata)")
    public MaterialService.MaterialDto create(@Valid @RequestBody CreateMaterialRequest request) {
        return materialService.create(CurrentUser.require(), new MaterialService.CreateMaterialCommand(
                request.name(), request.type(), request.sizeBytes(), request.classId(), request.color()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Xóa mềm tài liệu (chủ sở hữu/quản trị)")
    public void delete(@PathVariable long id) {
        materialService.delete(id, CurrentUser.require());
    }
}
