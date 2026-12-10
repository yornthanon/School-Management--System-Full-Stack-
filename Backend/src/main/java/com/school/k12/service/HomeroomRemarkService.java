package com.school.k12.service;

import com.school.k12.entity.HomeroomRemark;

import java.util.List;
import java.util.Optional;

public interface HomeroomRemarkService {

    List<HomeroomRemark> findAll();

    Optional<HomeroomRemark> findById(Long id);

    HomeroomRemark save(HomeroomRemark homeroomRemark);

    void deleteById(Long id);
}
