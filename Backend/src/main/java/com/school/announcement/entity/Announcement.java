package com.school.announcement.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.AnnouncementAudience;
import com.school.common.enums.AnnouncementCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "announcements")
@Data
@EqualsAndHashCode(callSuper = true)
public class Announcement extends BaseEntity {

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AnnouncementCategory category = AnnouncementCategory.GENERAL;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AnnouncementAudience audience = AnnouncementAudience.ALL;

    @Column(name = "author_id", nullable = false)
    private Long authorId;

    @Column(name = "author_name", nullable = false)
    private String authorName;

    @Column(name = "published_date", nullable = false)
    private String publishedDate;

    @Column(nullable = false)
    private Boolean pinned = false;
}
