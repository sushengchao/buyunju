package com.sugeladi.buyunju;
import java.security.SecureRandom;
import java.util.Base64;
public final class LocalLauncher {
    public static void main(String[] args) {
        String configured = System.getenv("BUYUNJU_AUTH_JWT_SECRET");
        if (configured == null || configured.isEmpty()) {
            byte[] key = new byte[32];
            new SecureRandom().nextBytes(key);
            System.setProperty("buyunju.auth.jwt-secret", Base64.getEncoder().encodeToString(key));
        }
        Application.main(args);
    }
}
