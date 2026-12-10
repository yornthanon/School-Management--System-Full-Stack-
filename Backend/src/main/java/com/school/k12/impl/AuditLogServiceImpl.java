package com.school.k12.impl;

import com.school.k12.entity.AuditLog;
import com.school.k12.repo.AuditLogRepository;
import com.school.k12.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AuditLogServiceImpl implements AuditLogService {

    private final AuditLogRepository repository;

    @Override
    public List<AuditLog> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<AuditLog> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public AuditLog save(AuditLog auditLog) {
        return repository.save(auditLog);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
