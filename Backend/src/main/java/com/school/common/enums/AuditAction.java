package com.school.common.enums;

public enum AuditAction {

    CREATED("CREATED"),
    UPDATED("UPDATED"),
    DELETED("DELETED"),
    LOGIN("LOGIN"),
    LOGOUT("LOGOUT"),
    PROMOTED("PROMOTED"),
    GRADUATED("GRADUATED"),
    ARCHIVED("ARCHIVED"),
    RESTORED("RESTORED"),
    IMPORTED("IMPORTED"),
    EXPORTED("EXPORTED"),
    ATTENDANCE_SAVED("ATTENDANCE_SAVED"),
    GRADE_SAVED("GRADE_SAVED"),
    HOMEROOM_REMARK_SAVED("HOMEROOM_REMARK_SAVED"),
    STUDENT_CREATED("STUDENT_CREATED"),
    STUDENT_UPDATED("STUDENT_UPDATED"),
    STUDENT_ARCHIVED("STUDENT_ARCHIVED"),
    STUDENTS_BULK_IMPORT("STUDENTS_BULK_IMPORT"),
    TEACHER_CREATED("TEACHER_CREATED"),
    TEACHER_UPDATED("TEACHER_UPDATED"),
    TEACHER_ARCHIVED("TEACHER_ARCHIVED"),
    TEACHERS_BULK_IMPORT("TEACHERS_BULK_IMPORT"),
    STUDENTS_GRADUATED("STUDENTS_GRADUATED"),
    STUDENTS_PROMOTED("STUDENTS_PROMOTED"),
    STUDY_MATERIAL_ADDED("STUDY_MATERIAL_ADDED"),
    ACADEMIC_YEAR_CREATED("ACADEMIC_YEAR_CREATED"),
    ACADEMIC_YEAR_ACTIVATED("ACADEMIC_YEAR_ACTIVATED"),
    GRADING_PERIOD_CREATED("GRADING_PERIOD_CREATED"),
    PERIOD_LOCKED("PERIOD_LOCKED"),
    PERIOD_UNLOCKED("PERIOD_UNLOCKED"),
    GRADING_RULES_UPDATED("GRADING_RULES_UPDATED");

    private final String value;

    AuditAction(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static AuditAction fromString(String value) {
        if (value == null || value.isBlank()) {
            return CREATED;
        }
        for (AuditAction action : values()) {
            if (action.value.equalsIgnoreCase(value.trim())) {
                return action;
            }
        }
        throw new IllegalArgumentException("Unknown audit action: " + value);
    }
}
