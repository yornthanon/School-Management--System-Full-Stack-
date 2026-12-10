package com.school.classroom;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ClassroomRepository extends JpaRepository<Classroom, Long> {
    boolean existsByNameIgnoreCaseAndAcademicYear(String name, String academicYear);
    Optional<Classroom> findByNameIgnoreCaseAndAcademicYear(String name, String academicYear);
}
