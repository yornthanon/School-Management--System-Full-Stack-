package com.school.k12.impl;

import com.school.k12.entity.HomeroomRemark;
import com.school.k12.repo.HomeroomRemarkRepository;
import com.school.k12.service.HomeroomRemarkService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class HomeroomRemarkServiceImpl implements HomeroomRemarkService {

    private final HomeroomRemarkRepository repository;

    @Override
    public List<HomeroomRemark> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<HomeroomRemark> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public HomeroomRemark save(HomeroomRemark homeroomRemark) {
        return repository.save(homeroomRemark);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
