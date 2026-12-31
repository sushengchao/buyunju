package com.sugeladi.buyunju.fortune.weather;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Component
public class OpenMeteoClient {
    private static final String DAILY_FIELDS = "weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max";
    private static final int MAX_CACHED_LOCATIONS = 128;
    private static final long LOCATION_CACHE_TTL = TimeUnit.MINUTES.toNanos(30);
    private final RestTemplate http;
    private final String geocodingBase;
    private final String forecastBase;
    private final String apiKey;
    private final Map<Long, CachedLocation> locationCache = Collections.synchronizedMap(
            new LinkedHashMap<Long, CachedLocation>(16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Long, CachedLocation> eldest) {
                    return size() > MAX_CACHED_LOCATIONS;
                }
            });

    public OpenMeteoClient(@Value("${buyunju.weather.geocoding-base:https://geocoding-api.open-meteo.com}") String geocodingBase,
                           @Value("${buyunju.weather.forecast-base:https://api.open-meteo.com}") String forecastBase,
                           @Value("${buyunju.weather.api-key:}") String apiKey) {
        this.geocodingBase = geocodingBase;
        this.forecastBase = forecastBase;
        this.apiKey = apiKey;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2500);
        factory.setReadTimeout(4000);
        this.http = new RestTemplate(factory);
    }

    List<Location> search(String city) {
        URI uri = at(geocodingBase, "/v1/search").queryParam("name", "{city}")
                .queryParam("count", 8).queryParam("language", "zh").encode().buildAndExpand(city).toUri();
        List<Location> results = new ArrayList<>();
        for (JsonNode item : get(uri, false).path("results")) {
            Location location = Location.from(item);
            if (location != null) {
                results.add(location);
                remember(location);
            }
        }
        return results;
    }

    Location location(long id) {
        CachedLocation known = locationCache.get(id);
        if (known != null && System.nanoTime() - known.cachedAt < LOCATION_CACHE_TTL) return known.location;
        URI uri = at(geocodingBase, "/v1/get").queryParam("id", id).queryParam("language", "zh").build().encode().toUri();
        Location location = Location.from(get(uri, true));
        if (location == null || location.id != id) throw WeatherFortuneException.unavailable();
        remember(location);
        return location;
    }

    private void remember(Location location) {
        locationCache.put(location.id, new CachedLocation(location));
    }

    Forecast forecast(Location location, LocalDate date) {
        URI uri = at(forecastBase, "/v1/forecast").queryParam("latitude", location.latitude)
                .queryParam("longitude", location.longitude).queryParam("timezone", location.timezone)
                .queryParam("start_date", date).queryParam("end_date", date).queryParam("daily", DAILY_FIELDS)
                .queryParam("temperature_unit", "celsius").queryParam("wind_speed_unit", "kmh").build().encode().toUri();
        JsonNode daily = get(uri, false).path("daily");
        JsonNode code = daily.path("weather_code").path(0);
        if (!date.toString().equals(daily.path("time").path(0).asText()) || !code.isIntegralNumber()) {
            throw WeatherFortuneException.unavailable();
        }
        return new Forecast(code.intValue(), number(daily, "temperature_2m_min"), number(daily, "temperature_2m_max"),
                number(daily, "precipitation_probability_max"), number(daily, "wind_speed_10m_max"));
    }

    private UriComponentsBuilder at(String base, String path) {
        UriComponentsBuilder uri = UriComponentsBuilder.fromHttpUrl(base).path(path);
        return apiKey.isEmpty() ? uri : uri.queryParam("apikey", apiKey);
    }

    private JsonNode get(URI uri, boolean locationLookup) {
        try {
            JsonNode result = http.getForObject(uri, JsonNode.class);
            if (result == null || !result.isObject() || result.path("error").asBoolean()) {
                throw WeatherFortuneException.unavailable();
            }
            return result;
        } catch (HttpClientErrorException exception) {
            if (locationLookup && exception.getStatusCode() == HttpStatus.NOT_FOUND) {
                throw new WeatherFortuneException(HttpStatus.NOT_FOUND, "CITY_NOT_FOUND", "该城市不可用，请重新搜索。");
            }
            throw WeatherFortuneException.unavailable();
        } catch (RestClientException exception) {
            throw WeatherFortuneException.unavailable();
        }
    }

    private static Double number(JsonNode daily, String field) {
        JsonNode value = daily.path(field).path(0);
        return value.isNumber() && Double.isFinite(value.doubleValue()) ? value.doubleValue() : null;
    }

    private static final class CachedLocation {
        private final Location location;
        private final long cachedAt = System.nanoTime();

        private CachedLocation(Location location) {
            this.location = location;
        }
    }

    static final class Location {
        public final long id;
        public final String name;
        public final String region;
        public final String district;
        public final String county;
        public final String country;
        public final String timezone;
        final double latitude;
        final double longitude;

        private Location(JsonNode data) {
            id = data.path("id").asLong();
            name = data.path("name").asText();
            region = data.path("admin1").asText();
            district = data.path("admin2").asText();
            county = data.path("admin3").asText();
            country = data.path("country").asText();
            timezone = data.path("timezone").asText();
            latitude = data.path("latitude").asDouble(Double.NaN);
            longitude = data.path("longitude").asDouble(Double.NaN);
        }

        static Location from(JsonNode data) {
            Location place = new Location(data);
            if (place.id < 1 || place.name.isEmpty() || !(Math.abs(place.latitude) <= 90)
                    || !(Math.abs(place.longitude) <= 180)) return null;
            try {
                ZoneId.of(place.timezone);
                return place;
            } catch (DateTimeException invalidTimezone) {
                return null;
            }
        }
    }

    static final class Forecast {
        public final int code;
        public final String condition;
        public final Double minTempC;
        public final Double maxTempC;
        public final Double precipitationProbability;
        public final Double maxWindKmh;
        public final String source = "Open-Meteo";

        Forecast(int code, Double min, Double max, Double precipitation, Double wind) {
            this.code = code;
            this.condition = WeatherAdvice.condition(code);
            this.minTempC = min;
            this.maxTempC = max;
            this.precipitationProbability = precipitation;
            this.maxWindKmh = wind;
        }
    }
}
