package com.sugeladi.buyunju.dao;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class UserDao {
    private final JdbcTemplate jdbc;

    public UserDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public String findPasswordHash(String username) {
        List<String> hashes = jdbc.queryForList(
                "SELECT password_hash FROM auth_account WHERE username = ?", String.class, username);
        return hashes.isEmpty() ? null : hashes.get(0);
    }
}
