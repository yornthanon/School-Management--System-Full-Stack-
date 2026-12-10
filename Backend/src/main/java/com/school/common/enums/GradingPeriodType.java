package com.school.common.enums;

public enum GradingPeriodType {

    MONTHLY("MONTHLY"),
    SEMESTER_1("SEMESTER_1"),
    SEMESTER_2("SEMESTER_2"),
    ANNUAL("ANNUAL"),
    QUARTER("QUARTER");

    private final String value;

    GradingPeriodType(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static GradingPeriodType fromString(String value) {
        if (value == null || value.isBlank()) {
            return MONTHLY;
        }
        for (GradingPeriodType type : values()) {
            if (type.value.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown grading period type: " + value);
    }
}
