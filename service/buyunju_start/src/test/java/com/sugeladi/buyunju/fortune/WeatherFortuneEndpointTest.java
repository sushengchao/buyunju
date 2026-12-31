package com.sugeladi.buyunju.fortune;

import com.fasterxml.jackson.databind.JsonNode;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import org.junit.AfterClass;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit4.SpringRunner;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.Date;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

@RunWith(SpringRunner.class)
@ContextConfiguration(initializers = WeatherFortuneEndpointTest.WeatherFixture.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "server.address=127.0.0.1", "spring.datasource.url=jdbc:h2:mem:weatherfortunes;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.validation-query=SELECT 1", "spring.datasource.initialization-mode=always",
        "spring.datasource.schema=classpath:db/auth-schema.sql,classpath:db/fortune-history-schema.sql",
        "buyunju.auth.jwt-secret=AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="
})
public class WeatherFortuneEndpointTest {
    private static final AtomicInteger LOCATION_LOOKUPS = new AtomicInteger();
    private static final String WEATHER = "/api/v1/fortunes/weather";
    private static final String HISTORY = "/api/v1/me/fortune-history";
    private static final byte[] KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");
    private static final String LOCATION = "{\"id\":1796236,\"name\":\"上海\",\"admin1\":\"上海市\",\"country\":\"中国\","
            + "\"latitude\":31.22,\"longitude\":121.46,\"timezone\":\"Asia/Shanghai\"}";
    private static final Pattern DATE_PARAM = Pattern.compile("(?:^|&)start_date=(\\d{4}-\\d{2}-\\d{2})(?:&|$)");
    private static HttpServer upstream;

    @Autowired private TestRestTemplate http;
    @Autowired private JdbcTemplate jdbc;

    @Before
    public void resetAccounts() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setOutputStreaming(false);
        http.getRestTemplate().setRequestFactory(factory);
        jdbc.update("DELETE FROM auth_account");
        jdbc.update("INSERT INTO auth_account (username, password_hash) VALUES ('reader', 'fixture'), ('other', 'fixture')");
        jdbc.update("INSERT INTO user_profile (username, birth_date, hobbies) VALUES ('reader', '1996-04-08', '[]')");
    }

    @AfterClass
    public static void stopWeatherFixture() {
        if (upstream != null) upstream.stop(0);
    }

    @Test
    public void guestCanSearchAndGetWeatherDrivenAdvice() {
        int lookupsBeforeSearch = LOCATION_LOOKUPS.get();
        ResponseEntity<JsonNode> cities = http.getForEntity("/api/v1/weather/locations?q={city}", JsonNode.class, "上海");
        assertEquals(HttpStatus.OK, cities.getStatusCode());
        assertEquals(1796236, cities.getBody().path("locations").get(0).path("id").asInt());
        assertEquals(31.22, cities.getBody().at("/locations/0/latitude").asDouble(), 0.0001);
        assertEquals(121.46, cities.getBody().at("/locations/0/longitude").asDouble(), 0.0001);
        assertEquals("Asia/Shanghai", cities.getBody().at("/locations/0/timezone").asText());

        JsonNode result = successfulReading("{\"locationId\":1796236,\"birthDate\":\"1996-04-08\",\"activity\":\"OUTDOORS\"}", null);
        assertEquals(lookupsBeforeSearch, LOCATION_LOOKUPS.get());
        assertFalse(result.path("location").has("latitude"));
        assertFalse(result.path("location").has("longitude"));
        assertEquals(LocalDate.now(ZoneId.of("Asia/Shanghai")).toString(), result.path("reading").path("date").asText());
        assertEquals("ARIES", result.path("reading").path("zodiacSign").asText());
        assertEquals(95, result.path("weather").path("precipitationProbability").asInt());
        assertTrue(result.path("reading").path("overall").path("advice").asText().contains("室内"));
        assertFalse(result.hasNonNull("historyId"));
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(HISTORY, JsonNode.class).getStatusCode());
    }

    @Test
    public void previewsPersonalizeOnlyTheOwnersSignWithoutCreatingHistory() {
        jdbc.update("UPDATE user_profile SET occupation = ?, hobbies = ? WHERE username = 'reader'",
                "程序员", "[\"摄影\"]");
        String path = "/api/v1/fortunes/daily?sign=ARIES&date=2026-12-11";
        JsonNode personal = history(path, HttpMethod.GET, "reader").getBody();
        assertTrue(personal.path("personal").path("work").asText().contains("代码"));
        assertTrue(personal.path("personal").path("leisure").asText().contains("摄影"));
        assertFalse(http.getForObject(path, JsonNode.class).hasNonNull("personal"));
        assertFalse(history(path.replace("ARIES", "LEO"), HttpMethod.GET, "reader").getBody().hasNonNull("personal"));
        JsonNode weather = successfulReading("{\"locationId\":1796236,\"preview\":true}", "reader");
        assertFalse(weather.has("historyId"));
        assertTrue(weather.at("/reading/personal/leisure").asText().contains("室内"));
        JsonNode guest = successfulReading("{\"locationId\":1796236,\"sign\":\"aries\",\"preview\":true}", null);
        assertEquals(weather.at("/reading/highlights"), guest.at("/reading/highlights"));
        assertTrue(guest.at("/reading/highlights/scores/overall").asInt() > 0);
        assertFalse(guest.path("reading").hasNonNull("personal"));
        assertEquals(0, history(HISTORY, HttpMethod.GET, "reader").getBody().path("items").size());
    }

    @Test
    public void savesSnapshotsFromProfileBirthdayAndIsolatesHistory() {
        JsonNode older = successfulReading("{\"locationId\":1796236}", "reader");
        assertEquals("ARIES", older.path("reading").path("zodiacSign").asText());
        String olderId = older.path("historyId").asText();
        JsonNode newer = successfulReading("{\"locationId\":1796236,\"activity\":\"COMMUTE\"}", "reader");
        String newerId = newer.path("historyId").asText();

        JsonNode page = history(HISTORY + "?limit=1", HttpMethod.GET, "reader").getBody();
        assertEquals(newerId, page.path("items").get(0).path("id").asText());
        assertEquals(newerId, page.path("nextBefore").asText());
        JsonNode next = history(HISTORY + "?limit=1&before=" + newerId, HttpMethod.GET, "reader").getBody();
        assertEquals(olderId, next.path("items").get(0).path("id").asText());

        assertEquals(0, history(HISTORY + "?city=London", HttpMethod.GET, "reader").getBody().path("items").size());
        assertEquals(0, history(HISTORY + "?date=2000-01-01", HttpMethod.GET, "reader").getBody().path("items").size());
        String detail = HISTORY + "/" + olderId;
        assertEquals(HttpStatus.NOT_FOUND, history(detail, HttpMethod.GET, "other").getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, history(detail, HttpMethod.DELETE, "other").getStatusCode());
        assertEquals(older, history(detail, HttpMethod.GET, "reader").getBody());
        assertEquals(HttpStatus.NO_CONTENT, history(detail, HttpMethod.DELETE, "reader").getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND, history(detail, HttpMethod.GET, "reader").getStatusCode());
    }

    @Test
    public void providerFailureDoesNotCreateHistoryOrInventForecast() {
        ResponseEntity<JsonNode> result = read("{\"locationId\":999,\"birthDate\":\"1996-04-08\"}", "reader");
        assertEquals(HttpStatus.BAD_GATEWAY, result.getStatusCode());
        assertEquals("WEATHER_UNAVAILABLE", result.getBody().path("code").asText());
        assertEquals(0, history(HISTORY, HttpMethod.GET, "reader").getBody().path("items").size());
    }

    private JsonNode successfulReading(String body, String username) {
        ResponseEntity<JsonNode> result = read(body, username);
        assertEquals(HttpStatus.OK, result.getStatusCode());
        return result.getBody();
    }

    @Test
    public void relationshipChangesAdviceAndExplainsScores() {
        String path = "/api/v1/zodiac/compatibility?sign=ARIES&with=LEO&relation=";
        JsonNode pair = http.getForObject(path + "WORK", JsonNode.class).path("comparison");
        assertEquals(4, pair.path("dimensions").size());
        assertTrue(pair.path("yourAdvice").asText().contains("任务"));
        assertFalse(pair.path("theirAdvice").asText().equals(http.getForObject(path + "LOVE", JsonNode.class)
                .path("comparison").path("theirAdvice").asText()));
        assertEquals(HttpStatus.BAD_REQUEST, http.getForEntity(path + "BAD", JsonNode.class).getStatusCode());
    }

    @Test
    public void equalStarMatchesPrioritizeTheRelationshipFocus() {
        String path = "/api/v1/zodiac/compatibility?sign=ARIES&with=LEO&relation=";
        JsonNode love = http.getForObject(path + "LOVE", JsonNode.class);
        JsonNode friends = http.getForObject(path + "FRIEND", JsonNode.class);
        assertEquals("LEO", love.at("/matches/0/zodiacSign").asText());
        assertEquals("SAGITTARIUS", friends.at("/matches/0/zodiacSign").asText());
        assertEquals(5, love.at("/comparison/dimensions/情感支持").asInt());
        assertEquals(4, love.at("/comparison/dimensions/生活节奏").asInt());
        assertEquals(love.at("/comparison/stars"), friends.at("/comparison/stars"));
    }

    @Test
    public void calendarMatchesDailyIncludingLeapDay() {
        JsonNode month = http.getForObject("/api/v1/fortunes/calendar?sign=LEO&month=2024-02", JsonNode.class);
        assertEquals(29, month.size());
        JsonNode daily = http.getForObject("/api/v1/fortunes/daily?sign=LEO&date=2024-02-29", JsonNode.class);
        assertEquals(daily.path("date"), month.at("/28/date"));
        assertEquals(daily.at("/overall/advice"), month.at("/28/advice"));
        assertEquals(daily.at("/highlights/keyword"), month.at("/28/keyword"));
        assertEquals(daily.at("/highlights/scores"), month.at("/28/scores"));
        for (String args : new String[]{"month=2024-13", "month=2024-2", "month=2024-02&timezone=Invalid/Zone"}) {
            assertEquals(HttpStatus.BAD_REQUEST, http.getForEntity(
                    "/api/v1/fortunes/calendar?sign=LEO&" + args, JsonNode.class).getStatusCode());
        }
    }

    private ResponseEntity<JsonNode> putMine(String url, String data) {
        HttpHeaders auth = headers("reader");
        auth.setContentType(MediaType.APPLICATION_JSON);
        return http.exchange(url, HttpMethod.PUT, new HttpEntity<>(data, auth), JsonNode.class);
    }

    @Test
    public void taskCheckInsArePrivateAndScopedToOnePairAndSevenDays() {
        String pair = "/api/v1/me/pair-tasks/LEO/ARIES/FRIEND/";
        String day = pair + "2024-02-29";
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(day, JsonNode.class).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, putMine(pair + "2024-02-30", "{}").getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, putMine(pair + "2099-02-01", "{}").getStatusCode());
        for (int i = 0; i < 2; i++) assertEquals(HttpStatus.OK, putMine(day, "{}").getStatusCode());
        assertEquals(1, history(pair + "2024-03-06", HttpMethod.GET, "reader").getBody().size());
        assertEquals(0, history(pair + "2024-03-07", HttpMethod.GET, "reader").getBody().size());
        assertEquals(0, history(day.replace("FRIEND", "WORK"), HttpMethod.GET, "reader").getBody().size());
        assertEquals(0, history(day, HttpMethod.GET, "other").getBody().size());
        history(day, HttpMethod.DELETE, "other");
        assertEquals("2024-02-29", history(day, HttpMethod.GET, "reader").getBody().get(0).asText());
        assertEquals(HttpStatus.NO_CONTENT, history(day, HttpMethod.DELETE, "reader").getStatusCode());
        assertEquals(0, history(day, HttpMethod.GET, "reader").getBody().size());
    }

    @Test
    public void weeklyReviewRequiresLoginConsentAndOneWeekOfNotes() {
        String url = "/api/v1/me/journal/review";
        HttpHeaders auth = headers("reader");
        auth.setContentType(MediaType.APPLICATION_JSON);
        String input = "{\"consent\":true,\"notes\":{\"2024-02-29\":\"散步\",\"2024-03-06\":\"看花\"}}";
        assertEquals(HttpStatus.UNAUTHORIZED, http.postForEntity(url, input, String.class).getStatusCode());
        for (String wrong : new String[]{input.replace("true", "false"), input.replace("03-06", "03-07"),
                input.replace("看花", " "), input.replace("02-29", "02-30")}) {
            assertEquals(HttpStatus.BAD_REQUEST, http.postForEntity(url, new HttpEntity<>(wrong, auth), String.class).getStatusCode());
        }
        ResponseEntity<JsonNode> result = http.postForEntity(url, new HttpEntity<>(input, auth), JsonNode.class);
        assertEquals(HttpStatus.OK, result.getStatusCode());
        assertEquals("builtin", result.getBody().path("source").asText());
        assertFalse(result.getBody().toString().contains("散步"));
    }

    @Test
    public void annualReviewScopesTheYearAndNeverReturnsNoteText() {
        String path = "/api/v1/me/journal";
        String year = path + "/annual?year=";
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(year + "2024", JsonNode.class).getStatusCode());
        for (String invalid : new String[]{"99", "2024-12", "10000"}) {
            assertEquals(HttpStatus.BAD_REQUEST, history(year + invalid, HttpMethod.GET, "reader").getStatusCode());
        }
        putMine(path + "/LEO/2023-12-31", "{\"note\":\"previous year\"}");
        putMine(path + "/LEO/2024-01-01", "{\"note\":\"private text\",\"mood\":4,\"helpful\":false}");
        putMine(path + "/ARIES/2024-02-29", "{\"favorite\":true}");
        putMine(path + "/LEO/2024-02-29", "{\"note\":\"   \",\"helpful\":true}");
        putMine(path + "/LEO/2024-12-31", "{\"mood\":2}");
        putMine(path + "/LEO/2025-01-01", "{\"mood\":1}");
        ResponseEntity<JsonNode> response = history(year + "2024", HttpMethod.GET, "reader");
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        JsonNode rows = response.getBody();
        assertEquals(4, rows.size());
        assertEquals("2024-01-01", rows.at("/0/date").asText());
        assertTrue(rows.at("/0/hasNote").asBoolean());
        assertTrue(rows.at("/0/helpful").isBoolean());
        assertFalse(rows.at("/0/helpful").asBoolean());
        assertEquals("ARIES", rows.at("/1/sign").asText());
        assertTrue(rows.at("/1/favorite").asBoolean());
        assertTrue(rows.at("/1/mood").isNull());
        assertFalse(rows.at("/2/hasNote").asBoolean());
        assertEquals("2024-12-31", rows.at("/3/date").asText());
        for (JsonNode row : rows) assertFalse(row.has("note"));
        assertFalse(rows.toString().contains("private text"));
        assertEquals(0, history(year + "2024", HttpMethod.GET, "other").getBody().size());
    }

    @Test
    public void journalAndFavoritesStayPrivate() {
        String path = "/api/v1/me/journal";
        String day = path + "/LEO/2024-02-29";
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(path, JsonNode.class).getStatusCode());
        assertEquals(HttpStatus.OK, putMine(day, "{\"mood\":4,\"note\":\"散步\",\"helpful\":true,\"favorite\":true}").getStatusCode());
        assertEquals("散步", history(path + "?favorites=true", HttpMethod.GET, "reader").getBody().at("/0/note").asText());
        assertEquals(0, history(path, HttpMethod.GET, "other").getBody().size());
        assertEquals(HttpStatus.NOT_FOUND, history(day, HttpMethod.DELETE, "other").getStatusCode());
        assertEquals(0, history(path + "?month=2024-03", HttpMethod.GET, "reader").getBody().size());
        assertEquals(4, history(path + "?month=2024-02", HttpMethod.GET, "reader").getBody().at("/0/mood").asInt());
        assertEquals(HttpStatus.BAD_REQUEST, putMine(path + "/LEO/2024-02-30", "{}").getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, putMine(day, "{\"mood\":6}").getStatusCode());
        assertEquals(HttpStatus.OK, putMine(day, "{\"note\":\"改写\"}").getStatusCode());
        assertEquals(0, history(path + "?favorites=true", HttpMethod.GET, "reader").getBody().size());
        assertEquals(1, history(path, HttpMethod.GET, "reader").getBody().size());
        assertEquals(HttpStatus.NO_CONTENT, history(day, HttpMethod.DELETE, "reader").getStatusCode());
        assertEquals(0, history(path, HttpMethod.GET, "reader").getBody().size());
    }

    @Test
    public void contactsBelongToAccount() {
        String path = "/api/v1/me/contacts";
        assertEquals(HttpStatus.OK, putMine(path, "{\"name\":\"小风\",\"sign\":\"LEO\",\"relation\":\"WORK\"}").getStatusCode());
        JsonNode first = history(path, HttpMethod.GET, "reader").getBody().path(0);
        assertEquals("小风", first.path("name").asText());
        assertEquals(1, putMine(path, "{\"name\":\"小风\",\"sign\":\"LEO\",\"relation\":\"FAMILY\"}").getBody().size());
        assertEquals("FAMILY", history(path, HttpMethod.GET, "reader").getBody().at("/0/relation").asText());
        String url = path + "/" + first.path("id").asText();
        assertEquals(HttpStatus.NOT_FOUND, history(url, HttpMethod.DELETE, "other").getStatusCode());
        assertEquals(HttpStatus.NO_CONTENT, history(url, HttpMethod.DELETE, "reader").getStatusCode());
    }

    private ResponseEntity<JsonNode> read(String body, String username) {
        HttpHeaders headers = headers(username);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return http.postForEntity(WEATHER, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> history(String path, HttpMethod method, String username) {
        return http.exchange(path, method, new HttpEntity<>(headers(username)), JsonNode.class);
    }

    private HttpHeaders headers(String username) {
        HttpHeaders headers = new HttpHeaders();
        if (username != null) {
            String token = Jwts.builder().setSubject(username).setExpiration(new Date(System.currentTimeMillis() + 60000))
                    .signWith(SignatureAlgorithm.HS256, KEY).compact();
            headers.set("Authorization", "Bearer " + token);
        }
        return headers;
    }

    public static class WeatherFixture implements ApplicationContextInitializer<ConfigurableApplicationContext> {
        @Override
        public void initialize(ConfigurableApplicationContext context) {
            try {
                upstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
                upstream.createContext("/v1/search", request -> send(request, 200, "{\"results\":[" + LOCATION + "]}"));
                upstream.createContext("/v1/get", request -> {
                    LOCATION_LOOKUPS.incrementAndGet();
                    String query = request.getRequestURI().getRawQuery();
                    send(request, 200, query.contains("id=999") ? LOCATION.replace("31.22", "32.22").replace("1796236", "999") : LOCATION);
                });
                upstream.createContext("/v1/forecast", request -> {
                    String query = request.getRequestURI().getRawQuery();
                    Matcher matcher = DATE_PARAM.matcher(query);
                    if (query.contains("32.22") || !matcher.find()) {
                        send(request, 503, "{}");
                        return;
                    }
                    send(request, 200, "{\"daily\":{\"time\":[\"" + matcher.group(1) + "\"],\"weather_code\":[95],"
                            + "\"temperature_2m_min\":[11.0],\"temperature_2m_max\":[17.0],"
                            + "\"precipitation_probability_max\":[95],\"wind_speed_10m_max\":[24.0]}}");
                });
                upstream.start();
                String base = "http://127.0.0.1:" + upstream.getAddress().getPort();
                TestPropertyValues.of("buyunju.weather.geocoding-base=" + base, "buyunju.weather.forecast-base=" + base)
                        .applyTo(context);
            } catch (IOException exception) {
                throw new IllegalStateException(exception);
            }
        }

        private static void send(HttpExchange exchange, int status, String body) throws IOException {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
            exchange.sendResponseHeaders(status, bytes.length);
            try (java.io.OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        }
    }
}
