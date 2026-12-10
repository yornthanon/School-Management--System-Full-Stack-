package com.school.k12.impl;

import com.school.k12.entity.Term;
import com.school.k12.repo.TermRepository;
import com.school.k12.service.TermService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class TermServiceImpl implements TermService {

    private final TermRepository repository;

    @Override
    public List<Term> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<Term> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public Term save(Term term) {
        return repository.save(term);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
