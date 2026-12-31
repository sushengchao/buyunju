package com.sugeladi.buyunju.fortune;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.runners.Parameterized;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collection;

import static com.sugeladi.buyunju.fortune.ZodiacSign.*;
import static org.junit.Assert.assertEquals;

@RunWith(Parameterized.class)
public class ZodiacSignTest {
    @Parameterized.Parameters(name = "{0}: {1} to {2}")
    public static Collection<Object[]> boundaries() {
        return Arrays.asList(new Object[][]{
                {"2000-01-20", CAPRICORN, AQUARIUS},
                {"2000-02-19", AQUARIUS, PISCES},
                {"2000-03-21", PISCES, ARIES},
                {"2000-04-20", ARIES, TAURUS},
                {"2000-05-21", TAURUS, GEMINI},
                {"2000-06-21", GEMINI, CANCER},
                {"2000-07-23", CANCER, LEO},
                {"2000-08-23", LEO, VIRGO},
                {"2000-09-23", VIRGO, LIBRA},
                {"2000-10-24", LIBRA, SCORPIO},
                {"2000-11-22", SCORPIO, SAGITTARIUS},
                {"2000-12-22", SAGITTARIUS, CAPRICORN}
        });
    }

    private final LocalDate firstDay;
    private final ZodiacSign previousSign;
    private final ZodiacSign newSign;

    public ZodiacSignTest(String firstDay, ZodiacSign previousSign, ZodiacSign newSign) {
        this.firstDay = LocalDate.parse(firstDay);
        this.previousSign = previousSign;
        this.newSign = newSign;
    }

    @Test
    public void changesSignOnTheFirstDay() {
        assertEquals(previousSign, ZodiacSign.fromBirthDate(firstDay.minusDays(1)));
        assertEquals(newSign, ZodiacSign.fromBirthDate(firstDay));
    }
}
