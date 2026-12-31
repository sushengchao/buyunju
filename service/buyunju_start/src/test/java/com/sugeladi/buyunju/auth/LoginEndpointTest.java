package com.sugeladi.buyunju.auth;

import com.fasterxml.jackson.databind.JsonNode;
import io.jsonwebtoken.Jwts;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.junit4.SpringRunner;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;

@RunWith(SpringRunner.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "server.address=127.0.0.1",
        "spring.datasource.url=jdbc:h2:mem:login;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.validation-query=SELECT 1",
        "spring.datasource.schema=classpath:db/auth-schema.sql",
        "spring.datasource.initialization-mode=always",
        "buyunju.auth.jwt-secret=AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="
})
public class LoginEndpointTest {
    private static final String CAPTCHA_PATH = "/api/v1/auth/captcha";
    private static final String LOGIN_PATH = "/api/v1/auth/login";
    private static final String PROFILE_PATH = "/api/v1/me/profile";
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");
    private static final String PASSWORD = "login-test-password";

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private JdbcTemplate jdbc;

    @Before
    public void resetAuthData() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setOutputStreaming(false);
        http.getRestTemplate().setRequestFactory(requestFactory);
        jdbc.update("DELETE FROM user_profile");
        jdbc.update("DELETE FROM auth_rate_window");
        jdbc.update("DELETE FROM auth_captcha");
        jdbc.update("DELETE FROM auth_account");
        jdbc.update("INSERT INTO auth_account (username, password_hash) VALUES (?, ?)", "reader",
                "AAECAwQFBgcICQoLDA0ODw==:PiL8ptwicIz6s7fpwIPzieDLkp+vDPge7lhzJwGCBhY=");
    }

    @Test
    public void guestCanRequestCaptchaImage() {
        ResponseEntity<JsonNode> response = http.postForEntity(CAPTCHA_PATH, null, JsonNode.class);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        JsonNode body = response.getBody();
        assertFalse(body.path("captchaId").asText().isEmpty());
        assertEquals(300, body.path("expiresIn").asInt());
        byte[] image = Base64.getDecoder().decode(body.path("imageBase64").asText());
        assertEquals('P', image[1]);
        assertEquals('N', image[2]);
        assertEquals('G', image[3]);
        assertFalse(body.has("code"));
        assertEquals(Integer.valueOf(1), jdbc.queryForObject(
                "SELECT COUNT(*) FROM auth_captcha WHERE captcha_id = ? AND used_at IS NULL",
                Integer.class, body.path("captchaId").asText()));
    }

    @Test
    public void correctCredentialsIssueSignedTokenAndConsumeCaptcha() throws GeneralSecurityException {
        String captcha = storeCaptcha(System.currentTimeMillis() + 60_000);
        ResponseEntity<JsonNode> response = login("Reader", PASSWORD, captcha, "abc345");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        String token = response.getBody().path("accessToken").asText();
        assertEquals("reader", Jwts.parser().setSigningKey(TEST_KEY).parseClaimsJws(token).getBody().getSubject());
        assertNotNull(jdbc.queryForObject("SELECT used_at FROM auth_captcha WHERE captcha_id = ?", Long.class, captcha));
        assertEquals("INVALID_CAPTCHA", login("reader", PASSWORD, captcha, "ABC345").getBody().path("code").asText());
    }

    @Test
    public void invalidAnswerConsumesCaptchaAndExpiredCaptchaCannotBeUsed() throws GeneralSecurityException {
        String captcha = storeCaptcha(System.currentTimeMillis() + 60_000);
        assertEquals(HttpStatus.BAD_REQUEST, login("reader", PASSWORD, captcha, "ZZZ999").getStatusCode());
        assertEquals("INVALID_CAPTCHA", login("reader", PASSWORD, captcha, "ABC345").getBody().path("code").asText());
        String expired = storeCaptcha(System.currentTimeMillis() - 1000);
        assertEquals("INVALID_CAPTCHA", login("reader", PASSWORD, expired, "ABC345").getBody().path("code").asText());
    }

    @Test
    public void repeatedPasswordAttemptsAreThrottledAcrossUsernameCase() throws GeneralSecurityException {
        for (int i = 0; i < 5; i++) {
            ResponseEntity<JsonNode> response = login("Reader", "incorrect", storeCaptcha(System.currentTimeMillis() + 60_000), "ABC345");
            assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
            assertEquals("INVALID_CREDENTIALS", response.getBody().path("code").asText());
        }
        ResponseEntity<JsonNode> limited = login("reader", PASSWORD, storeCaptcha(System.currentTimeMillis() + 60_000), "ABC345");
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, limited.getStatusCode());
        assertNotNull(limited.getHeaders().getFirst("Retry-After"));
    }

    @Test
    public void profileRequiresValidToken() {
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(PROFILE_PATH, JsonNode.class).getStatusCode());
        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer invalid-token");
        assertEquals(HttpStatus.UNAUTHORIZED,
                http.exchange(PROFILE_PATH, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class).getStatusCode());
    }

    @Test
    public void userCanSaveAndReadOnlyTheirProfile() throws GeneralSecurityException {
        jdbc.update("INSERT INTO auth_account (username, password_hash) SELECT ?, password_hash FROM auth_account WHERE username = ?",
                "other", "reader");
        HttpHeaders reader = loginHeaders("reader");
        HttpHeaders other = loginHeaders("other");
        Map<String, Object> update = new HashMap<>();
        update.put("username", "other");
        update.put("nickname", "小卜");
        update.put("gender", "FEMALE");
        update.put("birthDate", "1996-04-08");
        update.put("occupation", "工程师");
        update.put("hobbies", Arrays.asList("登山", "摄影"));
        ResponseEntity<JsonNode> saved = http.exchange(PROFILE_PATH, HttpMethod.PUT, new HttpEntity<>(update, reader), JsonNode.class);
        assertEquals(HttpStatus.OK, saved.getStatusCode());
        JsonNode profile = http.exchange(PROFILE_PATH, HttpMethod.GET, new HttpEntity<>(reader), JsonNode.class).getBody();
        assertEquals(saved.getBody(), profile);
        assertEquals("reader", profile.path("username").asText());
        assertEquals("小卜", profile.path("nickname").asText());
        assertEquals("FEMALE", profile.path("gender").asText());
        assertEquals("工程师", profile.path("occupation").asText());
        assertEquals("摄影", profile.path("hobbies").get(1).asText());
        assertEquals("ARIES", profile.path("zodiacSign").asText());
        assertEquals(Period.between(LocalDate.of(1996, 4, 8), LocalDate.now(ZoneId.of("Asia/Shanghai"))).getYears(),
                profile.path("age").asInt());
        JsonNode otherProfile = http.exchange(PROFILE_PATH, HttpMethod.GET, new HttpEntity<>(other), JsonNode.class).getBody();
        assertEquals("other", otherProfile.path("username").asText());
        assertEquals("", otherProfile.path("nickname").asText(""));

        update.put("birthDate", "9999-04-08");
        assertEquals(HttpStatus.BAD_REQUEST,
                http.exchange(PROFILE_PATH, HttpMethod.PUT, new HttpEntity<>(update, reader), JsonNode.class).getStatusCode());
        assertEquals(profile, http.exchange(PROFILE_PATH, HttpMethod.GET, new HttpEntity<>(reader), JsonNode.class).getBody());

        Map<String, String> replacement = new HashMap<>();
        replacement.put("nickname", "新昵称");
        assertEquals(HttpStatus.OK,
                http.exchange(PROFILE_PATH, HttpMethod.PUT, new HttpEntity<>(replacement, reader), JsonNode.class).getStatusCode());
        JsonNode replaced = http.exchange(PROFILE_PATH, HttpMethod.GET, new HttpEntity<>(reader), JsonNode.class).getBody();
        assertEquals("新昵称", replaced.path("nickname").asText());
        assertEquals(0, replaced.path("hobbies").size());
        assertEquals("", replaced.path("birthDate").asText(""));
    }

    private HttpHeaders loginHeaders(String username) throws GeneralSecurityException {
        ResponseEntity<JsonNode> response = login(username, PASSWORD, storeCaptcha(System.currentTimeMillis() + 60_000), "ABC345");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer " + response.getBody().path("accessToken").asText());
        return headers;
    }

    private ResponseEntity<JsonNode> login(String username, String password, String id, String answer) {
        Map<String, String> body = new HashMap<>();
        body.put("username", username);
        body.put("password", password);
        body.put("captchaId", id);
        body.put("captchaCode", answer);
        return http.postForEntity(LOGIN_PATH, body, JsonNode.class);
    }

    private String storeCaptcha(long expiresAt) throws GeneralSecurityException {
        String id = UUID.randomUUID().toString();
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(TEST_KEY, "HmacSHA256"));
        byte[] digest = mac.doFinal(("captcha:" + id + ":ABC345").getBytes(StandardCharsets.UTF_8));
        jdbc.update("INSERT INTO auth_captcha (captcha_id, client_address, answer_digest, expires_at) VALUES (?, ?, ?, ?)",
                id, "127.0.0.1", digest, expiresAt);
        return id;
    }
}
