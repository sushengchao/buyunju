package com.sugeladi.buyunju.request;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

public class ZodiacLookupRequest {
    private final String birthDate;

    @JsonCreator
    public ZodiacLookupRequest(@JsonProperty("birthDate") String birthDate) {
        this.birthDate = birthDate;
    }

    public String getBirthDate() {
        return birthDate;
    }
}
