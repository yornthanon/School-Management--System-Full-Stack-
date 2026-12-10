package com.school.common.enums;

public enum CourseScheduleStatus {

    ACTIVE("ACTIVE"),
    INACTIVE("INACTIVE"),
    CANCELLED("CANCELLED");

    private final String value;

    CourseScheduleStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static CourseScheduleStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return ACTIVE;
        }
        for (CourseScheduleStatus status : values()) {
            if (status.value.equalsIgnoreCase(value.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown course schedule status: " + value);
    }
}
