package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.Highlights;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

final class DailyFortuneContent {
    private static final List<String[]> READINGS = FortuneEditorial.readRows("daily.tsv", 9);
    private static final String[] COLORS = {"雾霾蓝", "松石绿", "丁香紫", "杏仁白", "蜜桃粉", "琥珀金", "橄榄绿", "海军蓝", "玫瑰红", "燕麦色"};
    private static final String[] DIRECTIONS = {"东", "东南", "南", "西南", "西", "西北", "北", "东北"};
    private static final String[] ITEMS = {"钢笔", "帆布包", "手表", "书签", "钥匙扣", "耳机", "笔记本", "马克杯", "明信片", "小盆栽"};

    private DailyFortuneContent() {
    }

    static DailyFortuneDTO forDate(LocalDate date, ZoneId timezone, ZodiacSign sign) {
        long day = date.toEpochDay();
        int signIndex = sign.ordinal();
        // 三个步长分别与 32 互质，每一栏都会遍历整套文案。
        String[] theme = row(day + 7L * signIndex);
        String[] work = row(5 * day + 3L * signIndex);
        String[] relations = row(11 * day + 9L * signIndex);
        Random random = new Random(day * 31 + signIndex);
        Map<String, Integer> scores = new LinkedHashMap<>();
        int sum = 0;
        for (String key : new String[]{"love", "career", "finance", "relationships", "health"}) {
            int value = 60 + random.nextInt(37);
            scores.put(key, value);
            sum += value;
        }
        scores.put("overall", Math.round(sum / 5f));
        ZodiacSign[] signs = ZodiacSign.values();
        int partner = (signIndex + 1 + random.nextInt(signs.length - 1)) % signs.length;
        Highlights highlights = new Highlights(scores, theme[0], theme[1], theme[2],
                COLORS[random.nextInt(COLORS.length)], 1 + random.nextInt(99), signs[partner].getDisplayName(),
                DIRECTIONS[random.nextInt(DIRECTIONS.length)], ITEMS[random.nextInt(ITEMS.length)]);
        return new DailyFortuneDTO(date.toString(), timezone.getId(), sign.name(), sign.getDisplayName(),
                "zodiac-daily-v2", new Section(theme[3], theme[4]), new Section(work[5], work[6]),
                new Section(relations[7], relations[8]), highlights, null);
    }

    private static String[] row(long index) {
        return READINGS.get((int) Math.floorMod(index, (long) READINGS.size()));
    }
}
