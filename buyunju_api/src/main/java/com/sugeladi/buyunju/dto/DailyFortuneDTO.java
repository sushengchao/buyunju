package com.sugeladi.buyunju.dto;

import java.util.Map;

public class DailyFortuneDTO {
    private final String date;
    private final String timezone;
    private final String zodiacSign;
    private final String zodiacName;
    private final String ruleVersion;
    private final Section overall;
    private final Section work;
    private final Section relationships;
    public final Highlights highlights;
    public final PersonalAdvice personal;

    public DailyFortuneDTO(String date, String timezone, String zodiacSign, String zodiacName,
                           String ruleVersion, Section overall, Section work, Section relationships) {
        this(date, timezone, zodiacSign, zodiacName, ruleVersion, overall, work, relationships, null, null);
    }

    public DailyFortuneDTO(String date, String timezone, String zodiacSign, String zodiacName,
                           String ruleVersion, Section overall, Section work, Section relationships,
                           Highlights highlights, PersonalAdvice personal) {
        this.date = date;
        this.timezone = timezone;
        this.zodiacSign = zodiacSign;
        this.zodiacName = zodiacName;
        this.ruleVersion = ruleVersion;
        this.overall = overall;
        this.work = work;
        this.relationships = relationships;
        this.highlights = highlights;
        this.personal = personal;
    }

    public static class Highlights {
        public final Map<String, Integer> scores;
        public final String keyword;
        public final String favor;
        public final String avoid;
        public final String color;
        public final int number;
        public final String luckySign;
        public final String direction;
        public final String item;

        public Highlights(Map<String, Integer> scores, String keyword, String favor, String avoid,
                          String color, int number, String luckySign, String direction, String item) {
            this.scores = scores;
            this.keyword = keyword;
            this.favor = favor;
            this.avoid = avoid;
            this.color = color;
            this.number = number;
            this.luckySign = luckySign;
            this.direction = direction;
            this.item = item;
        }
    }

    public static class PersonalAdvice {
        public final String work;
        public final String leisure;

        public PersonalAdvice(String work, String leisure) {
            this.work = work;
            this.leisure = leisure;
        }
    }

    public String getDate() {
        return date;
    }

    public String getTimezone() {
        return timezone;
    }

    public String getZodiacSign() {
        return zodiacSign;
    }

    public String getZodiacName() {
        return zodiacName;
    }

    public String getRuleVersion() {
        return ruleVersion;
    }

    public Section getOverall() {
        return overall;
    }

    public Section getWork() {
        return work;
    }

    public Section getRelationships() {
        return relationships;
    }

    public String getNote() {
        return "运势内容供娱乐与自我反思参考。";
    }

    public static class Section {
        private final String summary;
        private final String advice;

        public Section(String summary, String advice) {
            this.summary = summary;
            this.advice = advice;
        }

        public String getSummary() {
            return summary;
        }

        public String getAdvice() {
            return advice;
        }
    }
}
