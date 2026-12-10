package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class TermService {

    private final TermRepository repository;

    @Autowired
    public TermService(TermRepository repository) {
        this.repository = repository;
    }

    public List<Term> findAll() {
        return repository.findAll();
    }

    public Optional<Term> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public Term save(Term term) {
        return repository.save(term);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
