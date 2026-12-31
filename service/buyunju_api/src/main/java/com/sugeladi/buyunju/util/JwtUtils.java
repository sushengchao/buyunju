package com.sugeladi.buyunju.util;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.Date;

@Component
public class JwtUtils {
    public static final int EXPIRES_IN_SECONDS = 3600;

    private final SecretKeySpec signingKey;

    public JwtUtils(@Value("${buyunju.auth.jwt-secret:}") String secret) {
        if (secret.isEmpty()) {
            signingKey = null;
            return;
        }
        byte[] key;
        try {
            key = Base64.getDecoder().decode(secret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("buyunju.auth.jwt-secret 必须为有效的 Base64。", exception);
        }
        if (key.length < 32) {
            throw new IllegalArgumentException("buyunju.auth.jwt-secret 解码后至少需要 32 字节。");
        }
        signingKey = new SecretKeySpec(key, "HmacSHA256");
    }

    public boolean isConfigured() {
        return signingKey != null;
    }

    public String create(String username) {
        long now = System.currentTimeMillis();
        return Jwts.builder().setSubject(username).setIssuedAt(new Date(now))
                .setExpiration(new Date(now + EXPIRES_IN_SECONDS * 1000L))
                .signWith(SignatureAlgorithm.HS256, signingKey).compact();
    }

    public String parse(String authorization) {
        if (authorization == null || signingKey == null) {
            return null;
        }
        String token = authorization.regionMatches(true, 0, "Bearer ", 0, 7)
                ? authorization.substring(7) : authorization;
        try {
            Jws<Claims> parsed = Jwts.parser().setSigningKey(signingKey).parseClaimsJws(token);
            if (SignatureAlgorithm.HS256.getValue().equals(parsed.getHeader().getAlgorithm())
                    && parsed.getBody().getExpiration() != null) {
                return parsed.getBody().getSubject();
            }
        } catch (JwtException | IllegalArgumentException exception) {
            return null;
        }
        return null;
    }

    public byte[] captchaDigest(String id, String answer) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(signingKey);
            return mac.doFinal(("captcha:" + id + ":" + answer).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("无法计算验证码摘要。", exception);
        }
    }
}
