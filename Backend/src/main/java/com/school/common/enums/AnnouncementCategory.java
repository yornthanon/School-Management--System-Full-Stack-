package com.school.common.enums;

public enum AnnouncementCategory {

    GENERAL("GENERAL"),
    ACADEMIC("ACADEMIC"),
    EVENT("EVENT"),
    HOLIDAY("HOLIDAY"),
    EMERGENCY("EMERGENCY");

    private final String value;

    AnnouncementCategory(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static AnnouncementCategory fromString(String value) {
        if (value == null || value.isBlank()) {
            return GENERAL;
        }
        for (AnnouncementCategory category : values()) {
            if (category.value.equalsIgnoreCase(value.trim())) {
                return category;
            }
        }
        throw new IllegalArgumentException("Unknown announcement category: " + value);
    }
}
