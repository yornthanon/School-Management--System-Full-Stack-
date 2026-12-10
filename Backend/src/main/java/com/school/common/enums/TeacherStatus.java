package com.school.common.enums;

public enum TeacherStatus {

    ACTIVE("ACTIVE"),
    ON_LEAVE("ON_LEAVE"),
    INACTIVE("INACTIVE");

    private final String value;

    TeacherStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static TeacherStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return ACTIVE;
        }
        for (TeacherStatus status : values()) {
            if (status.value.equalsIgnoreCase(value.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown teacher status: " + value);
    }
}
