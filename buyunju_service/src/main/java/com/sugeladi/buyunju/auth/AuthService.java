package com.sugeladi.buyunju.auth;

import com.sugeladi.buyunju.dao.UserDao;
import com.sugeladi.buyunju.request.LoginRequest;
import com.sugeladi.buyunju.util.JwtUtils;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {
    private static final int CAPTCHA_SECONDS = 300;
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final Pattern USERNAME = Pattern.compile("[a-z0-9_.-]{3,64}");
    private static final Pattern CAPTCHA_ID = Pattern.compile("[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}");
    private static final Pattern CAPTCHA_CODE = Pattern.compile("[A-Za-z0-9]{6}");

    private final AuthStore store;
    private final UserDao users;
    private final JwtUtils tokens;
    private final SecureRandom random = new SecureRandom();

    public AuthService(AuthStore store, UserDao users, JwtUtils tokens) {
        this.store = store;
        this.users = users;
        this.tokens = tokens;
    }

    public Map<String, Object> issueCaptcha(String address) {
        requireConfigured();
        long now = System.currentTimeMillis();
        checkLimit("captcha:ip:" + address, now, 30);
        store.deleteExpired(now);
        String id = UUID.randomUUID().toString();
        StringBuilder characters = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            characters.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        String answer = characters.toString();
        String image = CaptchaImage.render(answer, random);
        store.insertCaptcha(id, address, tokens.captchaDigest(id, answer), now + CAPTCHA_SECONDS * 1000L);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("captchaId", id);
        result.put("expiresIn", CAPTCHA_SECONDS);
        result.put("imageBase64", image);
        return result;
    }

    public Map<String, Object> login(LoginRequest input, String address) {
        requireConfigured();
        long now = System.currentTimeMillis();
        checkLimit("login:ip:" + address, now, 50);
        String username = input.username == null ? "" : input.username.trim().toLowerCase(Locale.ROOT);
        if (!USERNAME.matcher(username).matches() || input.password == null || input.password.isEmpty()
                || input.password.length() > 128 || input.captchaId == null || !CAPTCHA_ID.matcher(input.captchaId).matches()
                || input.captchaCode == null || !CAPTCHA_CODE.matcher(input.captchaCode).matches()) {
            throw new AuthException(HttpStatus.BAD_REQUEST, "INVALID_LOGIN_REQUEST", "请填写有效的账号、密码和验证码。");
        }
        byte[] stored = store.consumeCaptcha(input.captchaId, address, now);
        byte[] entered = tokens.captchaDigest(input.captchaId, input.captchaCode.toUpperCase(Locale.ROOT));
        if (stored == null || !MessageDigest.isEqual(stored, entered)) {
            throw new AuthException(HttpStatus.BAD_REQUEST, "INVALID_CAPTCHA", "验证码无效或已过期，请重新获取。");
        }
        checkLimit("login:user:" + username, now, 5);
        if (!PasswordHashes.matches(input.password, users.findPasswordHash(username))) {
            throw new AuthException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "账号或密码错误。");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("accessToken", tokens.create(username));
        result.put("tokenType", "Bearer");
        result.put("expiresIn", JwtUtils.EXPIRES_IN_SECONDS);
        return result;
    }

    private void requireConfigured() {
        if (!tokens.isConfigured()) {
            throw new AuthException(HttpStatus.SERVICE_UNAVAILABLE, "AUTH_UNAVAILABLE", "登录服务尚未配置。");
        }
    }

    private void checkLimit(String scope, long now, int limit) {
        if (!store.recordAttempt(scope, now, limit)) {
            throw new AuthException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS", "请求过于频繁，请稍后重试。");
        }
    }

    static class AuthException extends RuntimeException {
        final HttpStatus status;
        final String code;

        AuthException(HttpStatus status, String code, String message) {
            super(message);
            this.status = status;
            this.code = code;
        }
    }
}
