package com.school.k12.repo;

import com.school.k12.entity.AcademicYear;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AcademicYearRepository extends JpaRepository<AcademicYear, Long> {
    Optional<AcademicYear> findFirstByActiveTrue();
    boolean existsByNameIgnoreCase(String name);
}
