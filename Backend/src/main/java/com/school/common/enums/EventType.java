package com.school.common.enums;

public enum EventType {

    ENROLLMENT("ENROLLMENT"),
    TRANSFER("TRANSFER"),
    PROMOTION("PROMOTION"),
    GRADUATION("GRADUATION"),
    WITHDRAWAL("WITHDRAWAL");

    private final String value;

    EventType(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static EventType fromString(String value) {
        if (value == null || value.isBlank()) {
            return ENROLLMENT;
        }
        for (EventType type : values()) {
            if (type.value.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown event type: " + value);
    }
}
