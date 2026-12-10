package com.school.common.enums;

public enum ExamType {

    QUIZ("QUIZ"),
    MIDTERM("MIDTERM"),
    FINAL("FINAL"),
    ASSIGNMENT("ASSIGNMENT"),
    PRACTICAL("PRACTICAL");

    private final String value;

    ExamType(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static ExamType fromString(String value) {
        if (value == null || value.isBlank()) {
            return QUIZ;
        }
        for (ExamType type : values()) {
            if (type.value.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown exam type: " + value);
    }
}
