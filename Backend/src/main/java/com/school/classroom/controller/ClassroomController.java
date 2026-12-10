package com.school.classroom.controller;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroom.service.ClassroomService;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.exceptions.ResourceNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

@RestController
@RequestMapping({"/api/classrooms", "/api/admin/classrooms"})
public class ClassroomController {

    private final ClassroomService classroomService;
    private final ClassroomRepository classroomRepository;

    public ClassroomController(ClassroomService classroomService, ClassroomRepository classroomRepository) {
        this.classroomService = classroomService;
        this.classroomRepository = classroomRepository;
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String grade,
            @RequestParam(required = false) String year,
            @RequestParam(required = false) String educationLevel
    ) {
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";
        String cleanGrade = grade != null ? grade.trim() : "";
        String cleanYear = year != null ? year.trim() : "";
        String cleanLevel = educationLevel != null ? educationLevel.trim().toUpperCase() : "";

        List<Map<String, Object>> filtered = classroomService.findAll().stream()
                .filter(c -> cleanGrade.isEmpty() || cleanGrade.equals(c.getGrade()))
                .filter(c -> cleanYear.isEmpty() || cleanYear.equals(c.getAcademicYear()))
                .map(classroomService::enrich)
                .filter(dto -> cleanLevel.isEmpty()
                        || cleanLevel.equalsIgnoreCase(String.valueOf(dto.get("educationLevel"))))
                .filter(dto -> cleanSearch.isEmpty()
                        || String.valueOf(dto.get("name")).toLowerCase().contains(cleanSearch)
                        || String.valueOf(dto.get("roomNumber")).toLowerCase().contains(cleanSearch)
                        || String.valueOf(dto.get("homeroomTeacherName")).toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "name", m -> String.valueOf(m.get("name")),
                        "grade", m -> String.valueOf(m.get("grade")),
                        "academicYear", m -> String.valueOf(m.get("academicYear")),
                        "capacity", m -> (Integer) m.get("capacity"),
                        "studentCount", m -> (Long) m.get("studentCount")
                )
        ));
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", classroomService.count()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        return classroomService.findById(id)
                .map(classroomService::enrich)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> create(@RequestBody Classroom classroom) {
        Classroom created = classroomService.create(classroom);
        return ResponseEntity.status(HttpStatus.CREATED).body(classroomService.enrich(created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> update(@PathVariable Long id, @RequestBody Classroom classroom) {
        return ResponseEntity.ok(classroomService.enrich(classroomService.update(id, classroom)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        classroomService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Classroom deleted"));
    }

    @PostMapping("/{id}/image")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> uploadImage(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        classroomRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Classroom not found: " + id));

        String uploadDir = "uploads/classrooms";
        Path uploadPath = Paths.get(uploadDir);
        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
        }

        String filename = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
        Path filePath = uploadPath.resolve(filename);
        Files.copy(file.getInputStream(), filePath);

        String imageUrl = "/uploads/classrooms/" + filename;

        Classroom classroom = classroomRepository.findById(id).orElseThrow();
        classroom.setImageUrl(imageUrl);
        classroomRepository.save(classroom);

        return ResponseEntity.ok(Map.of("imageUrl", imageUrl));
    }
}
