package com.school.common.enums;

public enum ConductRating {

    EXCELLENT("EXCELLENT"),
    GOOD("GOOD"),
    SATISFACTORY("SATISFACTORY"),
    NEEDS_IMPROVEMENT("NEEDS_IMPROVEMENT");

    private final String value;

    ConductRating(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static ConductRating fromString(String value) {
        if (value == null || value.isBlank()) {
            return GOOD;
        }
        for (ConductRating rating : values()) {
            if (rating.value.equalsIgnoreCase(value.trim())) {
                return rating;
            }
        }
        throw new IllegalArgumentException("Unknown conduct rating: " + value);
    }
}
