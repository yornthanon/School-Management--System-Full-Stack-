package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.AuditAction;
import com.school.common.enums.Role;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "audit_logs")
@Data
@EqualsAndHashCode(callSuper = true)
public class AuditLog extends BaseEntity {

    @Column(nullable = false)
    private String timestamp;

    @Column(name = "actor_id")
    private Long actorId;

    @Column(name = "actor_name", nullable = false)
    private String actorName;

    @Column(name = "actor_role", nullable = false)
    @Enumerated(EnumType.STRING)
    private Role actorRole = Role.STUDENT;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AuditAction action = AuditAction.CREATED;

    @Column(name = "entity_type", nullable = false)
    private String entityType;

    @Column(name = "entity_id", nullable = false)
    private String entityId;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String details;
}
