package com.sugeladi.buyunju.request;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public class UserProfileRequest {
    public enum Gender { FEMALE, MALE, OTHER, UNSPECIFIED }

    public final String nickname;
    public final Gender gender;
    public final String birthDate;
    public final String occupation;
    public final List<String> hobbies;

    @JsonCreator
    public UserProfileRequest(@JsonProperty("nickname") String nickname, @JsonProperty("gender") Gender gender,
                              @JsonProperty("birthDate") String birthDate, @JsonProperty("occupation") String occupation,
                              @JsonProperty("hobbies") List<String> hobbies) {
        this.nickname = nickname;
        this.gender = gender;
        this.birthDate = birthDate;
        this.occupation = occupation;
        this.hobbies = hobbies;
    }
}
