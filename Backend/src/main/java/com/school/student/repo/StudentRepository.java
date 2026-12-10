package com.school.student.repo;

import com.school.student.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByUserId(Long userId);
    Optional<Student> findByUsername(String username);
    Optional<Student> findByEmail(String email);
    boolean existsByEmail(String email);
    boolean existsByUsername(String username);
}
