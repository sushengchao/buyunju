package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import com.sugeladi.buyunju.request.ZodiacLookupRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class DailyFortuneController {
    public static final String PATH = "/api/v1/fortunes/daily";
    public static final String COLUMNS_PATH = "/api/v1/fortunes/columns";
    public static final String ZODIAC_PATH = "/api/v1/zodiac/lookup";

    private final DailyFortuneService service;

    public DailyFortuneController(DailyFortuneService service) {
        this.service = service;
    }

    @PostMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public DailyFortuneDTO daily(@RequestBody DailyFortuneRequest request) {
        return service.generate(request);
    }

    @PostMapping(path = ZODIAC_PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, String> lookupZodiac(@RequestBody ZodiacLookupRequest request) {
        ZodiacSign sign = service.lookupZodiac(request.getBirthDate());
        Map<String, String> result = new LinkedHashMap<>();
        result.put("zodiacSign", sign.name());
        result.put("zodiacName", sign.getDisplayName());
        return result;
    }

    @GetMapping(path = PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public DailyFortuneDTO bySign(@RequestParam("sign") String sign, @RequestParam("date") String date,
                                  @RequestParam(value = "timezone", required = false) String timezone) {
        return service.forSign(sign, date, timezone);
    }

    @GetMapping(path = COLUMNS_PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public FortuneColumnsDTO columns(@RequestParam("sign") String sign, @RequestParam("date") String date,
                                     @RequestParam(value = "timezone", required = false) String timezone) {
        return service.columnsForSign(sign, date, timezone);
    }

    @ExceptionHandler(DailyFortuneService.InvalidRequestException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalidRequest(DailyFortuneService.InvalidRequestException exception) {
        return error("INVALID_FORTUNE_REQUEST", exception.getMessage());
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> missingParameter(MissingServletRequestParameterException exception) {
        return error("INVALID_FORTUNE_REQUEST", exception.getParameterName() + " 为必填项。");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalidBody() {
        return error("INVALID_REQUEST_BODY", "请求体必须是有效的 JSON 对象。");
    }

    private static Map<String, String> error(String code, String message) {
        Map<String, String> body = new LinkedHashMap<>();
        body.put("code", code);
        body.put("message", message);
        return body;
    }
}
