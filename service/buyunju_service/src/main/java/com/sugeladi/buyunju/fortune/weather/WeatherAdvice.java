package com.sugeladi.buyunju.fortune.weather;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;
import com.sugeladi.buyunju.dto.UserProfileDTO;
import com.sugeladi.buyunju.fortune.PersonalFortune;
import com.sugeladi.buyunju.fortune.weather.OpenMeteoClient.Forecast;

final class WeatherAdvice {
    private WeatherAdvice() {
    }

    enum Activity { GENERAL, COMMUTE, OUTDOORS, INDOORS }

    private enum Plan {
        THUNDER("预报有雷暴，给原计划留出调整空间。", "把需要外出的工作改为室内或线上安排。", "和同行的人提前确认室内备选地点。"),
        SNOW("预报有雪或冻雨，给出行和交接多留一点时间。", "提前确认到场时间，能线上处理的事项先推进。", "出门前和对方确认交通状况及见面安排。"),
        FOG("预报有雾，适合给跨地点的安排留出余量。", "把必须到场的时间同负责人再确认一次。", "见面前发一条消息，确认对方是否需要调整时间。"),
        RAIN("降水预报值得纳入今天的安排。", "把需要外出的环节集中处理，给来回行程留些缓冲。", "有户外邀约时，提前约好一个室内备选。"),
        WIND("预报风较大，移动中的安排可以留些弹性。", "先完成可以在室内推进的工作，再确认外出环节。", "一起出门前确认集合点，选择容易辨认的位置。"),
        HEAT("日最高气温较高，较费力的活动可以提早安排。", "日间行程较密时，留一段室内整理和休息时间。", "把见面安排在双方方便到达、有遮蔽的地点。"),
        COLD("日最低气温较低，出门前可多留一点准备时间。", "把跨地点的任务合并，减少来回奔波。", "如果需要等人，提前约定一个方便等候的室内地点。"),
        USUAL("可以根据当地预报安排今天的节奏。", "需要外出处理的事可以集中在同一时段。", "约定时把时间和集合地点说清楚。");

        final String summary;
        final String work;
        final String relationships;

        Plan(String summary, String work, String relationships) {
            this.summary = summary;
            this.work = work;
            this.relationships = relationships;
        }
    }

    static DailyFortuneDTO combine(DailyFortuneDTO base, Forecast forecast, Activity activity, UserProfileDTO profile) {
        Plan plan = plan(forecast);
        Section overall = new Section(base.getOverall().getSummary() + plan.summary,
                base.getOverall().getAdvice() + nextStep(plan, activity));
        DailyFortuneDTO reading = new DailyFortuneDTO(base.getDate(), base.getTimezone(), base.getZodiacSign(), base.getZodiacName(),
                base.getRuleVersion() + "+weather-v1", overall, append(base.getWork(), plan.work),
                append(base.getRelationships(), plan.relationships), base.highlights, null);
        return PersonalFortune.apply(reading, profile, activity == Activity.INDOORS || plan != Plan.USUAL);
    }

    private static Section append(Section section, String advice) {
        return new Section(section.getSummary(), section.getAdvice() + advice);
    }

    private static String nextStep(Plan plan, Activity activity) {
        if (activity == Activity.INDOORS) return "如果主要在室内，把需要额外协调的外出事项单独列出来确认。";
        if (plan == Plan.THUNDER || plan == Plan.SNOW) return "有户外计划时优先准备室内方案，并查看当地预警。";
        if (activity == Activity.COMMUTE) return plan == Plan.USUAL ? "出发前确认路线和到达时间。" : "出发前查看交通信息，预留换乘或改线的时间。";
        if (activity == Activity.OUTDOORS && plan != Plan.USUAL) return "出发前复查天气，并和同伴约好可以更改安排的时间。";
        return "确定一项今天可以做的安排，并给变化留出一点余量。";
    }

    private static Plan plan(Forecast forecast) {
        int code = forecast.code;
        if (code >= 95 && code <= 99) return Plan.THUNDER;
        if (snowOrIce(code)) return Plan.SNOW;
        if (code == 45 || code == 48) return Plan.FOG;
        if (rain(code) || atLeast(forecast.precipitationProbability, 60)) return Plan.RAIN;
        if (atLeast(forecast.maxWindKmh, 35)) return Plan.WIND;
        if (atLeast(forecast.maxTempC, 33)) return Plan.HEAT;
        if (forecast.minTempC != null && forecast.minTempC <= 3) return Plan.COLD;
        return Plan.USUAL;
    }

    private static boolean atLeast(Double value, double threshold) {
        return value != null && value >= threshold;
    }

    private static boolean snowOrIce(int code) {
        return code == 56 || code == 57 || code == 66 || code == 67 || code == 71 || code == 73
                || code == 75 || code == 77 || code == 85 || code == 86;
    }

    private static boolean rain(int code) {
        return code == 51 || code == 53 || code == 55 || code == 61 || code == 63 || code == 65
                || code == 80 || code == 81 || code == 82;
    }

    static String condition(int code) {
        if (code == 0 || code == 1) return "晴";
        if (code == 2) return "多云";
        if (code == 3) return "阴";
        if (code == 45 || code == 48) return "雾";
        if (code >= 95 && code <= 99) return "雷暴";
        if (snowOrIce(code)) return code < 70 ? "冻雨" : "降雪";
        if (rain(code)) return "降雨";
        return "天气类型待确认";
    }
}
