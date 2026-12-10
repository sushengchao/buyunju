package com.sugeladi.buyunju.fortune.weather;

import org.springframework.http.HttpStatus;

final class WeatherFortuneException extends RuntimeException {
    final HttpStatus status;
    final String code;

    WeatherFortuneException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    static WeatherFortuneException invalid(String message) {
        return new WeatherFortuneException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message);
    }

    static WeatherFortuneException unavailable() {
        return new WeatherFortuneException(HttpStatus.BAD_GATEWAY, "WEATHER_UNAVAILABLE", "暂时无法获取天气预报，请稍后重试或使用基础运势。");
    }
}
