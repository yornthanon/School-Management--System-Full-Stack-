package com.school.grade.impl;

import com.school.grade.entity.ReportCard;
import com.school.grade.repo.ReportCardRepository;
import com.school.grade.service.ReportCardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ReportCardServiceImpl implements ReportCardService {

    private final ReportCardRepository repository;

    @Override
    public List<ReportCard> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<ReportCard> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public ReportCard save(ReportCard reportCard) {
        return repository.save(reportCard);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
