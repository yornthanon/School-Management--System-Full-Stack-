package com.school.common.enums;

public enum FileEntityType {

    STUDENT("STUDENT"),
    TEACHER("TEACHER"),
    CLASSROOM("CLASSROOM"),
    SUBJECT("SUBJECT"),
    ASSIGNMENT("ASSIGNMENT"),
    ANNOUNCEMENT("ANNOUNCEMENT");

    private final String value;

    FileEntityType(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static FileEntityType fromString(String value) {
        if (value == null || value.isBlank()) {
            return STUDENT;
        }
        for (FileEntityType type : values()) {
            if (type.value.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown file entity type: " + value);
    }
}
