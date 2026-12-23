package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.PersonalAdvice;
import com.sugeladi.buyunju.dto.UserProfileDTO;

import java.time.LocalDate;

public final class PersonalFortune {
    private PersonalFortune() {
    }

    public static DailyFortuneDTO apply(DailyFortuneDTO reading, UserProfileDTO profile, boolean indoors) {
        if (profile == null || !reading.getZodiacSign().equals(profile.zodiacSign)) return reading;
        LocalDate date = LocalDate.parse(reading.getDate());
        boolean weekend = date.getDayOfWeek().getValue() >= 6;
        String work = occupationTip(profile.occupation, weekend);
        String leisure = null;
        if (profile.hobbies != null && !profile.hobbies.isEmpty()) {
            int index = (int) Math.floorMod(date.toEpochDay(), (long) profile.hobbies.size());
            String hobby = profile.hobbies.get(index);
            leisure = hobbyTip(hobby, indoors, weekend);
        }
        if (work == null && leisure == null) return reading;
        return new DailyFortuneDTO(reading.getDate(), reading.getTimezone(), reading.getZodiacSign(),
                reading.getZodiacName(), reading.getRuleVersion(), reading.getOverall(), reading.getWork(),
                reading.getRelationships(), reading.highlights, new PersonalAdvice(work, leisure));
    }

    private static String occupationTip(String role, boolean weekend) {
        if (role == null || role.trim().isEmpty()) return null;
        if (role.matches(".*(程序员|软件|前端|后端|开发|测试).*")) {
            return weekend ? "周末有余力时，收藏一段值得学习的代码，留到下次开发时试试。"
                    : "提交代码前，挑一个边界场景补充测试，再请同事看关键改动。";
        }
        if (role.matches(".*(学生|在读|研究生).*")) {
            return weekend ? "挑出本周的一道错题，合上笔记再做一次。" : "课后用自己的话写下今天最难理解的知识点。";
        }
        if (role.matches(".*(销售|商务|客服).*")) {
            return weekend ? "整理下周要跟进的客户问题，把联系安排在双方方便的时间。"
                    : "联系客户前，回看上次沟通中还没解决的一件事。";
        }
        if (role.matches(".*(教师|老师|讲师).*")) return "备课时，试着用一个日常例子解释最难的概念。";
        if (role.contains("设计")) return "把两个设计版本并排看一遍，标出最能改善使用体验的一处变化。";
        return weekend ? "回想本周的" + role + "工作，记下一件值得保留的做法。"
                : "从" + role + "的日常任务里挑一个重复步骤，试着整理成模板。";
    }

    private static String hobbyTip(String hobby, boolean indoors, boolean weekend) {
        if (hobby.matches(".*(摄影|拍照).*")) {
            return indoors ? "室内摄影也有乐趣，试着用窗边的自然光拍一组静物。"
                    : "给摄影留个小主题，记录同一处景物在不同光线下的样子。";
        }
        if (indoors) return "今天适合留在室内，找一段与「" + hobby + "」相关的教程，记下想试的技巧。";
        if (hobby.contains("阅读") || hobby.contains("看书")) return "从正在读的书里选一段喜欢的话，记下自己的理解。";
        return weekend ? "周末给「" + hobby + "」留半小时，试试平时没时间探索的新玩法。"
                : "忙完手上的事，给「" + hobby + "」留一刻钟，换换心情。";
    }
}
