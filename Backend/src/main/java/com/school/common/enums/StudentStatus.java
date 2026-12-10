package com.school.common.enums;

public enum StudentStatus {

    ACTIVE("ACTIVE"),
    INACTIVE("INACTIVE"),
    SUSPENDED("SUSPENDED"),
    TRANSFERRED("TRANSFERRED"),
    DROPPED("DROPPED"),
    GRADUATED("GRADUATED");

    private final String value;

    StudentStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static StudentStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return ACTIVE;
        }
        for (StudentStatus status : values()) {
            if (status.value.equalsIgnoreCase(value.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown student status: " + value);
    }
}
