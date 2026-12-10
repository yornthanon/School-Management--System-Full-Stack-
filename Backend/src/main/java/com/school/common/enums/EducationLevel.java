package com.school.common.enums;

public enum EducationLevel {

    PRIMARY("PRIMARY"),
    LOWER_SECONDARY("LOWER_SECONDARY"),
    UPPER_SECONDARY("UPPER_SECONDARY"),
    ALL("ALL");

    private final String value;

    EducationLevel(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static EducationLevel fromString(String value) {
        if (value == null || value.isBlank()) {
            return UPPER_SECONDARY;
        }
        for (EducationLevel level : values()) {
            if (level.value.equalsIgnoreCase(value.trim())) {
                return level;
            }
        }
        throw new IllegalArgumentException("Unknown education level: " + value);
    }
}
