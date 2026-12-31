CREATE TABLE IF NOT EXISTS fortune_history (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL,
    snapshot TEXT NOT NULL,
    INDEX fortune_history_owner (username, id),
    CONSTRAINT fortune_history_account_fk FOREIGN KEY (username) REFERENCES auth_account (username) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS zodiac_contact (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL,
    nickname VARCHAR(32) NOT NULL,
    zodiac VARCHAR(16) NOT NULL,
    relation_type VARCHAR(16) NOT NULL,
    UNIQUE (username, nickname),
    FOREIGN KEY (username) REFERENCES auth_account(username) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pair_task_checkin (
    username VARCHAR(64) NOT NULL,
    own_sign VARCHAR(16) NOT NULL,
    other_sign VARCHAR(16) NOT NULL,
    relation_type VARCHAR(16) NOT NULL,
    task_day DATE NOT NULL,
    PRIMARY KEY (username, own_sign, other_sign, relation_type, task_day),
    FOREIGN KEY (username) REFERENCES auth_account(username) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS fortune_journal (
    username VARCHAR(64) NOT NULL,
    zodiac VARCHAR(16) NOT NULL,
    reading_day DATE NOT NULL,
    mood INT,
    note VARCHAR(1000) NOT NULL,
    helpful BOOLEAN,
    favorite BOOLEAN NOT NULL,
    PRIMARY KEY (username, zodiac, reading_day),
    FOREIGN KEY (username) REFERENCES auth_account(username) ON DELETE CASCADE
);
