package com.school.grade;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class ReportCardService {

    private final ReportCardRepository repository;

    @Autowired
    public ReportCardService(ReportCardRepository repository) {
        this.repository = repository;
    }

    public List<ReportCard> findAll() {
        return repository.findAll();
    }

    public Optional<ReportCard> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public ReportCard save(ReportCard reportCard) {
        return repository.save(reportCard);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
