package com.school.grade.service;

import com.school.grade.entity.ReportCard;

import java.util.List;
import java.util.Optional;

public interface ReportCardService {

    List<ReportCard> findAll();

    Optional<ReportCard> findById(Long id);

    ReportCard save(ReportCard reportCard);

    void deleteById(Long id);
}
