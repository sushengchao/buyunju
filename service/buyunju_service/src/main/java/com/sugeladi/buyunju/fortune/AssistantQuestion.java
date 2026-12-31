package com.sugeladi.buyunju.fortune;

import java.util.Collections;
import java.util.List;

/** Deliberately excludes account identifiers, birth details and journal entries. */
public class AssistantQuestion {
    public String question;
    public boolean useModel;
    public String tone = "gentle";
    public String topic = "overall";
    public String period = "day";
    public String date;
    public String timezone;
    public ZodiacSign sign;
    public ZodiacSign with;
    public Relationship relation;
    public String weather;
    public String background;
    public List<Turn> history = Collections.emptyList();

    public static class Turn {
        public String question;
        public String answer;
    }

    void validate() {
        check(question, 500);
        question = question.trim();
        if (tone == null || !tone.matches("gentle|direct|fun")
                || topic == null || !topic.matches("overall|work|relationships|love|career|finance|health|pair")
                || period == null || !period.matches("day|week|month")
                || history == null || history.size() > 4) throw new IllegalArgumentException();
        if ("pair".equals(topic)) {
            if (sign == null || with == null || relation == null) throw new IllegalArgumentException();
        } else {
            if (sign != null) check(date, 10);
            if (timezone != null) check(timezone, 64);
            if (!"day".equals(period) && (sign == null || !topic.matches("overall|work|relationships"))) {
                throw new IllegalArgumentException();
            }
        }
        if (weather != null) check(weather, 120);
        if (background != null) check(background, 180);
        for (Turn turn : history) {
            if (turn == null) throw new IllegalArgumentException();
            check(turn.question, 500);
            check(turn.answer, 1200);
        }
    }

    private static void check(String text, int max) {
        if (text == null || text.trim().isEmpty() || text.length() > max) throw new IllegalArgumentException();
    }

    String style() {
        if ("direct".equals(tone)) return "理性简洁，先说结论和步骤";
        if ("fun".equals(tone)) return "轻松幽默，不调侃对方的困扰";
        return "温柔陪伴，先倾听，再给建议";
    }
}
