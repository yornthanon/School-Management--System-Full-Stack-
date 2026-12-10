package com.school.common.enums;

public enum CompetencyRating {

    EXCEEDING("EXCEEDING"),
    MEETING("MEETING"),
    DEVELOPING("DEVELOPING"),
    BEGINNING("BEGINNING");

    private final String value;

    CompetencyRating(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static CompetencyRating fromString(String value) {
        if (value == null || value.isBlank()) {
            return MEETING;
        }
        for (CompetencyRating rating : values()) {
            if (rating.value.equalsIgnoreCase(value.trim())) {
                return rating;
            }
        }
        throw new IllegalArgumentException("Unknown competency rating: " + value);
    }
}
