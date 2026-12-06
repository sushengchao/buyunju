package com.sugeladi.buyunju.dto;

public class DailyFortuneDTO {
    private final String date;
    private final String timezone;
    private final String zodiacSign;
    private final String zodiacName;
    private final String ruleVersion;
    private final Section overall;
    private final Section work;
    private final Section relationships;

    public DailyFortuneDTO(String date, String timezone, String zodiacSign, String zodiacName,
                           String ruleVersion, Section overall, Section work, Section relationships) {
        this.date = date;
        this.timezone = timezone;
        this.zodiacSign = zodiacSign;
        this.zodiacName = zodiacName;
        this.ruleVersion = ruleVersion;
        this.overall = overall;
        this.work = work;
        this.relationships = relationships;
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
