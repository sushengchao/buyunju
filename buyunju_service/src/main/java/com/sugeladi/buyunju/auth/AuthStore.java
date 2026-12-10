package com.sugeladi.buyunju.auth;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AuthStore {
    static final long WINDOW_MILLIS = 600_000;

    private final JdbcTemplate jdbc;

    public AuthStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public boolean recordAttempt(String scope, long now, int limit) {
        long windowEnd = now - now % WINDOW_MILLIS + WINDOW_MILLIS;
        jdbc.update("INSERT INTO auth_rate_window (scope_key, window_end, attempts) VALUES (?, ?, 1) "
                + "ON DUPLICATE KEY UPDATE attempts = LEAST(attempts + 1, ?)", scope, windowEnd, limit + 1);
        Integer attempts = jdbc.queryForObject("SELECT attempts FROM auth_rate_window WHERE scope_key = ? AND window_end = ?",
                Integer.class, scope, windowEnd);
        return attempts <= limit;
    }

    public void insertCaptcha(String id, String address, byte[] digest, long expiresAt) {
        jdbc.update("INSERT INTO auth_captcha (captcha_id, client_address, answer_digest, expires_at) VALUES (?, ?, ?, ?)",
                id, address, digest, expiresAt);
    }

    @Transactional
    public byte[] consumeCaptcha(String id, String address, long now) {
        int changed = jdbc.update("UPDATE auth_captcha SET used_at = ? WHERE captcha_id = ? AND client_address = ? "
                + "AND used_at IS NULL AND expires_at > ?", now, id, address, now);
        if (changed == 0) {
            return null;
        }
        return jdbc.queryForObject("SELECT answer_digest FROM auth_captcha WHERE captcha_id = ?", byte[].class, id);
    }

    public void deleteExpired(long now) {
        jdbc.update("DELETE FROM auth_captcha WHERE expires_at <= ?", now);
        jdbc.update("DELETE FROM auth_rate_window WHERE window_end <= ?", now);
    }
}
