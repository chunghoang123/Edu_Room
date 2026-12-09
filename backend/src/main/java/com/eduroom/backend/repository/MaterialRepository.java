package com.eduroom.backend.repository;

import com.eduroom.backend.domain.Material;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaterialRepository extends JpaRepository<Material, Long> {

    Optional<Material> findByIdAndDeletedAtIsNull(Long id);

    @Query("""
            select m from Material m
            where m.deletedAt is null
              and (:type is null or m.type = :type)
              and (:q = '' or lower(m.name) like lower(concat('%', :q, '%')))
            order by m.updatedAt desc
            """)
    List<Material> search(@Param("q") String q, @Param("type") Material.MaterialType type);
}
