package com.school.file.impl;

import com.school.file.entity.FileUpload;
import com.school.file.repo.FileUploadRepository;
import com.school.file.service.FileUploadService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class FileUploadServiceImpl implements FileUploadService {

    private final Path fileStorageLocation;
    private final FileUploadRepository repository;

    @Autowired
    public FileUploadServiceImpl(FileUploadRepository repository) throws IOException {
        this.repository = repository;
        this.fileStorageLocation = Paths.get("uploads").toAbsolutePath().normalize();
        Files.createDirectories(this.fileStorageLocation);
    }

    @Override
    public FileUpload storeFile(MultipartFile file, String entityType, Long entityId, Long uploadedBy) throws IOException {
        String fileName = StringUtils.cleanPath(file.getOriginalFilename());
        String storedFileName = UUID.randomUUID().toString() + "_" + fileName;
        Path targetLocation = this.fileStorageLocation.resolve(storedFileName);
        Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

        FileUpload fileUpload = new FileUpload();
        fileUpload.setOriginalFilename(fileName);
        fileUpload.setStoredFilename(storedFileName);
        fileUpload.setContentType(file.getContentType());
        fileUpload.setFileSize(file.getSize());
        fileUpload.setFilePath(targetLocation.toString());
        fileUpload.setEntityType(entityType);
        fileUpload.setEntityId(entityId);
        fileUpload.setUploadedBy(uploadedBy);
        fileUpload.setIsActive(true);
        return repository.save(fileUpload);
    }

    @Override
    public Optional<FileUpload> findById(Long id) {
        return repository.findById(id);
    }

    @Override
    public List<FileUpload> findByEntityTypeAndEntityId(String entityType, Long entityId) {
        return repository.findByEntityTypeAndEntityId(entityType, entityId);
    }

    @Override
    public List<FileUpload> findAll() {
        return repository.findAll();
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }

    @Override
    public Resource loadFileAsResource(String fileName) throws MalformedURLException {
        Path filePath = this.fileStorageLocation.resolve(fileName).normalize();
        Resource resource = new UrlResource(filePath.toUri());
        if (resource.exists()) {
            return resource;
        } else {
            throw new RuntimeException("File not found: " + fileName);
        }
    }
}
