package com.school.common.enums;

public enum AttendanceStatus {

    PRESENT("PRESENT"),
    ABSENT("ABSENT"),
    LATE("LATE"),
    EXCUSED("EXCUSED");

    private final String value;

    AttendanceStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static AttendanceStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return PRESENT;
        }
        for (AttendanceStatus status : values()) {
            if (status.value.equalsIgnoreCase(value.trim())) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown attendance status: " + value);
    }
}
