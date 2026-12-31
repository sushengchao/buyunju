package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO;
import com.sugeladi.buyunju.dto.PeriodFortuneDTO;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
        LocalDate birthDate = validateBirthDate(request.getBirthDate(), today);
        LocalDate targetDate = request.getTargetDate() == null
                ? today : parseDate(request.getTargetDate(), "targetDate");
        if (targetDate.isBefore(birthDate)) {
            throw new InvalidRequestException("targetDate 不能早于 birthDate。");
        }
        return DailyFortuneContent.forDate(targetDate, timezone, ZodiacSign.fromBirthDate(birthDate));
    }

    public ZodiacSign lookupZodiac(String birthDate) {
        LocalDate today = LocalDate.now(clock.withZone(DEFAULT_TIMEZONE));
        return ZodiacSign.fromBirthDate(validateBirthDate(birthDate, today));
    }

    private static LocalDate validateBirthDate(String value, LocalDate today) {
        if (value == null) {
            throw new InvalidRequestException("birthDate 为必填项。");
        }
        LocalDate birthDate = parseDate(value, "birthDate");
        if (birthDate.isAfter(today)) {
            throw new InvalidRequestException("birthDate 不能晚于所选时区的当天。");
        }
        return birthDate;
    }

    public DailyFortuneDTO forSign(String sign, String date, String timezone) {
        ZodiacSign zodiac = parseSign(sign);
        return DailyFortuneContent.forDate(parseDate(date, "date"), parseTimezone(timezone), zodiac);
    }

    public static final class CalendarDay {
        public final String date, keyword, advice;
        public final Map<String, Integer> scores;

        private CalendarDay(DailyFortuneDTO reading) {
            date = reading.getDate();
            keyword = reading.highlights.keyword;
            advice = reading.getOverall().getAdvice();
            scores = reading.highlights.scores;
        }
    }

    public List<CalendarDay> calendarForSign(String sign, String month, String timezone) {
        ZodiacSign zodiac = parseSign(sign);
        LocalDate first = parseDate(month + "-01", "date");
        ZoneId zone = parseTimezone(timezone);
        int length = first.lengthOfMonth();
        List<CalendarDay> days = new ArrayList<>(length);
        for (int i = 0; i < length; i++) {
            days.add(new CalendarDay(DailyFortuneContent.forDate(first.plusDays(i), zone, zodiac)));
        }
        return days;
    }

    public FortuneColumnsDTO columnsForSign(String sign, String date, String timezone) {
        ZodiacSign zodiac = parseSign(sign);
        return FortuneColumnContent.forDate(parseDate(date, "date"), parseTimezone(timezone), zodiac);
    }

    public PeriodFortuneDTO periodForSign(String sign, String period, String date, String timezone) {
        ZodiacSign zodiac = parseSign(sign);
        ZoneId zone = parseTimezone(timezone);
        LocalDate selected = date == null ? LocalDate.now(clock.withZone(zone)) : parseDate(date, "date");
        return PeriodFortuneContent.parse(period).forDate(selected, zone, zodiac);
    }

    private static ZodiacSign parseSign(String sign) {
        try {
            return ZodiacSign.valueOf(sign.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new InvalidRequestException("sign 必须是有效的星座编码。");
        }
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
