package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO;
import com.sugeladi.buyunju.dto.PeriodFortuneDTO;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import com.sugeladi.buyunju.request.ZodiacLookupRequest;
import com.sugeladi.buyunju.profile.UserProfileService;
import com.sugeladi.buyunju.util.JwtUtils;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestHeader;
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
import java.util.ArrayList;
import java.util.List;
import java.time.YearMonth;

@RestController
public class DailyFortuneController {
    public static final String PATH = "/api/v1/fortunes/daily";
    public static final String COLUMNS_PATH = "/api/v1/fortunes/columns";
    public static final String CALENDAR_PATH = "/api/v1/fortunes/calendar";
    public static final String PERIOD_PATH = "/api/v1/fortunes/period";
    public static final String ZODIAC_PATH = "/api/v1/zodiac/lookup";

    private final DailyFortuneService service;
    private final JwtUtils tokens;
    private final UserProfileService profiles;

    public DailyFortuneController(DailyFortuneService service, JwtUtils tokens, UserProfileService profiles) {
        this.service = service;
        this.tokens = tokens;
        this.profiles = profiles;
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
    public ResponseEntity<DailyFortuneDTO> bySign(@RequestParam("sign") String sign, @RequestParam("date") String date,
            @RequestParam(value = "timezone", required = false) String timezone,
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        DailyFortuneDTO reading = service.forSign(sign, date, timezone);
        String username = tokens.parse(authorization);
        if (username != null && !username.isEmpty()) {
            reading = PersonalFortune.apply(reading, profiles.get(username), false);
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(reading);
    }

    @GetMapping(path = COLUMNS_PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public FortuneColumnsDTO columns(@RequestParam("sign") String sign, @RequestParam("date") String date,
                                     @RequestParam(value = "timezone", required = false) String timezone) {
        return service.columnsForSign(sign, date, timezone);
    }

    @GetMapping(CALENDAR_PATH)
    public List<Map<String, Object>> calendar(@RequestParam("sign") String sign, @RequestParam("month") String month,
                                              @RequestParam(value = "timezone", required = false) String timezone) {
        service.forSign(sign, month + "-01", timezone);
        YearMonth selected = YearMonth.parse(month);
        List<Map<String, Object>> days = new ArrayList<>();
        for (int day = 1; day <= selected.lengthOfMonth(); day++) {
            DailyFortuneDTO reading = service.forSign(sign, selected.atDay(day).toString(), timezone);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("date", reading.getDate());
            item.put("scores", reading.highlights.scores);
            item.put("keyword", reading.highlights.keyword);
            days.add(item);
        }
        return days;
    }

    @GetMapping(path = PERIOD_PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public PeriodFortuneDTO period(@RequestParam("sign") String sign, @RequestParam("period") String period,
                                   @RequestParam(value = "date", required = false) String date,
                                   @RequestParam(value = "timezone", required = false) String timezone) {
        return service.periodForSign(sign, period, date, timezone);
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
