package com.eduroom.backend.repository;

import com.eduroom.backend.domain.SchoolClass;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SchoolClassRepository extends JpaRepository<SchoolClass, Long> {

    List<SchoolClass> findByDeletedAtIsNullOrderByIdAsc();

    Optional<SchoolClass> findByIdAndDeletedAtIsNull(Long id);

    @Query("""
            select c from SchoolClass c
            where c.deletedAt is null
              and (:status is null or c.status = :status)
              and (:q = '' or lower(c.title) like lower(concat('%', :q, '%'))
                   or lower(c.subject) like lower(concat('%', :q, '%'))
                   or lower(c.grade) like lower(concat('%', :q, '%'))
                   or lower(c.teacher.fullName) like lower(concat('%', :q, '%')))
            order by c.id asc
            """)
    List<SchoolClass> search(@Param("status") SchoolClass.ClassStatus status, @Param("q") String q);
}
