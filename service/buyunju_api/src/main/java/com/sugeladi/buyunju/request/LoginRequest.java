package com.sugeladi.buyunju.request;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

public class LoginRequest {
    public final String username;
    public final String password;
    public final String captchaId;
    public final String captchaCode;

    @JsonCreator
    public LoginRequest(@JsonProperty("username") String username, @JsonProperty("password") String password,
                        @JsonProperty("captchaId") String captchaId, @JsonProperty("captchaCode") String captchaCode) {
        this.username = username;
        this.password = password;
        this.captchaId = captchaId;
        this.captchaCode = captchaCode;
    }
}
