package com.sugeladi.buyunju.profile;

import com.sugeladi.buyunju.auth.ApiTokenFilter;
import com.sugeladi.buyunju.dto.UserProfileDTO;
import com.sugeladi.buyunju.request.UserProfileRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class UserProfileController {
    public static final String PATH = "/api/v1/me/profile";

    private final UserProfileService profiles;

    public UserProfileController(UserProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping(path = PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<UserProfileDTO> get(@RequestAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) String username) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.get(username));
    }

    @PutMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<UserProfileDTO> update(@RequestAttribute(ApiTokenFilter.USERNAME_ATTRIBUTE) String username,
                                                @RequestBody UserProfileRequest input) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(profiles.update(username, input));
    }

    @ExceptionHandler(UserProfileService.InvalidProfileException.class)
    public ResponseEntity<Map<String, String>> invalidProfile(UserProfileService.InvalidProfileException exception) {
        return invalid(exception.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> invalidBody() {
        return invalid("请求体格式或字段类型有误。");
    }

    private static ResponseEntity<Map<String, String>> invalid(String message) {
        Map<String, String> error = new LinkedHashMap<>();
        error.put("code", "INVALID_PROFILE");
        error.put("message", message);
        return ResponseEntity.badRequest().cacheControl(CacheControl.noStore()).body(error);
    }
}
