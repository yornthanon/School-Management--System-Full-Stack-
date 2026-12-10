package com.school.k12;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface GradingRuleRepository extends JpaRepository<GradingRule, Long> {
}
