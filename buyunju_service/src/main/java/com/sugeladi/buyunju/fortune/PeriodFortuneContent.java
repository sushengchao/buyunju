package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;
import com.sugeladi.buyunju.dto.PeriodFortuneDTO;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

enum PeriodFortuneContent {
    WEEK("week", "weekly.tsv"),
    MONTH("month", "monthly.tsv");

    private final String code;
    private final Map<ZodiacSign, List<Reading>> readings = new EnumMap<>(ZodiacSign.class);

    PeriodFortuneContent(String code, String filename) {
        this.code = code;
        for (String[] fields : FortuneEditorial.readRows(filename, 7)) {
            ZodiacSign sign = ZodiacSign.valueOf(fields[0]);
            readings.computeIfAbsent(sign, key -> new ArrayList<>()).add(new Reading(fields));
        }
        for (ZodiacSign sign : ZodiacSign.values()) {
            if (!readings.containsKey(sign) || readings.get(sign).size() != 3) {
                throw new IllegalStateException("Expected three readings for " + sign + " in " + filename);
            }
        }
    }

    static PeriodFortuneContent parse(String code) {
        for (PeriodFortuneContent period : values()) {
            if (period.code.equals(code)) return period;
        }
        throw new DailyFortuneService.InvalidRequestException("period 必须为 week 或 month。");
    }

    PeriodFortuneDTO forDate(LocalDate date, ZoneId timezone, ZodiacSign sign) {
        LocalDate start = this == WEEK
                ? date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)) : date.withDayOfMonth(1);
        LocalDate end = this == WEEK ? start.plusDays(6) : start.with(TemporalAdjusters.lastDayOfMonth());
        long cycle = this == WEEK ? ChronoUnit.WEEKS.between(LocalDate.of(1970, 1, 5), start)
                : (long) start.getYear() * 12 + start.getMonthValue() - 1;
        List<Reading> variants = readings.get(sign);
        Reading reading = variants.get((int) Math.floorMod(cycle, (long) variants.size()));
        return new PeriodFortuneDTO(code, start.toString(), end.toString(), timezone.getId(), sign.name(),
                sign.getDisplayName(), reading.overall, reading.work, reading.relationships);
    }

    private static final class Reading {
        private final Section overall;
        private final Section work;
        private final Section relationships;

        private Reading(String[] fields) {
            overall = new Section(fields[1], fields[2]);
            work = new Section(fields[3], fields[4]);
            relationships = new Section(fields[5], fields[6]);
        }
    }
}
