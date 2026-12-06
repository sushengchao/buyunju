package com.sugeladi.buyunju.request;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

public class DailyFortuneRequest {
    private final String birthDate;
    private final String targetDate;
    private final String timezone;

    @JsonCreator
    public DailyFortuneRequest(@JsonProperty("birthDate") String birthDate,
                               @JsonProperty("targetDate") String targetDate,
                               @JsonProperty("timezone") String timezone) {
        this.birthDate = birthDate;
        this.targetDate = targetDate;
        this.timezone = timezone;
    }

    public String getBirthDate() {
        return birthDate;
    }

    public String getTargetDate() {
        return targetDate;
    }

    public String getTimezone() {
        return timezone;
    }
}
