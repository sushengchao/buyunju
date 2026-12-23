package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.fortune.DailyFortuneService.InvalidRequestException;
import com.sugeladi.buyunju.request.DailyFortuneRequest;
import org.junit.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Set;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

public class DailyFortuneServiceTest {
    private final DailyFortuneService service = new DailyFortuneService(
            Clock.fixed(Instant.parse("2026-12-05T16:30:00Z"), ZoneOffset.UTC));

    @Test
    public void defaultsToTodayInShanghaiForALeapDayBirthday() {
        DailyFortuneDTO fortune = generate("2000-02-29", null, null);

        assertEquals("2026-12-06", fortune.getDate());
        assertEquals("Asia/Shanghai", fortune.getTimezone());
        assertEquals("PISCES", fortune.getZodiacSign());
        assertEquals("双鱼座", fortune.getZodiacName());
    }

    @Test
    public void validatesFutureBirthdaysAgainstTheRequestedTimezone() {
        DailyFortuneDTO fortune = generate("2026-12-06", null, "Asia/Shanghai");

        assertEquals("2026-12-06", fortune.getDate());
        assertInvalidRequest("2026-12-06", null, "UTC", "birthDate");
    }

    @Test
    public void allowsTargetDateOnTheBirthday() {
        DailyFortuneDTO fortune = generate("2000-02-29", "2000-02-29", "UTC");

        assertEquals("2000-02-29", fortune.getDate());
        assertEquals("UTC", fortune.getTimezone());
    }

    @Test
    public void rejectsTargetDateBeforeTheBirthday() {
        assertInvalidRequest("2000-02-29", "2000-02-28", "UTC", "targetDate");
    }

    @Test
    public void rejectsMissingOrInvalidBirthDates() {
        assertInvalidRequest(null, null, null, "birthDate");
        assertInvalidRequest("2000-2-29", null, null, "birthDate");
        assertInvalidRequest("2001-02-29", null, null, "birthDate");
        assertInvalidRequest("0000-01-01", null, null, "birthDate");
    }

    @Test
    public void rejectsInvalidTargetDates() {
        assertInvalidRequest("2000-02-29", "2026-12-6", null, "targetDate");
        assertInvalidRequest("2000-02-29", "2026-02-29", null, "targetDate");
    }

    @Test
    public void rejectsUnknownAndBlankTimezones() {
        assertInvalidRequest("2000-02-29", null, "Invalid/Zone", "timezone");
        assertInvalidRequest("2000-02-29", null, "", "timezone");
    }

    @Test
    public void dailySectionsStayFreshAcrossAMonthAndAcrossSigns() {
        Set<String> today = new HashSet<>();
        for (ZodiacSign sign : ZodiacSign.values()) {
            Set<String> texts = new HashSet<>();
            for (int day = 0; day < 31; day++) {
                String date = LocalDate.of(2026, 12, 21).plusDays(day).toString();
                DailyFortuneDTO result = service.forSign(sign.name(), date, "UTC");
                if (day == 0) assertTrue(today.add(result.getOverall().getSummary()));
                for (DailyFortuneDTO.Section section : new DailyFortuneDTO.Section[]{
                        result.getOverall(), result.getWork(), result.getRelationships()}) {
                    assertTrue(sign + " " + date, texts.add(section.getSummary()));
                    assertTrue(sign + " " + date, texts.add(section.getAdvice()));
                }
            }
        }
    }

    @Test
    public void rotatesFortuneContentByDateAndSign() {
        DailyFortuneDTO aries = generate("2000-03-21", "2026-12-05", "UTC");
        DailyFortuneDTO sameSignAndDate = generate("1998-04-05", "2026-12-05", "UTC");
        DailyFortuneDTO nextDay = generate("2000-03-21", "2026-12-06", "UTC");
        DailyFortuneDTO taurus = generate("2000-04-20", "2026-12-05", "UTC");

        assertSameSection(aries.getOverall(), sameSignAndDate.getOverall());
        assertSameSection(aries.getWork(), sameSignAndDate.getWork());
        assertSameSection(aries.getRelationships(), sameSignAndDate.getRelationships());
        assertNotEquals(aries.getOverall().getSummary(), nextDay.getOverall().getSummary());
        assertNotEquals(aries.getOverall().getSummary(), taurus.getOverall().getSummary());
    }

    private DailyFortuneDTO generate(String birthDate, String targetDate, String timezone) {
        return service.generate(new DailyFortuneRequest(birthDate, targetDate, timezone));
    }

    private void assertInvalidRequest(String birthDate, String targetDate, String timezone, String field) {
        try {
            generate(birthDate, targetDate, timezone);
            fail("Expected an invalid request for " + field + " with birthDate=" + birthDate
                    + ", targetDate=" + targetDate + ", timezone=" + timezone);
        } catch (InvalidRequestException exception) {
            assertTrue(exception.getMessage(), exception.getMessage().startsWith(field + " "));
        }
    }

    private static void assertSameSection(DailyFortuneDTO.Section expected, DailyFortuneDTO.Section actual) {
        assertEquals(expected.getSummary(), actual.getSummary());
        assertEquals(expected.getAdvice(), actual.getAdvice());
    }
}
