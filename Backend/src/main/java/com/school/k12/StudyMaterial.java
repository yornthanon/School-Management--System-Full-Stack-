package com.school.k12;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "study_materials")
@Data
@EqualsAndHashCode(callSuper = true)
public class StudyMaterial extends BaseEntity {

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "subject_id")
    private Long subjectId;

    @Column(name = "teacher_id")
    private Long teacherId;

    @Column(name = "teacher_name", nullable = false)
    private String teacherName;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description = "";

    @Column(name = "resource_type", nullable = false)
    private String resourceType = "PDF";

    @Column(name = "resource_url", columnDefinition = "TEXT", nullable = false)
    private String resourceUrl;

    @Column(name = "published_date", nullable = false)
    private String publishedDate;
}
