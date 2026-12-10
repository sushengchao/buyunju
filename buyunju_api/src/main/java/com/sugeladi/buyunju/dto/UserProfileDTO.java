package com.sugeladi.buyunju.dto;

import com.sugeladi.buyunju.request.UserProfileRequest;

import java.util.List;

public class UserProfileDTO {
    public final String username;
    public final String nickname;
    public final UserProfileRequest.Gender gender;
    public final String birthDate;
    public final String occupation;
    public final List<String> hobbies;
    public final Integer age;
    public final String zodiacSign;
    public final String zodiacName;

    public UserProfileDTO(String username, UserProfileRequest fields, Integer age, String zodiacSign, String zodiacName) {
        this.username = username;
        this.nickname = fields.nickname;
        this.gender = fields.gender;
        this.birthDate = fields.birthDate;
        this.occupation = fields.occupation;
        this.hobbies = fields.hobbies;
        this.age = age;
        this.zodiacSign = zodiacSign;
        this.zodiacName = zodiacName;
    }
}
