package com.sugeladi.buyunju.fortune;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;

import static com.sugeladi.buyunju.fortune.ZodiacCompatibility.Element.AIR;
import static com.sugeladi.buyunju.fortune.ZodiacCompatibility.Element.EARTH;
import static com.sugeladi.buyunju.fortune.ZodiacCompatibility.Element.FIRE;
import static com.sugeladi.buyunju.fortune.ZodiacCompatibility.Element.WATER;

public final class ZodiacCompatibility {
    public final String zodiacSign;
    public final String zodiacName;
    public final String element;
    public final List<Match> matches;
    public final Match comparison;
    public final String ruleVersion = "zodiac-compatibility-v2";
    public final String note = "星级基于卜运居的星座元素规则，供娱乐和交流参考。";

    public final String relationship;
    public final String focus;
    public final String scoring = "综合星级取决于元素组合。四项以综合星级为基础，起始分最高四星。双方各自的相处特长对应的分项加一星，同项只加一次。";

    ZodiacCompatibility(ZodiacSign sign, ZodiacSign other, Relationship relation) {
        relationship = relation.label;
        focus = relation.focus;
        Style base = Style.valueOf(sign.name());
        zodiacSign = sign.name();
        zodiacName = sign.getDisplayName();
        element = base.element.name;
        matches = new ArrayList<>();
        for (Style candidate : Style.values()) {
            if (candidate == base) continue;
            Match match = new Match(base, candidate, false, relation);
            if (match.stars >= 4) matches.add(match);
        }
        matches.sort(Comparator.comparingInt((Match match) -> match.stars).thenComparingInt(match -> match.dimensions.get(focus)).reversed());
        comparison = other == null ? null : new Match(base, Style.valueOf(other.name()), true, relation);
    }

    public static final class Match {
        public final String zodiacSign;
        public final String zodiacName;
        public final String element;
        public final int stars;
        public final String label;
        public final String reason;
        public final String description;
        @JsonInclude(JsonInclude.Include.NON_NULL)
        public final String disagreement;
        public final String tip;

        public final Map<String, Integer> dimensions = new LinkedHashMap<>();
        public final String strengths;
        public final String yourAdvice;
        public final String theirAdvice;

        private Match(Style base, Style other, boolean detailed, Relationship relation) {
            Rule rule = Rule.forPair(base, other);
            zodiacSign = other.name();
            zodiacName = other.sign.getDisplayName();
            element = other.element.name;
            stars = rule.stars;
            label = rule.label;
            for (String dimension : new String[]{"沟通", "情感支持", "生活节奏", "协作"}) {
                boolean strength = dimension.equals(base.strength) || dimension.equals(other.strength);
                dimensions.put(dimension, Math.min(4, stars) + (strength ? 1 : 0));
            }
            strengths = base == other ? "双方的相处特长都是" + base.strength + "。"
                    : base.sign.getDisplayName() + "擅长" + base.strength + "，"
                    + other.sign.getDisplayName() + "擅长" + other.strength + "。";
            yourAdvice = "发挥“" + base.theme + "”的特点，" + relation.first;
            theirAdvice = "发挥“" + other.theme + "”的特点，" + relation.second;
            if (detailed) {
                CompatibilityReading reading = CompatibilityReading.forPair(base.sign, other.sign);
                reason = base.compareTo(other) <= 0 ? reasonFor(base, other) : reasonFor(other, base);
                description = reading.description;
                disagreement = reading.disagreement;
                tip = reading.tip;
            } else {
                reason = reasonFor(base, other);
                description = rule.description;
                disagreement = null;
                tip = rule.tip == null ? other.invitation : rule.tip;
            }
        }

        private static String reasonFor(Style first, Style second) {
            if (first == second) {
                return first.sign.getDisplayName() + "的相处主题偏向" + first.theme + "，双方更容易理解彼此熟悉的表达方式。";
            }
            String elements = first.element == second.element ? "双方同属" + first.element.name + "。"
                    : first.element.name + "与" + second.element.name + "侧重不同。";
            return elements + first.sign.getDisplayName() + "的相处主题偏向" + first.theme
                    + "，" + second.sign.getDisplayName() + "偏向" + second.theme + "。";
        }
    }

    enum Element {
        FIRE("火象"), EARTH("土象"), AIR("风象"), WATER("水象");

        final String name;

        Element(String name) {
            this.name = name;
        }
    }

    private enum Style {
        ARIES(FIRE, "协作", "主动开场", "提出一个十分钟就能开始的共同活动，约好先试哪一步。"),
        TAURUS(EARTH, "生活节奏", "稳定陪伴", "约一个双方都方便的固定见面时段，再轮流挑选活动。"),
        GEMINI(AIR, "沟通", "交换观点", "各分享一件新发现，再问对方最想继续聊哪一件。"),
        CANCER(WATER, "情感支持", "照顾感受", "见面前问一句，更想找人聊聊，还是希望有人帮忙处理一件事？"),
        LEO(FIRE, "情感支持", "热情表达", "轮流分享一件最近最有成就感的事，并说出欣赏对方的一个具体细节。"),
        VIRGO(EARTH, "协作", "把细节落实", "一起规划一次短途安排，分配谁查路线、谁确认时间。"),
        LIBRA(AIR, "沟通", "协调彼此需求", "决定见面地点时，各写下一条自己的优先条件，再找交集。"),
        SCORPIO(WATER, "情感支持", "逐步建立信任", "约定一件小承诺，在约好的时间主动反馈进度。"),
        SAGITTARIUS(FIRE, "沟通", "共同探索", "一起选一个没去过的地方，约定预算和半天的探索时间。"),
        CAPRICORN(EARTH, "协作", "兑现长期承诺", "把一个共同计划拆成两步，先约定本周要完成哪一步。"),
        AQUARIUS(AIR, "生活节奏", "保留独立空间", "各自安排一段独处时间，再约一个双方都方便的交流时段。"),
        PISCES(WATER, "情感支持", "倾听和体谅", "各分享一首此刻喜欢的歌，给对方讲讲选它的原因。");

        final ZodiacSign sign = ZodiacSign.valueOf(name());
        final Element element;
        final String strength;
        final String theme;
        final String invitation;

        Style(Element element, String strength, String theme, String invitation) {
            this.element = element;
            this.strength = strength;
            this.theme = theme;
            this.invitation = invitation;
        }
    }

    private enum Rule {
        SAME_SIGN(4, "相似节奏", "熟悉的相处方式容易带来共鸣，双方也可能同时回避同一个话题。",
                "各说出一件想尝试的新做法，约好先试哪一件。"),
        SAME_ELEMENT(5, "同元素共鸣", "共同节奏有助于快速找到聊得来或做得来的事情，仍值得问清各自的偏好。", null),
        FIRE_AIR(4, "行动与点子互补", "新想法容易推动一次尝试，也有机会在交流中修正太快做出的决定。", null),
        EARTH_WATER(4, "实际支持与情感关照", "具体的照料和对感受的关注可以互相补充。先问清对方需要哪一种支持。", null),
        DIFFERENT(3, "需要对齐节奏", "双方容易关注不同的部分，清楚约定沟通节奏可以减少误解。",
                "决定一项共同安排前，各说一条希望被考虑的条件。"),
        ADJUST(2, "多确认彼此需求", "遇到分歧时，双方可能分别关注推进速度、稳定程度或感受。把需求讲具体更容易找到交集。",
                "先复述对方的重点，再提出一个双方都能接受的小调整。");

        final int stars;
        final String label;
        final String description;
        final String tip;

        Rule(int stars, String label, String description, String tip) {
            this.stars = stars;
            this.label = label;
            this.description = description;
            this.tip = tip;
        }

        static Rule forPair(Style base, Style other) {
            if (base == other) return SAME_SIGN;
            Element left = base.element;
            Element right = other.element;
            if (left == right) return SAME_ELEMENT;
            if (pair(left, right, FIRE, AIR)) return FIRE_AIR;
            if (pair(left, right, EARTH, WATER)) return EARTH_WATER;
            if (pair(left, right, FIRE, WATER) || pair(left, right, AIR, EARTH)) return ADJUST;
            return DIFFERENT;
        }

        private static boolean pair(Element left, Element right, Element first, Element second) {
            return (left == first && right == second) || (left == second && right == first);
        }
    }
}
