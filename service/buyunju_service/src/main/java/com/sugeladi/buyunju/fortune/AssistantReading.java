package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO.Column;
import com.sugeladi.buyunju.dto.PeriodFortuneDTO;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** Resolves the same public readings used by the page, independently of the model. */
final class AssistantReading {
    final Map<String, Object> facts = new LinkedHashMap<>();
    private String summary = "先把最在意的事说清楚，给自己一个容易开始的目标。";
    private String advice = "写下今天最想完成的一件小事，留十分钟试一试。";
    private String topic;
    private String intent;
    private DailyFortuneDTO.Highlights highlights;

    static AssistantReading forQuestion(AssistantQuestion q, DailyFortuneService service) {
        AssistantReading result = new AssistantReading();
        result.intent = q.question;
        if (isFollowUp(q.question)) {
            for (int i = q.history.size() - 1; i >= 0; i--) {
                String previous = q.history.get(i).question;
                if (!isFollowUp(previous)) {
                    result.intent = previous;
                    break;
                }
            }
        }
        result.topic = result.inferTopic(q.topic);
        if (q.sign != null) result.facts.put("星座", q.sign.getDisplayName());
        if ("pair".equals(q.topic)) {
            ZodiacCompatibility pair = new ZodiacCompatibility(q.sign, q.with, q.relation);
            result.facts.put("关系", pair.relationship);
            result.facts.put("沟通重点", pair.focus);
            result.facts.put("配对解读", pair.comparison);
            result.summary = pair.comparison.disagreement;
            result.advice = pair.comparison.yourAdvice;
        } else if (q.sign != null) {
            result.resolveFortune(q, service);
        }
        if (q.weather != null) result.facts.put("用户选择的天气与安排", q.weather);
        if (q.background != null) result.facts.put("用户选择的职业与兴趣", q.background);
        result.facts.put("主题", result.topic);
        return result;
    }

    private void resolveFortune(AssistantQuestion q, DailyFortuneService service) {
        String sign = q.sign.name();
        if ("day".equals(q.period)) {
            DailyFortuneDTO daily = service.forSign(sign, q.date, q.timezone);
            facts.put("解读日期", daily.getDate());
            highlights = daily.highlights;
            facts.put("娱乐指数和幸运提示", highlights);
            section(daily.getOverall(), daily.getWork(), daily.getRelationships());
            for (Column column : service.columnsForSign(sign, q.date, q.timezone).getColumns()) {
                if (column.getId().equals(topic)) {
                    summary = column.getSummary();
                    advice = column.getAdvice();
                }
            }
        } else {
            PeriodFortuneDTO period = service.periodForSign(sign, q.period, q.date, q.timezone);
            facts.put("解读周期", period.getStartDate() + " 至 " + period.getEndDate());
            section(period.getOverall(), period.getWork(), period.getRelationships());
        }
        facts.put("解读", summary);
        facts.put("建议", advice);
    }

    private void section(Section overall, Section work, Section relationships) {
        Section section = topic.matches("work|career") ? work
                : topic.matches("relationships|love") ? relationships : overall;
        summary = section.getSummary();
        advice = section.getAdvice();
    }

    private static boolean isFollowUp(String text) {
        return text.matches("(?s)^(帮我回复[。！!？?]*$|再短|换个|换一|换种|自然点|温柔点|然后呢|继续|具体点|直接一点|还有呢|再说|详细点).*");
    }

    private boolean mentions(String words) {
        return Pattern.compile(words).matcher(intent).find();
    }

    private String inferTopic(String selected) {
        if (!"overall".equals(selected)) return selected;
        if (mentions("工作|上班|面试|汇报|职场|职业|同事|领导|学习|任务")) return "career";
        if (mentions("预算|账单|开支|存钱|理财|财务|消费|投资")) return "finance";
        if (mentions("健康|作息|休息|睡眠|放松|好累|压力")) return "health";
        if (mentions("喜欢|恋爱|爱情|表白|约会|暧昧")) return "love";
        if (mentions("人际|朋友|开口|回复|沟通|聊天|相处")) return "relationships";
        return selected;
    }

    String suggest(AssistantQuestion q) {
        if ("pair".equals(topic)) return relationship(q);
        if (mentions("幸运|宜忌|指数|几分|分数|关键词")) {
            if (q.sign == null) return "先在上方选一个星座，再来看看这一天的关键词和幸运提示。";
            if (highlights == null) return "指数和幸运提示按天生成。切回日运，选择想了解的那一天，就可以查看了。";
            if (q.question.contains("再短")) {
                return "幸运色" + highlights.color + "，宜" + highlights.favor + "，忌" + highlights.avoid + "。";
            }
            return q.sign.getDisplayName() + " · " + q.date + " · " + highlights.keyword
                    + "\n综合指数 " + highlights.scores.get("overall") + " 分。宜" + highlights.favor + "，忌" + highlights.avoid + "。"
                    + "\n\n幸运色是" + highlights.color + "，幸运数字是 " + highlights.number
                    + "，幸运物是" + highlights.item + "。\n" + advice
                    + "\n\n指数根据星座和日期生成，仅供娱乐。";
        }
        String step;
        if (mentions("天气|出门|下雨|出行|户外|穿搭")) {
            step = q.weather == null ? "还没有可用的天气资料。可以先在「免费测算」里查询天气，出发前再确认一次预报。"
                    : q.weather.matches(".*[雨雪雷].*") ? "把主要活动安排在室内，留出路上的时间，再约一个方便改期的备选时段。"
                    : "先确认交通和返程时间，把最想做的活动放在前面，再准备一个室内备选地点。";
        } else if (mentions("半小时|30分钟|三十分钟")) {
            step = "前 5 分钟选一个小目标，中间 20 分钟只做这一件事，最后 5 分钟记下进展和下一步。";
        } else if (mentions("汇报|领导|进度|分工")) {
            step = "可以这样开口：“这件事已完成第一步，还有一个问题需要确认。您希望我先保证时间，还是先补齐细节？”";
        } else if (mentions("约朋友|约喜欢|见面|邀请|约会")) {
            step = "可以这样问：“周六下午我想去逛逛附近的新店，你有兴趣一起吗？时间不合适的话，我们改天也行。”";
        } else if (mentions("回复|开口|破冰|聊天|打开话题")) {
            step = "可以试试这句：“想起你上次提到的那件事了，最近进展怎么样？有空的话一起喝杯东西吧。”";
        } else if (topic.matches("career|work")) {
            step = "打开手头的任务，写下交付物、截止时间和还缺的一个条件。先用十分钟做出能让别人看懂的草稿。";
        } else if ("finance".equals(topic) && mentions("预算")) {
            step = "给下一次外出设一个总额，先写下路费和餐费，再给临时需要留一点空间。回来后和实际支出对照一下。";
        } else if ("finance".equals(topic)) {
            step = "挑三笔最近的支出，分成必需、喜欢和可推迟三类。下次付款前先看一眼自己的预算。";
        } else if ("health".equals(topic) && mentions("习惯|作息")) {
            step = "把新习惯接在每天都做的事后面。比如午餐后放下手机，给自己留两分钟安静时间。";
        } else if ("health".equals(topic)) {
            step = "给日程留一个短暂停顿，离开屏幕、看看远处，再记录一下自己更喜欢哪种休息方式。";
        } else if (topic.matches("love|relationships")) {
            step = "聊一件最近真实发生的小事，先说你的感受，再问一句：“你当时是怎么想的？”给对方留出回答的时间。";
        } else {
            step = "把这件事缩小到今天就能做的一步，写下“我会在什么时间、什么地方开始”，晚上再回顾一次。";
        }
        if (q.question.contains("再短")) return step;
        String action = advice;
        if (q.background != null) {
            action += q.background.matches(".*(开发|程序员|软件|测试).*") && topic.matches("career|work")
                    ? "可以先列一条验收条件，再用一个边界案例验证。"
                    : q.background.contains("学生") ? "先合上笔记，试着讲清刚学到的一个知识点。"
                    : q.background.contains("阅读") ? "可以从读两页喜欢的书开始。"
                    : q.background.contains("摄影") ? "给自己一个小任务，拍下今天最喜欢的一束光。"
                    : "从你勾选的工作或兴趣里挑一件最想试的小事。";
        }
        if (q.weather != null) action += "\n" + q.weather + "。";
        String title = q.sign == null ? "给你一个起点" : q.sign.getDisplayName() + " · " +
                (q.period.equals("day") ? q.date : facts.get("解读周期"));
        if ("direct".equals(q.tone)) return title + "\n" + step + "\n\n" + action;
        String lead = "fun".equals(q.tone) ? "小卜支招，先把难度调到新手模式" : "不妨这样试试";
        return title + "\n" + summary + action + "\n\n" + lead + "\n" + step;
    }

    private String relationship(AssistantQuestion q) {
        Wording words = wording(q.relation);
        if (q.question.matches(".*(再短|直接一点).*")) return words.brief;
        if (q.question.startsWith("温柔点")) return words.opening;
        if (q.question.matches("(?s)^(自然点|换个|换一|换种).*")) {
            return words.casual;
        }
        String message = "direct".equals(q.tone) ? words.brief : "fun".equals(q.tone) ? words.casual : words.opening;
        if (q.question.startsWith("帮我回复")) return message;
        String check = words.check == null ? advice : words.check;
        return q.sign.getDisplayName() + " × " + q.with.getDisplayName() + " · " + q.relation.label
                + "\n" + summary + "\n\n" + check + "\n\n可以这样说\n“" + message + "”";
    }

    private Wording wording(Relationship relation) {
        if (mentions("吵|争执|冲突|误会|生气|冷战|和好|道歉")) {
            return new Wording("先确认彼此是在意事情本身，还是在意当时说话的方式。",
                    "刚才我有些着急，想重新听听你的想法。我们找个都方便的时间再聊聊，好吗？",
                    "我想再听听你的想法，什么时候方便？", "刚才有点没说清，咱们找个时间重新聊聊？");
        }
        if (mentions("取消|改约|失约|爽约|放鸽子")) {
            return new Wording("临时改约让你失落是可以理解的。先确认对方能确定的时间，再决定是否重约。",
                    "上次没约成有点可惜。下次我们挑个更稳的时间吧，有变化可以提前告诉我吗？",
                    "下次有变化，能提前告诉我吗？", "上回没约成挺可惜的，你看看哪天比较稳，咱们再定？");
        }
        if (mentions("不回|回复.*慢|回复.*少|回得慢|回消息|联系频率|已读")) {
            return new Wording("回复速度说明不了对方的心意，先确认彼此习惯的联系频率。",
                    "最近我们聊得少了点，我想知道你平时什么时候比较方便回消息？",
                    "你一般什么时候方便聊？", "最近是不是有点忙？有空咱们聊两句呀。");
        }
        if (mentions("边界|拒绝|独处|空间")) {
            return new Wording("说清自己能接受的安排，同时给对方一个可以商量的选择。",
                    "今天我想给自己留一点时间，明天再一起商量这件事，可以吗？",
                    "我想自己待会儿，明天聊好吗？", "今天想给自己放个小假，咱们明天再聊？");
        }
        switch (relation) {
            case WORK: return new Wording(null, "我来整理目前的进展，你方便确认一下剩下的分工和交付时间吗？",
                    "我们今天确认一下分工和时间吧？", "我先把进展列出来，咱俩碰一下接下来各做什么？");
            case FAMILY: return new Wording(null, "你最近好像有点累，想和我聊聊吗？我可以先听你说。",
                    "想聊聊吗？我在听。", "要不要一起散个步，边走边聊？");
            case FRIEND: return new Wording(null, "最近有没有什么新爱好？周末我们一起试一件你喜欢的事吧。",
                    "周末有空一起玩吗？", "好久没碰面了，周末出来吃点好吃的？");
            case MARRIAGE: return new Wording(null, "这周有什么事让你觉得特别累？我们把接下来几天的安排一起分一分吧。",
                    "这周的家务一起分一下？", "这周我来包洗碗，其他的咱俩商量着来？");
            case CRUSH: return new Wording(null, "和你聊天很开心，这周有空一起去喝杯咖啡吗？不方便也没关系。",
                    "周末要不要一起喝杯咖啡？", "发现一家看着很不错的小店，想约你一起去试试。");
            default: return new Wording(null, "我很喜欢我们好好聊天的时候，今晚能留一点时间，聊聊最近最开心的一件事吗？",
                    "今晚有空一起聊聊吗？", "今天发生了一件特别想讲给你听的事，晚上见？");
        }
    }

    private static final class Wording {
        final String check, opening, brief, casual;

        Wording(String check, String opening, String brief, String casual) {
            this.check = check;
            this.opening = opening;
            this.brief = brief;
            this.casual = casual;
        }
    }
}
