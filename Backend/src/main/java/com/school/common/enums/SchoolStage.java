package com.school.common.enums;

public enum SchoolStage {

    PRIMARY("PRIMARY"),
    LOWER_SECONDARY("LOWER_SECONDARY"),
    UPPER_SECONDARY("UPPER_SECONDARY");

    private final String value;

    SchoolStage(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static SchoolStage fromString(String value) {
        if (value == null || value.isBlank()) {
            return UPPER_SECONDARY;
        }
        for (SchoolStage stage : values()) {
            if (stage.value.equalsIgnoreCase(value.trim())) {
                return stage;
            }
        }
        throw new IllegalArgumentException("Unknown school stage: " + value);
    }
}
