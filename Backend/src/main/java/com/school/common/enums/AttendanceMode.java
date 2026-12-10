package com.school.common.enums;

public enum AttendanceMode {

    DAILY("DAILY"),
    PER_PERIOD("PER_PERIOD");

    private final String value;

    AttendanceMode(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static AttendanceMode fromString(String value) {
        if (value == null || value.isBlank()) {
            return DAILY;
        }
        for (AttendanceMode mode : values()) {
            if (mode.value.equalsIgnoreCase(value.trim())) {
                return mode;
            }
        }
        throw new IllegalArgumentException("Unknown attendance mode: " + value);
    }
}
