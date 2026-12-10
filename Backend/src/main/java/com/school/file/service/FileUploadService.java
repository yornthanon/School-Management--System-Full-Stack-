package com.school.file.service;

import com.school.file.entity.FileUpload;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

public interface FileUploadService {

    FileUpload storeFile(MultipartFile file, String entityType, Long entityId, Long uploadedBy) throws IOException;

    Optional<FileUpload> findById(Long id);

    List<FileUpload> findByEntityTypeAndEntityId(String entityType, Long entityId);

    List<FileUpload> findAll();

    void deleteById(Long id);

    Resource loadFileAsResource(String fileName) throws IOException;
}
