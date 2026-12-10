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

        JsonNode result = successfulReading("{\"locationId\":1796236,\"birthDate\":\"1996-04-08\",\"activity\":\"OUTDOORS\"}", null);
        assertEquals(lookupsBeforeSearch, LOCATION_LOOKUPS.get());
        assertEquals(LocalDate.now(ZoneId.of("Asia/Shanghai")).toString(), result.path("reading").path("date").asText());
        assertEquals("ARIES", result.path("reading").path("zodiacSign").asText());
        assertEquals(95, result.path("weather").path("precipitationProbability").asInt());
        assertTrue(result.path("reading").path("overall").path("advice").asText().contains("室内"));
        assertFalse(result.hasNonNull("historyId"));
        assertEquals(HttpStatus.UNAUTHORIZED, http.getForEntity(HISTORY, JsonNode.class).getStatusCode());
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
