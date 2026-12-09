package com.eduroom.backend.repository;

import com.eduroom.backend.domain.TodoTask;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TodoTaskRepository extends JpaRepository<TodoTask, Long> {

    List<TodoTask> findByTeacherIdAndDeletedAtIsNullOrderByDueAtAsc(Long teacherId);
}
