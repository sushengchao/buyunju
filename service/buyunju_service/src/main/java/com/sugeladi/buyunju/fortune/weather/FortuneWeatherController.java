package com.sugeladi.buyunju.fortune.weather;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.UserProfileDTO;
import com.sugeladi.buyunju.fortune.DailyFortuneService;
import com.sugeladi.buyunju.fortune.weather.OpenMeteoClient.Forecast;
import com.sugeladi.buyunju.fortune.weather.OpenMeteoClient.Location;
import com.sugeladi.buyunju.fortune.weather.WeatherAdvice.Activity;
import com.sugeladi.buyunju.profile.UserProfileService;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import com.sugeladi.buyunju.util.JwtUtils;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

@RestController
public class FortuneWeatherController {
    public static final String CITY_PATH = "/api/v1/weather/locations";
    public static final String WEATHER_PATH = "/api/v1/fortunes/weather";

    private final OpenMeteoClient weather;
    private final DailyFortuneService daily;
    private final UserProfileService profiles;
    private final FortuneHistoryStore history;
    private final JwtUtils tokens;
    private final ObjectMapper json;

    public FortuneWeatherController(OpenMeteoClient weather, DailyFortuneService daily, UserProfileService profiles,
                                    FortuneHistoryStore history, JwtUtils tokens, ObjectMapper json) {
        this.weather = weather;
        this.daily = daily;
        this.profiles = profiles;
        this.history = history;
        this.tokens = tokens;
        this.json = json;
    }

    @GetMapping(CITY_PATH)
    public ObjectNode locations(@RequestParam("q") String query) {
        String city = query.trim();
        int length = city.codePointCount(0, city.length());
        if (length < 2 || length > 80) throw WeatherFortuneException.invalid("请输入 2 至 80 个字符的城市名称。");
        ObjectNode result = json.createObjectNode();
        // Only city search needs coordinates. Keep them out of saved weather snapshots.
        com.fasterxml.jackson.databind.node.ArrayNode locations = result.putArray("locations");
        for (Location location : weather.search(city)) {
            ObjectNode item = json.valueToTree(location);
            locations.add(item.put("latitude", location.latitude).put("longitude", location.longitude));
        }
        return result;
    }

    @PostMapping(WEATHER_PATH)
    public ResponseEntity<ObjectNode> analyze(@RequestBody Input input,
                                              @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        String username = tokens.parse(authorization);
        if (authorization != null && (username == null || username.isEmpty())) {
            throw new WeatherFortuneException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "登录已过期，请重新登录。");
        }
        if (input.locationId == null || input.locationId < 1) throw WeatherFortuneException.invalid("请先选择城市。");
        Activity activity;
        try {
            activity = input.activity == null ? Activity.GENERAL : Activity.valueOf(input.activity);
        } catch (IllegalArgumentException exception) {
            throw WeatherFortuneException.invalid("请选择有效的活动安排。");
        }
        if (input.sign != null && input.birthDate != null) {
            throw WeatherFortuneException.invalid("星座和公历生日只需提供一项。");
        }
        UserProfileDTO profile = username == null ? null : profiles.get(username);
        String birthDate = input.birthDate;
        if (birthDate == null && profile != null) birthDate = profile.birthDate;
        if (birthDate == null && input.sign == null) throw WeatherFortuneException.invalid("请选择星座或输入公历生日。");

        Location location = weather.location(input.locationId);
        LocalDate today = LocalDate.now(ZoneId.of(location.timezone));
        DailyFortuneDTO base;
        try {
            base = input.sign == null
                    ? daily.generate(new DailyFortuneRequest(birthDate, today.toString(), location.timezone))
                    : daily.forSign(input.sign, today.toString(), location.timezone);
        } catch (IllegalArgumentException exception) {
            throw WeatherFortuneException.invalid(exception.getMessage());
        }
        Forecast forecast = weather.forecast(location, today);
        ObjectNode result = json.createObjectNode().put("activity", activity.name()).put("createdAt", Instant.now().toString());
        result.set("location", json.valueToTree(location));
        result.set("weather", json.valueToTree(forecast));
        if (profile != null && input.birthDate != null && !input.birthDate.equals(profile.birthDate)) profile = null;
        result.set("reading", json.valueToTree(WeatherAdvice.combine(base, forecast, activity, profile)));
        if (username != null && !input.preview) result.put("historyId", Long.toString(history.save(username, result)));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    public static class Input {
        public Long locationId;
        public String birthDate;
        public String sign;
        public boolean preview;
        public String activity;
    }
}
