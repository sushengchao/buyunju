package com.sugeladi.buyunju.fortune;

import java.util.HashMap;
import java.util.Map;

final class CompatibilityReading {
    private static final Map<String, CompatibilityReading> READINGS = load();

    final String description;
    final String disagreement;
    final String tip;

    private CompatibilityReading(String description, String disagreement, String tip) {
        this.description = description;
        this.disagreement = disagreement;
        this.tip = tip;
    }

    static CompatibilityReading forPair(ZodiacSign first, ZodiacSign second) {
        return READINGS.get(key(first, second));
    }

    private static Map<String, CompatibilityReading> load() {
        Map<String, CompatibilityReading> readings = new HashMap<>();
        for (String[] row : FortuneEditorial.readRows("compatibility.tsv", 5)) {
            String key = key(ZodiacSign.valueOf(row[0]), ZodiacSign.valueOf(row[1]));
            if (readings.put(key, new CompatibilityReading(row[2], row[3], row[4])) != null) {
                throw new IllegalStateException("Duplicate compatibility reading: " + key);
            }
        }
        int signs = ZodiacSign.values().length;
        if (readings.size() != signs * (signs + 1) / 2) {
            throw new IllegalStateException("Missing compatibility readings");
        }
        return readings;
    }

    private static String key(ZodiacSign first, ZodiacSign second) {
        return first.compareTo(second) <= 0 ? first.name() + ":" + second.name() : second.name() + ":" + first.name();
    }
}
