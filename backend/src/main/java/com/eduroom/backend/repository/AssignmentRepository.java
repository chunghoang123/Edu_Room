package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Assignment;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {

    List<Assignment> findByDeletedAtIsNullOrderByDueAtAsc();

    Optional<Assignment> findByIdAndDeletedAtIsNull(Long id);

    @Query("""
            select a from Assignment a
            where a.deletedAt is null
              and (:q = '' or lower(a.title) like lower(concat('%', :q, '%'))
                   or lower(a.type) like lower(concat('%', :q, '%'))
                   or lower(a.schoolClass.grade) like lower(concat('%', :q, '%')))
            order by a.dueAt asc
            """)
    List<Assignment> search(@Param("q") String q);
}
