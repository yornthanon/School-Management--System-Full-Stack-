package com.school.common.enums;

public enum EnrollmentStatus {

    ENROLLED("ENROLLED"),
    ACTIVE("ACTIVE"),
    COMPLETED("COMPLETED"),
    WITHDRAWN("WITHDRAWN"),
    SUSPENDED("SUSPENDED"),
    GRADUATED("GRADUATED");

    private final String value;

    EnrollmentStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static EnrollmentStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return ENROLLED;
        }
        for (EnrollmentStatus status : values()) {
            if (status.value.equalsIgnoreCase(value.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown enrollment status: " + value);
    }
}
