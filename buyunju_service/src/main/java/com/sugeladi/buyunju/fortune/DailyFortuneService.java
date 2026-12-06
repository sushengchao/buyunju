package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;

@Service
public class DailyFortuneService {
    private static final ZoneId DEFAULT_TIMEZONE = ZoneId.of("Asia/Shanghai");
    private static final Pattern DATE_PATTERN = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");

    private final Clock clock;

    public DailyFortuneService() {
        this(Clock.systemUTC());
    }

    DailyFortuneService(Clock clock) {
        this.clock = clock;
    }

    public DailyFortuneDTO generate(DailyFortuneRequest request) {
        ZoneId timezone = parseTimezone(request.getTimezone());
        LocalDate today = LocalDate.now(clock.withZone(timezone));
        if (request.getBirthDate() == null) {
            throw new InvalidRequestException("birthDate 为必填项。");
        }
        LocalDate birthDate = parseDate(request.getBirthDate(), "birthDate");
        if (birthDate.isAfter(today)) {
            throw new InvalidRequestException("birthDate 不能晚于所选时区的当天。");
        }
        LocalDate targetDate = request.getTargetDate() == null
                ? today : parseDate(request.getTargetDate(), "targetDate");
        if (targetDate.isBefore(birthDate)) {
            throw new InvalidRequestException("targetDate 不能早于 birthDate。");
        }
        return DailyFortuneContent.forDate(targetDate, timezone, ZodiacSign.fromBirthDate(birthDate));
    }

    private static LocalDate parseDate(String value, String field) {
        String error = field + " 必须为有效的公历日期，格式为 yyyy-MM-dd。";
        if (!DATE_PATTERN.matcher(value).matches()) {
            throw new InvalidRequestException(error);
        }
        try {
            LocalDate date = LocalDate.parse(value);
            if (date.getYear() == 0) {
                throw new InvalidRequestException(error);
            }
            return date;
        } catch (DateTimeParseException exception) {
            throw new InvalidRequestException(error);
        }
    }

    private static ZoneId parseTimezone(String value) {
        if (value == null) {
            return DEFAULT_TIMEZONE;
        }
        try {
            return ZoneId.of(value);
        } catch (DateTimeException exception) {
            throw new InvalidRequestException("timezone 必须为有效的时区，例如 Asia/Shanghai。");
        }
    }

    static class InvalidRequestException extends IllegalArgumentException {
        InvalidRequestException(String message) {
            super(message);
        }
    }
}
