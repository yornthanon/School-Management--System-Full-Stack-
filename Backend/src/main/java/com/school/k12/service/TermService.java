package com.school.k12.service;

import com.school.k12.entity.Term;

import java.util.List;
import java.util.Optional;

public interface TermService {

    List<Term> findAll();

    Optional<Term> findById(Long id);

    Term save(Term term);

    void deleteById(Long id);
}
