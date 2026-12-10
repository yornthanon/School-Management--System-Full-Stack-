package com.school.announcement.controller;

import com.school.announcement.entity.Announcement;
import com.school.announcement.repo.AnnouncementRepository;
import com.school.common.CurrentUser;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.enums.AnnouncementAudience;
import com.school.common.enums.AnnouncementCategory;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {

    private final AnnouncementRepository announcementRepository;
    private final UserRepository userRepository;

    public AnnouncementController(
            AnnouncementRepository announcementRepository,
            UserRepository userRepository
    ) {
        this.announcementRepository = announcementRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", announcementRepository.count()));
    }

    @GetMapping("/recent")
    public ResponseEntity<List<Announcement>> recent() {
        return ResponseEntity.ok(announcementRepository.findTop5ByOrderByPublishedDateDesc());
    }

    @GetMapping
    public ResponseEntity<PageResponse<Announcement>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String keyword
    ) {
        String cleanKeyword = keyword != null ? keyword.trim().toLowerCase() : "";
        List<Announcement> filtered = announcementRepository.findAll().stream()
                .filter(a -> cleanKeyword.isEmpty()
                        || a.getTitle().toLowerCase().contains(cleanKeyword)
                        || a.getContent().toLowerCase().contains(cleanKeyword)
                        || (a.getCategory() != null && a.getCategory().getValue().toLowerCase().contains(cleanKeyword)))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort != null ? sort : "publishedDate,desc",
                Map.<String, Function<Announcement, Comparable<?>>>of(
                        "id", Announcement::getId,
                        "title", Announcement::getTitle,
                        "category", Announcement::getCategory,
                        "publishedDate", Announcement::getPublishedDate
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Announcement> findById(@PathVariable Long id) {
        return announcementRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @Transactional
    public ResponseEntity<Announcement> create(@RequestBody AnnouncementPayload payload) {
        if (payload.getTitle() == null || payload.getTitle().isBlank()) {
            throw new IllegalArgumentException("Title is required");
        }
        if (payload.getContent() == null || payload.getContent().isBlank()) {
            throw new IllegalArgumentException("Content is required");
        }
        User author = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        Announcement ann = new Announcement();
        ann.setTitle(payload.getTitle().trim());
        ann.setContent(payload.getContent().trim());
        ann.setCategory(AnnouncementCategory.fromString(payload.getCategory() != null && !payload.getCategory().isBlank()
                ? payload.getCategory().trim()
                : "GENERAL"));
        ann.setAudience(AnnouncementAudience.fromString(payload.getAudience() != null && !payload.getAudience().isBlank()
                ? payload.getAudience().trim()
                : "ALL"));
        ann.setAuthorId(author.getId());
        ann.setAuthorName(author.getFullName() != null ? author.getFullName() : author.getUsername());
        ann.setPublishedDate(LocalDate.now().toString());
        ann.setPinned(Boolean.TRUE.equals(payload.getPinned()));
        return ResponseEntity.status(HttpStatus.CREATED).body(announcementRepository.save(ann));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @Transactional
    public ResponseEntity<Announcement> update(
            @PathVariable Long id,
            @RequestBody AnnouncementPayload payload
    ) {
        Announcement ann = announcementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Announcement not found"));
        if (payload.getTitle() != null && !payload.getTitle().isBlank()) {
            ann.setTitle(payload.getTitle().trim());
        }
        if (payload.getContent() != null && !payload.getContent().isBlank()) {
            ann.setContent(payload.getContent().trim());
        }
        if (payload.getCategory() != null && !payload.getCategory().isBlank()) {
            ann.setCategory(AnnouncementCategory.fromString(payload.getCategory().trim()));
        }
        if (payload.getAudience() != null && !payload.getAudience().isBlank()) {
            ann.setAudience(AnnouncementAudience.fromString(payload.getAudience().trim()));
        }
        if (payload.getPinned() != null) {
            ann.setPinned(payload.getPinned());
        }
        return ResponseEntity.ok(announcementRepository.save(ann));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @Transactional
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        if (!announcementRepository.existsById(id)) {
            throw new ResourceNotFoundException("Announcement not found");
        }
        announcementRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Announcement deleted"));
    }

    @Data
    public static class AnnouncementPayload {
        private String title;
        private String content;
        private String category;
        private String audience;
        private Boolean pinned;
    }
}
