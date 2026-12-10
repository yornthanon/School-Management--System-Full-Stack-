package com.school.file.controller;

import com.school.file.entity.FileUpload;
import com.school.file.service.FileUploadService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/files")
public class FileUploadController {

    private final FileUploadService service;

    @Autowired
    public FileUploadController(FileUploadService service) {
        this.service = service;
    }

    @PostMapping("/upload")
    public Map<String, Object> uploadFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam("entityType") String entityType,
            @RequestParam("entityId") Long entityId,
            @RequestParam(value = "uploadedBy", required = false) Long uploadedBy
    ) throws IOException {
        FileUpload uploaded = service.storeFile(file, entityType, entityId, uploadedBy);
        return Map.of(
                "id", uploaded.getId(),
                "originalFilename", uploaded.getOriginalFilename(),
                "storedFilename", uploaded.getStoredFilename(),
                "contentType", uploaded.getContentType(),
                "fileSize", uploaded.getFileSize(),
                "entityType", uploaded.getEntityType(),
                "entityId", uploaded.getEntityId()
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<FileUpload> findById(@PathVariable Long id) {
        Optional<FileUpload> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/entity/{entityType}/{entityId}")
    public List<FileUpload> findByEntity(@PathVariable String entityType, @PathVariable Long entityId) {
        return service.findByEntityTypeAndEntityId(entityType, entityId);
    }

    @GetMapping("/download/{fileName}")
    public ResponseEntity<Resource> downloadFile(@PathVariable String fileName) throws IOException {
        Resource resource = service.loadFileAsResource(fileName);
        String contentType = "application/octet-stream";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    @GetMapping
    public List<FileUpload> findAll() {
        return service.findAll();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
