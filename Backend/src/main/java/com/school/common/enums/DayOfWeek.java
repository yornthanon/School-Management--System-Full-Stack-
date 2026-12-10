package com.school.common.enums;

public enum DayOfWeek {

    MON("MON"),
    TUE("TUE"),
    WED("WED"),
    THU("THU"),
    FRI("FRI"),
    SAT("SAT"),
    SUN("SUN");

    private final String value;

    DayOfWeek(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static DayOfWeek fromString(String value) {
        if (value == null || value.isBlank()) {
            return MON;
        }
        for (DayOfWeek day : values()) {
            if (day.value.equalsIgnoreCase(value.trim())) {
                return day;
            }
        }
        throw new IllegalArgumentException("Unknown day of week: " + value);
    }
}
