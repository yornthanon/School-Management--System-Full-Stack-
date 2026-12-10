package com.school.k12.service;

import com.school.k12.entity.AuditLog;

import java.util.List;
import java.util.Optional;

public interface AuditLogService {

    List<AuditLog> findAll();

    Optional<AuditLog> findById(Long id);

    AuditLog save(AuditLog auditLog);

    void deleteById(Long id);
}
