package com.school.student;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StudentPreviousSchoolRepository extends JpaRepository<StudentPreviousSchool, Long> {
}