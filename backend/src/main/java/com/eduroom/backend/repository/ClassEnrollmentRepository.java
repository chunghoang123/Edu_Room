package com.eduroom.backend.repository;

import com.eduroom.backend.domain.ClassEnrollment;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassEnrollmentRepository extends JpaRepository<ClassEnrollment, Long> {

    long countBySchoolClassId(Long classId);

    List<ClassEnrollment> findBySchoolClassIdOrderByIdAsc(Long classId);

    boolean existsBySchoolClassIdAndStudentId(Long classId, Long studentId);

    Optional<ClassEnrollment> findBySchoolClassIdAndStudentId(Long classId, Long studentId);

    void deleteBySchoolClassIdAndStudentId(Long classId, Long studentId);
}
