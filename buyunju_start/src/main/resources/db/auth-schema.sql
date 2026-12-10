CREATE TABLE IF NOT EXISTS auth_account (
    username VARCHAR(64) NOT NULL PRIMARY KEY,
    password_hash VARCHAR(128) NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_captcha (
    captcha_id CHAR(36) NOT NULL PRIMARY KEY,
    client_address VARCHAR(64) NOT NULL,
    answer_digest BINARY(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    used_at BIGINT NULL,
    INDEX auth_captcha_expiry (expires_at)
);

CREATE TABLE IF NOT EXISTS auth_rate_window (
    scope_key VARCHAR(96) NOT NULL,
    window_end BIGINT NOT NULL,
    attempts INT NOT NULL,
    PRIMARY KEY (scope_key, window_end),
    INDEX auth_rate_window_expiry (window_end)
);

CREATE TABLE IF NOT EXISTS user_profile (
    username VARCHAR(64) NOT NULL PRIMARY KEY,
    nickname VARCHAR(64) NULL,
    gender VARCHAR(16) NULL,
    birth_date DATE NULL,
    occupation VARCHAR(100) NULL,
    hobbies TEXT NOT NULL,
    CONSTRAINT user_profile_account_fk FOREIGN KEY (username) REFERENCES auth_account (username) ON DELETE CASCADE
);
