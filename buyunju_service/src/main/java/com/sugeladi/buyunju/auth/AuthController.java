package com.sugeladi.buyunju.auth;

import com.sugeladi.buyunju.request.LoginRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class AuthController {
    public static final String LOGIN_PATH = "/api/v1/auth/login";
    public static final String CAPTCHA_PATH = "/api/v1/auth/captcha";

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping(path = CAPTCHA_PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> captcha(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.issueCaptcha(request.getRemoteAddr()));
    }

    @PostMapping(path = LOGIN_PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> login(@RequestBody LoginRequest input, HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.login(input, request.getRemoteAddr()));
    }

    @ExceptionHandler(AuthService.AuthException.class)
    public ResponseEntity<Map<String, String>> authError(AuthService.AuthException exception) {
        ResponseEntity.BodyBuilder response = ResponseEntity.status(exception.status).cacheControl(CacheControl.noStore());
        if (exception.status == HttpStatus.TOO_MANY_REQUESTS) {
            response.header(HttpHeaders.RETRY_AFTER, Long.toString(AuthStore.WINDOW_MILLIS / 1000));
        }
        return response.body(error(exception.code, exception.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> invalidBody() {
        return ResponseEntity.badRequest().cacheControl(CacheControl.noStore())
                .body(error("INVALID_REQUEST_BODY", "请求体必须是有效的 JSON 对象。"));
    }

    private static Map<String, String> error(String code, String message) {
        Map<String, String> result = new LinkedHashMap<>();
        result.put("code", code);
        result.put("message", message);
        return result;
    }
}
