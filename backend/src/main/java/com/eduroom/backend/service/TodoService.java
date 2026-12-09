package com.eduroom.backend.service;

import com.eduroom.backend.common.ApiException;
import com.eduroom.backend.common.TimeFormatter;
import com.eduroom.backend.domain.SchoolClass;
import com.eduroom.backend.domain.TodoTask;
import com.eduroom.backend.domain.User;
import com.eduroom.backend.repository.SchoolClassRepository;
import com.eduroom.backend.repository.TodoTaskRepository;
import com.eduroom.backend.security.AppUserPrincipal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Việc cần làm của giáo viên. Hoàn thành/mở lại một việc sẽ cập nhật bộ đếm
 * việc cần làm trên thẻ lớp (todoCount) cho đồng bộ với giao diện.
 */
@Service
@Transactional
public class TodoService {

    private final TodoTaskRepository taskRepository;
    private final SchoolClassRepository classRepository;
    private final ClassService classService;
    private final AuditService auditService;

    public TodoService(TodoTaskRepository taskRepository,
                       SchoolClassRepository classRepository,
                       ClassService classService,
                       AuditService auditService) {
        this.taskRepository = taskRepository;
        this.classRepository = classRepository;
        this.classService = classService;
        this.auditService = auditService;
    }

    public record TodoDto(String id, String title, String className, String due, String type,
                          boolean done, boolean urgent) {
    }

    public record CreateTodoCommand(String title, Long classId, String className, String type,
                                    LocalDateTime dueAt, String dueLabel, Boolean urgent) {
    }

    @Transactional(readOnly = true)
    public List<TodoDto> list(AppUserPrincipal me) {
        return taskRepository.findByTeacherIdAndDeletedAtIsNullOrderByDueAtAsc(me.userId()).stream()
                .map(this::toDto)
                .toList();
    }

    public TodoDto create(AppUserPrincipal me, CreateTodoCommand command) {
        classService.requireTeacherOrAdmin(me);
        User teacher = classService.loadUser(me.userId());
        TodoTask task = new TodoTask();
        task.setTeacher(teacher);
        task.setTitle(command.title().trim());
        task.setType(parseType(command.type()));
        task.setDueAt(command.dueAt());
        task.setUrgent(Boolean.TRUE.equals(command.urgent()));
        task.setDone(false);

        SchoolClass schoolClass = command.classId() == null ? null : classService.loadActive(command.classId());
        task.setSchoolClass(schoolClass);
        if (!isBlank(command.className())) {
            task.setClassName(command.className().trim());
        } else if (schoolClass != null) {
            task.setClassName(schoolClass.getSubject() + " " + schoolClass.getGrade().replace("Lớp ", "").trim());
        }
        task.setDueLabel(!isBlank(command.dueLabel()) ? command.dueLabel().trim()
                : command.dueAt() == null ? "" : TimeFormatter.dueLabel(command.dueAt(), false));
        taskRepository.save(task);

        if (schoolClass != null) {
            schoolClass.setTodoCount(schoolClass.getTodoCount() + 1);
            classRepository.save(schoolClass);
        }
        auditService.log(teacher, "TASK_CREATED", "Task", task.getId(), task.getTitle());
        return toDto(task);
    }

    public TodoDto setDone(long taskId, AppUserPrincipal me, boolean done) {
        TodoTask task = taskRepository.findById(taskId)
                .filter(t -> !t.isDeleted())
                .orElseThrow(() -> ApiException.notFound("Việc cần làm", taskId));
        if (!me.isAdmin() && !task.getTeacher().getId().equals(me.userId())) {
            throw ApiException.forbidden("Việc này thuộc về giáo viên khác");
        }
        if (task.isDone() != done) {
            task.setDone(done);
            taskRepository.save(task);
            if (task.getSchoolClass() != null) {
                SchoolClass schoolClass = task.getSchoolClass();
                schoolClass.setTodoCount(done
                        ? Math.max(0, schoolClass.getTodoCount() - 1)
                        : schoolClass.getTodoCount() + 1);
                classRepository.save(schoolClass);
            }
        }
        return toDto(task);
    }

    @Transactional(readOnly = true)
    public TodoDto toDto(TodoTask task) {
        String due = !isBlank(task.getDueLabel()) ? task.getDueLabel()
                : task.getDueAt() == null ? "" : TimeFormatter.dueLabel(task.getDueAt(), false);
        return new TodoDto(
                String.valueOf(task.getId()),
                task.getTitle(),
                task.getClassName(),
                due,
                task.getType().name().toLowerCase(Locale.ROOT),
                task.isDone(),
                task.isUrgent());
    }

    private TodoTask.TaskType parseType(String type) {
        if (isBlank(type)) {
            return TodoTask.TaskType.PLANNING;
        }
        try {
            return TodoTask.TaskType.valueOf(type.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_TYPE", "Loại việc cần làm không hợp lệ: " + type);
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
