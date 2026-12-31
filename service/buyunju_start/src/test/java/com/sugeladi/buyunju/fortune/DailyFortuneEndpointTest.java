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
import java.util.HashSet;
import java.util.Set;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

@RunWith(SpringRunner.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "server.address=127.0.0.1")
public class DailyFortuneEndpointTest {
    @LocalServerPort
    private int port;

    @Autowired
    private TestRestTemplate http;

    @Test
    public void periodReadingsHaveSeparateContentAndCalendarBoundaries() {
        String endpoint = "/api/v1/fortunes/period?";
        for (ZodiacSign sign : ZodiacSign.values()) {
            String route = endpoint + "sign=" + sign.name() + "&date=2026-12-10&period=";
            ResponseEntity<JsonNode> response = http.getForEntity(route + "week", JsonNode.class);
            assertEquals(HttpStatus.OK, response.getStatusCode());
            JsonNode week = response.getBody();
            JsonNode month = http.getForObject(route + "month", JsonNode.class);
            assertEquals(sign.name(), week.path("zodiacSign").asText());
            assertEquals("2026-12-07", week.path("startDate").asText());
            assertEquals("2026-12-13", week.path("endDate").asText());
            assertEquals("2026-12-01", month.path("startDate").asText());
            assertEquals("2026-12-31", month.path("endDate").asText());
            for (String section : new String[]{"overall", "work", "relationships"}) {
                assertFalse(week.path(section).path("summary").asText().isEmpty());
                assertFalse(month.path(section).path("advice").asText().isEmpty());
                assertFalse(week.path(section).equals(month.path(section)));
            }
        }
        String aries = endpoint + "sign=ARIES&period=";
        JsonNode week = http.getForObject(aries + "week&date=2026-12-31&timezone=UTC", JsonNode.class);
        assertEquals("UTC", week.path("timezone").asText());
        assertEquals("2026-12-28", week.path("startDate").asText());
        assertEquals("2027-01-03", week.path("endDate").asText());
        assertEquals(week, http.getForObject(aries + "week&date=2027-01-01&timezone=UTC", JsonNode.class));
        assertFalse(week.path("overall").equals(http.getForObject(aries + "week&date=2027-01-04", JsonNode.class).path("overall")));
        JsonNode february = http.getForObject(aries + "month&date=2028-02-10", JsonNode.class);
        assertEquals("2028-02-29", february.path("endDate").asText());
        assertFalse(february.path("overall").equals(http.getForObject(aries + "month&date=2028-03-10", JsonNode.class).path("overall")));
        assertEquals(HttpStatus.BAD_REQUEST, http.getForEntity(aries + "year", JsonNode.class).getStatusCode());
    }

    @Test
    public void consecutivePeriodsRefreshEverySectionForEachSign() {
        for (ZodiacSign sign : ZodiacSign.values()) {
            String path = "/api/v1/fortunes/period?sign=" + sign + "&period=";
            assertDistinctReadings(path + "week&date=", "2026-12-07", "2026-12-14", "2026-12-21");
            assertDistinctReadings(path + "month&date=", "2026-12-01", "2027-01-01", "2027-02-01");
        }
    }

    private void assertDistinctReadings(String path, String... dates) {
        Set<String> texts = new HashSet<>();
        for (String date : dates) {
            JsonNode reading = http.getForObject(path + date, JsonNode.class);
            for (String section : new String[]{"overall", "work", "relationships"}) {
                for (String field : new String[]{"summary", "advice"}) {
                    String text = reading.path(section).path(field).asText();
                    assertFalse(text.trim().isEmpty());
                    assertTrue(path + date + " " + section + "." + field, texts.add(text));
                }
            }
        }
    }

    @Test
    public void everyUnorderedPairHasItsOwnSymmetricReading() {
        ZodiacSign[] signs = ZodiacSign.values();
        Set<String> descriptions = new HashSet<>();
        Set<String> disagreements = new HashSet<>();
        Set<String> tips = new HashSet<>();
        for (int left = 0; left < signs.length; left++) {
            for (int right = left; right < signs.length; right++) {
                JsonNode forward = pair(signs[left], signs[right]);
                JsonNode reverse = pair(signs[right], signs[left]);
                assertEquals(forward.path("reason"), reverse.path("reason"));
                for (String field : new String[]{"description", "disagreement", "tip"}) {
                    assertFalse(forward.path(field).asText().isEmpty());
                    assertEquals(forward.path(field), reverse.path(field));
                }
                descriptions.add(forward.path("description").asText());
                disagreements.add(forward.path("disagreement").asText());
                tips.add(forward.path("tip").asText());
            }
        }
        assertEquals(78, descriptions.size());
        assertEquals(78, disagreements.size());
        assertEquals(78, tips.size());
    }

    private JsonNode pair(ZodiacSign first, ZodiacSign second) {
        String route = "/api/v1/zodiac/compatibility?sign=" + first + "&with=" + second;
        return http.getForObject(route, JsonNode.class).path("comparison");
    }

    @Test
    public void recommendsFiveOtherSignsWithExplanations() {
        ResponseEntity<JsonNode> response = http.getForEntity("/api/v1/zodiac/compatibility?sign=aries", JsonNode.class);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        JsonNode recommendation = response.getBody();
        assertEquals("白羊座", recommendation.path("zodiacName").asText());
        JsonNode matches = recommendation.path("matches");
        assertEquals(5, matches.size());
        assertEquals(5, matches.get(0).path("stars").asInt());
        assertEquals(4, matches.get(4).path("stars").asInt());
        for (JsonNode match : matches) {
            assertFalse("ARIES".equals(match.path("zodiacSign").asText()));
            assertFalse(match.path("reason").asText().isEmpty());
            assertFalse(match.path("description").asText().isEmpty());
            assertFalse(match.path("tip").asText().isEmpty());
        }
    }

    @Test
    public void comparesAnySignsWithSymmetricRatingsAndRejectsInvalidCodes() {
        String route = "/api/v1/zodiac/compatibility?sign=";
        JsonNode ariesCancer = http.getForObject(route + "ARIES&with=CANCER", JsonNode.class).path("comparison");
        JsonNode cancerAries = http.getForObject(route + "CANCER&with=ARIES", JsonNode.class).path("comparison");
        assertEquals(2, ariesCancer.path("stars").asInt());
        assertEquals(ariesCancer.path("stars"), cancerAries.path("stars"));
        assertEquals("巨蟹座", ariesCancer.path("zodiacName").asText());
        assertEquals(4, http.getForObject(route + "ARIES&with=ARIES", JsonNode.class).path("comparison").path("stars").asInt());
        assertEquals(HttpStatus.BAD_REQUEST, http.getForEntity(route + "INVALID", JsonNode.class).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, http.getForEntity(route + "ARIES&with=INVALID", JsonNode.class).getStatusCode());
    }

    @Test
    public void servesTheWebPageAndItsAssetsWithoutCredentials() {
        ResponseEntity<String> page = http.getForEntity("/", String.class);
        assertEquals(HttpStatus.OK, page.getStatusCode());
        assertTrue(MediaType.TEXT_HTML.isCompatibleWith(page.getHeaders().getContentType()));
        String html = page.getBody();
        assertTrue(html.contains("id=\"sign-grid\""));
        assertTrue(html.contains("id=\"habitat\""));
        assertTrue(html.contains("id=\"finder\""));
        assertTrue(html.contains("assets/stars.js"));
        assertEquals(HttpStatus.OK, http.getForEntity("/app.js", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/style.css", String.class).getStatusCode());
        assertTrue(html.contains("id=\"zodiac-guide\""));
        assertTrue(html.contains("aria-controls=\"reading\""));
        assertTrue(html.contains("aria-controls=\"compatibility\""));
        assertTrue(html.contains("id=\"pair-relation\""));
        assertTrue(html.contains("id=\"calendar-days\""));
        assertTrue(html.contains("id=\"journal-form\""));
        assertFalse(html.contains("运势专栏"));
        assertFalse(html.contains("href=\"#compatibility\""));
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/star.css", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/stars.js", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/skydata.js", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/celestial-landscape.webp", byte[].class).getStatusCode());
        assertTrue(html.contains("./assets/orbit.webp"));
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/orbit.webp", byte[].class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/star.svg", byte[].class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/assets/stars.svg", byte[].class).getStatusCode());
        assertTrue(html.contains("id=\"assistant-open\""));
        assertEquals(HttpStatus.OK, http.getForEntity("/portal.js", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/portal.css", String.class).getStatusCode());
    }

    @Test
    public void yiGuestRouteRequiresConsentAndWorksWithoutAModel() {
        java.util.Map<String, Object> preview = new java.util.HashMap<>();
        preview.put("question", "怎样让家人找到剪刀？");
        preview.put("passage", "井渫不食");
        assertEquals(HttpStatus.BAD_REQUEST,
                http.postForEntity(AssistantController.YI_PATH, preview, String.class).getStatusCode());
        preview.put("consent", true);
        JsonNode response = http.postForObject(AssistantController.YI_PATH, preview, JsonNode.class);
        assertEquals("builtin", response.path("source").asText());
    }

    @Test
    public void guestsCanAskWithoutSendingAnythingToAModel() {
        JsonNode settings = http.getForObject(AssistantController.PATH, JsonNode.class);
        assertTrue(settings.path("configured").isBoolean());
        assertEquals(1, settings.size());
        JsonNode answer = http.postForObject(AssistantController.PATH,
                java.util.Collections.singletonMap("question", "只有半小时怎么办？"), JsonNode.class);
        assertEquals("builtin", answer.path("source").asText());
        assertTrue(answer.path("answer").asText().contains("20 分钟"));
    }

    @Test
    public void servesFourPublicFortuneColumnsWithDailyReadings() {
        String route = "/api/v1/fortunes/columns?sign=aries&date=";
        ResponseEntity<JsonNode> response = http.getForEntity(route + "2026-12-10", JsonNode.class);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        JsonNode reading = response.getBody();
        assertEquals("ARIES", reading.path("zodiacSign").asText());
        assertEquals("2026-12-10", reading.path("date").asText());
        assertEquals("Asia/Shanghai", reading.path("timezone").asText());
        JsonNode columns = reading.path("columns");
        assertEquals(4, columns.size());
        String[] ids = {"love", "career", "finance", "health"};
        String[] titles = {"爱情", "职业", "财务", "健康"};
        JsonNode tomorrow = http.getForObject(route + "2026-12-11", JsonNode.class).path("columns");
        JsonNode taurus = http.getForObject("/api/v1/fortunes/columns?sign=TAURUS&date=2026-12-10", JsonNode.class)
                .path("columns");
        for (int index = 0; index < ids.length; index++) {
            JsonNode column = columns.get(index);
            assertEquals(ids[index], column.path("id").asText());
            assertEquals(titles[index], column.path("title").asText());
            assertFalse(column.path("summary").asText().isEmpty());
            assertFalse(column.path("advice").asText().isEmpty());
            assertFalse(column.equals(tomorrow.get(index)));
            assertFalse(column.equals(taurus.get(index)));
        }
        assertEquals(reading, http.getForObject(route + "2026-12-10", JsonNode.class));
    }

    @Test
    public void validatesColumnSignAndDate() {
        String route = "/api/v1/fortunes/columns?";
        for (String query : new String[]{"sign=nope&date=2026-12-10", "sign=aries&date=2026-02-29",
                "sign=aries", "date=2026-12-10"}) {
            ResponseEntity<JsonNode> response = http.getForEntity(route + query, JsonNode.class);
            assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
            assertEquals("INVALID_FORTUNE_REQUEST", response.getBody().path("code").asText());
        }
    }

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
        assertEquals("zodiac-daily-v2", body.path("ruleVersion").asText());
        JsonNode highlights = body.path("highlights");
        for (String key : new String[]{"keyword", "favor", "avoid", "color", "luckySign", "direction", "item"}) {
            assertFalse(key, highlights.path(key).asText().isEmpty());
        }
        assertTrue(highlights.path("number").asInt() > 0);
        assertEquals(6, highlights.path("scores").size());
        for (JsonNode score : highlights.path("scores")) {
            assertTrue(score.isInt() && score.asInt() >= 0 && score.asInt() <= 100);
        }
        for (String section : new String[]{"overall", "work", "relationships"}) {
            assertFalse(body.path(section).path("summary").asText().isEmpty());
            assertFalse(body.path(section).path("advice").asText().isEmpty());
        }
        assertFalse(body.has("birthDate"));
    }

    @Test
    public void sharedDateMatchesBirthdayReadingForEverySign() {
        for (ZodiacSign sign : ZodiacSign.values()) {
            String url = DailyFortuneController.PATH + "?sign=" + sign.name() + "&date=2026-12-05&timezone=UTC";
            ResponseEntity<JsonNode> response = http.getForEntity(url, JsonNode.class);
            assertEquals(HttpStatus.OK, response.getStatusCode());
            assertEquals(sign.name(), response.getBody().path("zodiacSign").asText());
            assertEquals("UTC", response.getBody().path("timezone").asText());
            assertEquals("2026-12-05", response.getBody().path("date").asText());
        }
        JsonNode byBirth = post("{\"birthDate\":\"2000-02-29\",\"targetDate\":\"2026-12-05\"}").getBody();
        assertEquals(byBirth, http.getForObject(DailyFortuneController.PATH
                + "?sign=pisces&date=2026-12-05", JsonNode.class));
    }

    @Test
    public void rejectsInvalidSharedFortuneFields() {
        for (String query : new String[]{"sign=nope&date=2026-12-05", "sign=aries&date=2026-02-29",
                "sign=aries&date=2026-12-05&timezone=Unknown/Zone"}) {
            ResponseEntity<JsonNode> response = http.getForEntity(DailyFortuneController.PATH + "?" + query, JsonNode.class);
            assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
            assertEquals("INVALID_FORTUNE_REQUEST", response.getBody().path("code").asText());
        }
    }

    @Test
    public void looksUpZodiacByBirthdayWithoutCredentials() {
        assertZodiac("2000-03-20", "PISCES", "双鱼座");
        assertZodiac("2000-03-21", "ARIES", "白羊座");
        assertZodiac("2000-01-01", "CAPRICORN", "摩羯座");
        assertZodiac("2000-02-29", "PISCES", "双鱼座");
    }

    @Test
    public void rejectsInvalidBirthdaysInZodiacLookup() {
        for (String body : new String[]{"{}", "{\"birthDate\":\"2025-02-29\"}",
                "{\"birthDate\":\"2000-2-29\"}", "{\"birthDate\":\"9999-01-01\"}"}) {
            ResponseEntity<JsonNode> response = postJson("/api/v1/zodiac/lookup", body);
            assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
            assertEquals("INVALID_FORTUNE_REQUEST", response.getBody().path("code").asText());
        }
    }

    private void assertZodiac(String birthDate, String sign, String name) {
        ResponseEntity<JsonNode> response = postJson("/api/v1/zodiac/lookup",
                "{\"birthDate\":\"" + birthDate + "\"}");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(sign, response.getBody().path("zodiacSign").asText());
        assertEquals(name, response.getBody().path("zodiacName").asText());
        assertEquals(2, response.getBody().size());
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
        return postJson(DailyFortuneController.PATH, request);
    }

    private ResponseEntity<JsonNode> postJson(String path, String request) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        return http.postForEntity(path, new HttpEntity<>(request, headers), JsonNode.class);
    }
}
