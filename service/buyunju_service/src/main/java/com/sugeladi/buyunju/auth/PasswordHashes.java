package com.sugeladi.buyunju.auth;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.io.Console;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

public final class PasswordHashes {
    private static final int ITERATIONS = 600_000;
    private static final int SALT_BYTES = 16;
    private static final int HASH_BYTES = 32;

    private PasswordHashes() {
    }

    static boolean matches(String password, String storedHash) {
        // Run the same password derivation for unknown accounts.
        byte[] salt = new byte[SALT_BYTES];
        byte[] expected = new byte[HASH_BYTES];
        if (storedHash != null) {
            String[] parts = storedHash.split(":", -1);
            if (parts.length != 2) {
                return false;
            }
            try {
                salt = Base64.getDecoder().decode(parts[0]);
                expected = Base64.getDecoder().decode(parts[1]);
            } catch (IllegalArgumentException exception) {
                return false;
            }
            if (salt.length != SALT_BYTES || expected.length != HASH_BYTES) {
                return false;
            }
        }
        return MessageDigest.isEqual(expected, derive(password.toCharArray(), salt)) && storedHash != null;
    }

    private static byte[] derive(char[] password, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(password, salt, ITERATIONS, HASH_BYTES * 8);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("无法计算密码哈希。", exception);
        } finally {
            spec.clearPassword();
            Arrays.fill(password, '\0');
        }
    }

    public static void main(String[] args) {
        Console console = System.console();
        if (console == null) {
            throw new IllegalStateException("请在交互式终端生成密码哈希。");
        }
        char[] password = console.readPassword("Password (15-128 characters): ");
        if (password == null) {
            return;
        }
        try {
            if (password.length < 15 || password.length > 128) {
                throw new IllegalArgumentException("密码长度必须为 15 至 128 个字符。");
            }
            byte[] salt = new byte[SALT_BYTES];
            new SecureRandom().nextBytes(salt);
            Base64.Encoder encoder = Base64.getEncoder();
            String encoded = encoder.encodeToString(salt) + ":" + encoder.encodeToString(derive(password, salt));
            if(args.length == 0 || !"create-local".equals(args[0])) {
                console.printf("%s%n", encoded);
                return;
            }
            String name = console.readLine("New username (a-z, digits, . _ -): ");
            if(name == null || !name.matches("[a-z0-9_.-]{3,64}")) {
                console.printf("Invalid username.%n");
                return;
            }
            try(java.sql.Connection c = java.sql.DriverManager.getConnection("jdbc:h2:file:./data/buyunju;MODE=MySQL","sa","");
                java.sql.Statement schema = c.createStatement()) {
                schema.execute("RUNSCRIPT FROM 'classpath:db/auth-schema.sql' CHARSET 'UTF-8'");
                try(java.sql.PreparedStatement insert=c.prepareStatement("INSERT INTO auth_account(username,password_hash) VALUES (?,?)")){
                    insert.setString(1,name);
                    insert.setString(2,encoded);
                    insert.executeUpdate();
                    console.printf("Account created.%n");
                }
            } catch(java.sql.SQLException e) {
                console.printf("Cannot create account. Stop the service and check that the username is unused. SQL state %s%n",e.getSQLState());
            }
        } finally {
            Arrays.fill(password, '\0');
        }
    }
}
