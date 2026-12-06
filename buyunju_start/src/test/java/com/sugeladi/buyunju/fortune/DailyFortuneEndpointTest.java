package com.sugeladi.buyunju.fortune;

import com.fasterxml.jackson.databind.JsonNode;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.junit4.SpringRunner;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;

@RunWith(SpringRunner.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "server.address=127.0.0.1")
public class DailyFortuneEndpointTest {
    @LocalServerPort
    private int port;

    @Autowired
    private TestRestTemplate http;

    @Test
    public void servesRepeatableDailyFortuneWithoutCredentials() {
        String request = "{\"birthDate\":\"1996-03-21\",\"targetDate\":\"2026-12-05\"}";
        ResponseEntity<JsonNode> response = post(request);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        JsonNode body = response.getBody();
        assertEquals(body, post(request).getBody());
        assertEquals("2026-12-05", body.path("date").asText());
        assertEquals("Asia/Shanghai", body.path("timezone").asText());
        assertEquals("ARIES", body.path("zodiacSign").asText());
        assertEquals("zodiac-daily-v1", body.path("ruleVersion").asText());
        for (String section : new String[]{"overall", "work", "relationships"}) {
            assertFalse(body.path(section).path("summary").asText().isEmpty());
            assertFalse(body.path(section).path("advice").asText().isEmpty());
        }
        assertFalse(body.has("birthDate"));
    }

    @Test
    public void returnsBadRequestForInvalidFieldsAndMalformedBodies() {
        assertBadRequest("{}", "INVALID_FORTUNE_REQUEST");
        assertBadRequest("{\"birthDate\":\"2025-02-29\"}", "INVALID_FORTUNE_REQUEST");
        assertBadRequest("{\"birthDate\":\"9999-01-01\"}", "INVALID_FORTUNE_REQUEST");
        assertBadRequest("{\"birthDate\":\"2000-02-29\",\"targetDate\":\"2000-02-28\"}", "INVALID_FORTUNE_REQUEST");
        assertBadRequest("{\"birthDate\":\"2000-02-29\",\"timezone\":\"Invalid/Zone\"}", "INVALID_FORTUNE_REQUEST");
        assertBadRequest("{", "INVALID_REQUEST_BODY");
        assertBadRequest("", "INVALID_REQUEST_BODY");
    }

    @Test
    public void redirectsProtectedPathsToLogin() throws IOException {
        URL url = new URL("http", "127.0.0.1", port, DailyFortuneController.PATH + "/private");
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setInstanceFollowRedirects(false);
        try {
            assertEquals(HttpStatus.FOUND.value(), connection.getResponseCode());
            String redirectPath = new URL(url, connection.getHeaderField("Location")).getPath();
            assertEquals("/system/login", redirectPath.split(";", 2)[0]);
        } finally {
            connection.disconnect();
        }
    }

    @Test
    public void usesTheSelectedTimezonesDateAtMidnight() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-05T16:30:00Z"), ZoneOffset.UTC);
        DailyFortuneService service = new DailyFortuneService(clock);
        assertEquals("2026-12-06", service.generate(new DailyFortuneRequest("2000-02-29", null, null)).getDate());
        assertEquals("2026-12-05", service.generate(new DailyFortuneRequest("2000-02-29", null, "UTC")).getDate());
    }

    private void assertBadRequest(String request, String code) {
        ResponseEntity<JsonNode> response = post(request);
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(code, response.getBody().path("code").asText());
    }

    private ResponseEntity<JsonNode> post(String request) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        return http.postForEntity(DailyFortuneController.PATH, new HttpEntity<>(request, headers), JsonNode.class);
    }
}
