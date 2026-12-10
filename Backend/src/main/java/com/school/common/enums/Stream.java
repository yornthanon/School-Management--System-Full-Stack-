package com.school.common.enums;

public enum Stream {

    GENERAL("GENERAL"),
    SCIENCE("SCIENCE"),
    SOCIAL_SCIENCE("SOCIAL_SCIENCE"),
    ARTS("ARTS"),
    BUSINESS("BUSINESS");

    private final String value;

    Stream(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static Stream fromString(String value) {
        if (value == null || value.isBlank()) {
            return GENERAL;
        }
        for (Stream stream : values()) {
            if (stream.value.equalsIgnoreCase(value.trim())) {
                return stream;
            }
        }
        throw new IllegalArgumentException("Unknown stream: " + value);
    }
}
