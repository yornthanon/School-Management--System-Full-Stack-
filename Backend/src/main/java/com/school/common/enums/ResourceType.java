package com.school.common.enums;

public enum ResourceType {

    PDF("PDF"),
    LINK("LINK"),
    DOCUMENT("DOCUMENT"),
    IMAGE("IMAGE"),
    VIDEO("VIDEO");

    private final String value;

    ResourceType(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static ResourceType fromString(String value) {
        if (value == null || value.isBlank()) {
            return LINK;
        }
        for (ResourceType type : values()) {
            if (type.value.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown resource type: " + value);
    }
}
