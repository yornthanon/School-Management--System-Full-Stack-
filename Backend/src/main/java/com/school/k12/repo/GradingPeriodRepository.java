package com.school.k12.repo;

import com.school.k12.entity.GradingPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GradingPeriodRepository extends JpaRepository<GradingPeriod, Long> {
    List<GradingPeriod> findByAcademicYearOrderByStartDateAsc(String academicYear);
    List<GradingPeriod> findAllByOrderByStartDateAsc();
}
