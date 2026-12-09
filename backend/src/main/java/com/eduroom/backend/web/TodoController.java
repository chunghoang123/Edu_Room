package com.eduroom.backend.web;

import com.eduroom.backend.security.CurrentUser;
import com.eduroom.backend.service.TodoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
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
@RequestMapping("/api/todos")
@Tag(name = "Việc cần làm", description = "Danh sách việc của giáo viên trên trang Tổng quan")
public class TodoController {

    private final TodoService todoService;

    public TodoController(TodoService todoService) {
        this.todoService = todoService;
    }

    public record CreateTodoRequest(
            @NotBlank(message = "Tên việc không được để trống") String title,
            Long classId,
            String className,
            String type,
            LocalDateTime dueAt,
            String dueLabel,
            Boolean urgent) {
    }

    public record SetDoneRequest(@NotNull(message = "Thiếu trạng thái done") Boolean done) {
    }

    @GetMapping
    @Operation(summary = "Việc cần làm của tôi")
    public List<TodoService.TodoDto> list() {
        return todoService.list(CurrentUser.require());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm việc cần làm mới")
    public TodoService.TodoDto create(@Valid @RequestBody CreateTodoRequest request) {
        return todoService.create(CurrentUser.require(), new TodoService.CreateTodoCommand(
                request.title(), request.classId(), request.className(), request.type(),
                request.dueAt(), request.dueLabel(), request.urgent()));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Đánh dấu hoàn thành/chưa xong một việc")
    public TodoService.TodoDto setDone(@PathVariable long id, @Valid @RequestBody SetDoneRequest request) {
        return todoService.setDone(id, CurrentUser.require(), request.done());
    }
}
