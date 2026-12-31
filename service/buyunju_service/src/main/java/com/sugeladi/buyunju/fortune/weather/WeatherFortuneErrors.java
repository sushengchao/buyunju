package com.sugeladi.buyunju.fortune.weather;

import org.springframework.beans.TypeMismatchException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice(assignableTypes = {FortuneWeatherController.class, FortuneHistoryController.class})
public class WeatherFortuneErrors {
    @ExceptionHandler(WeatherFortuneException.class)
    public ResponseEntity<Map<String, String>> request(WeatherFortuneException exception) {
        ResponseEntity.BodyBuilder response = ResponseEntity.status(exception.status).cacheControl(CacheControl.noStore());
        if (exception.status == HttpStatus.UNAUTHORIZED) response.header(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        return response.body(error(exception.code, exception.getMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingServletRequestParameterException.class, TypeMismatchException.class})
    public ResponseEntity<Map<String, String>> invalid() {
        return request(WeatherFortuneException.invalid("请求格式或参数有误。"));
    }

    private static Map<String, String> error(String code, String message) {
        Map<String, String> result = new LinkedHashMap<>();
        result.put("code", code);
        result.put("message", message);
        return result;
    }
}
