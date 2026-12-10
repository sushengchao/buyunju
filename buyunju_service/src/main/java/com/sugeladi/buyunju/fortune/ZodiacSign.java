package com.sugeladi.buyunju.fortune;

import java.time.LocalDate;

public enum ZodiacSign {
    AQUARIUS(20, "水瓶座"),
    PISCES(19, "双鱼座"),
    ARIES(21, "白羊座"),
    TAURUS(20, "金牛座"),
    GEMINI(21, "双子座"),
    CANCER(21, "巨蟹座"),
    LEO(23, "狮子座"),
    VIRGO(23, "处女座"),
    LIBRA(23, "天秤座"),
    SCORPIO(24, "天蝎座"),
    SAGITTARIUS(22, "射手座"),
    CAPRICORN(22, "摩羯座");

    // 星座按开始月份从一月到十二月排列。
    private static final ZodiacSign[] SIGNS_BY_START_MONTH = values();

    private final int startDay;
    private final String displayName;

    ZodiacSign(int startDay, String displayName) {
        this.startDay = startDay;
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static ZodiacSign fromBirthDate(LocalDate birthDate) {
        int monthIndex = birthDate.getMonthValue() - 1;
        ZodiacSign current = SIGNS_BY_START_MONTH[monthIndex];
        if (birthDate.getDayOfMonth() >= current.startDay) {
            return current;
        }
        int previousMonthIndex = Math.floorMod(monthIndex - 1, SIGNS_BY_START_MONTH.length);
        return SIGNS_BY_START_MONTH[previousMonthIndex];
    }
}
