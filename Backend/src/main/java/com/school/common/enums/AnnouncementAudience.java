package com.school.common.enums;

public enum AnnouncementAudience {

    ALL("ALL"),
    STUDENTS("STUDENTS"),
    TEACHERS("TEACHERS"),
    PARENTS("PARENTS"),
    STAFF("STAFF");

    private final String value;

    AnnouncementAudience(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static AnnouncementAudience fromString(String value) {
        if (value == null || value.isBlank()) {
            return ALL;
        }
        for (AnnouncementAudience audience : values()) {
            if (audience.value.equalsIgnoreCase(value.trim())) {
                return audience;
            }
        }
        throw new IllegalArgumentException("Unknown announcement audience: " + value);
    }
}
