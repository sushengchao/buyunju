CREATE TABLE IF NOT EXISTS fortune_history (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL,
    snapshot TEXT NOT NULL,
    INDEX fortune_history_owner (username, id),
    CONSTRAINT fortune_history_account_fk FOREIGN KEY (username) REFERENCES auth_account (username) ON DELETE CASCADE
);
