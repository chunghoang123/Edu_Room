package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.ClassService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/classes")
@Tag(name = "Lớp học", description = "Quản lý lớp học và ghi danh học sinh")
public class ClassController {

    private final ClassService classService;

    public ClassController(ClassService classService) {
        this.classService = classService;
    }

    public record CreateClassRequest(
            @NotBlank(message = "Tên lớp không được để trống") String title,
            @NotBlank(message = "Môn học không được để trống") String subject,
            @NotBlank(message = "Lớp không được để trống") String grade,
            @NotBlank(message = "Giờ học không được để trống") String time,
            String schedule,
            @Min(value = 1, message = "Sĩ số tối đa phải lớn hơn 0") @Max(500) Integer capacity) {
    }

    public record UpdateClassRequest(
            String title, String subject, String grade, String time, String schedule,
            @Min(value = 1, message = "Sĩ số tối đa phải lớn hơn 0") @Max(500) Integer capacity,
            @Min(0) @Max(100) Integer progress,
            String status) {
    }

    public record EnrollRequest(@NotNull(message = "Thiếu studentId") Long studentId) {
    }

    @GetMapping
    @Operation(summary = "Danh sách lớp học (lọc theo trạng thái/từ khóa)")
    public List<ClassService.ClassDto> list(
            @RequestParam(required = false) String status,
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "search", required = false) String search) {
        return classService.list(status, q != null ? q : search);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Chi tiết một lớp học")
    public ClassService.ClassDto get(@PathVariable long id) {
        return classService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo lớp học mới (giáo viên/quản trị)")
    public ClassService.ClassDto create(@Valid @RequestBody CreateClassRequest request) {
        return classService.create(CurrentUser.require(), new ClassService.CreateClassCommand(
                request.title(), request.subject(), request.grade(), request.time(),
                request.schedule(), request.capacity()));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Cập nhật lớp học (giáo viên của lớp/quản trị)")
    public ClassService.ClassDto update(@PathVariable long id, @Valid @RequestBody UpdateClassRequest request) {
        return classService.update(id, CurrentUser.require(), new ClassService.UpdateClassCommand(
                request.title(), request.subject(), request.grade(), request.time(), request.schedule(),
                request.capacity(), request.progress(), request.status()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Xóa mềm lớp học")
    public void delete(@PathVariable long id) {
        classService.delete(id, CurrentUser.require());
    }

    @PostMapping("/{id}/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Ghi danh một học sinh vào lớp")
    public ClassService.StudentDto enroll(@PathVariable long id, @Valid @RequestBody EnrollRequest request) {
        return classService.enroll(id, CurrentUser.require(), request.studentId());
    }

    @DeleteMapping("/{id}/enrollments/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Rút một học sinh khỏi lớp")
    public void unenroll(@PathVariable long id, @PathVariable long studentId) {
        classService.unenroll(id, CurrentUser.require(), studentId);
    }

    @GetMapping("/{id}/students")
    @Operation(summary = "Danh sách học sinh của lớp")
    public List<ClassService.StudentDto> students(@PathVariable long id) {
        return classService.students(id);
    }
}
