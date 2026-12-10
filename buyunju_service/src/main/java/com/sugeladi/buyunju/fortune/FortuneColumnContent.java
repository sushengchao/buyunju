package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO;
import com.sugeladi.buyunju.dto.FortuneColumnsDTO.Column;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

enum FortuneColumnContent {
    LOVE("love", "爱情",
            new Section("今天可以用具体的话表达好感。", "说出一个你喜欢的相处细节，让对方知道它为什么特别。"),
            new Section("亲密关系里，猜测往往比开口更费力。", "如果拿不准对方的意思，选个轻松的时机问一句。"),
            new Section("一起做件小事，容易聊起平常没机会聊的话。", "约喜欢的人散步，或在家一起挑一部电影。"),
            new Section("给彼此留一点独处时间，相处可以更自在。", "如果今天需要安静，告诉对方你什么时候愿意再聊。"),
            new Section("熟悉的人也有你没听过的故事。", "问对方最近在期待什么，先听完再分享自己的答案。"),
            new Section("爱情里的关心可以从记得一件小事开始。", "回想对方最近提过的一个计划，找机会问问进展。")),
    CAREER("career", "职业",
            new Section("眼下的任务里，可能藏着一个值得继续练习的技能。", "挑一个高频难点，记下你想尝试的新做法。"),
            new Section("把成果说清楚，有助于别人了解你的贡献。", "用三句话记录一次工作成果，写明问题、行动和结果。"),
            new Section("职业方向可以通过小范围尝试慢慢变清晰。", "选一个感兴趣的岗位，记下它常见的两项职责。"),
            new Section("今天适合找一个角度收集工作反馈。", "把一个具体问题带给熟悉项目的同事，听听他们的经验。"),
            new Section("需要新思路时，可以留意同事怎样处理类似问题。", "选一个遇到过的难题，和同事交换处理办法。"),
            new Section("你已经做过的事，可能比想象中更适合作为经验案例。", "写下一次从卡住到解决的经历，留作复盘素材。")),
    FINANCE("finance", "财务",
            new Section("最近一些小额开支，合在一起更容易看出习惯。", "翻看近几天的记录，找出出现得最频繁的一类支出。"),
            new Section("把必需支出和临时想买的东西分开，购物清单会更清楚。", "列出打算买的几样东西，标记哪些近期确实会用到。"),
            new Section("自动续费容易被日常账单掩盖。", "看一眼本月的续订清单，记录你想重新考虑的项目。"),
            new Section("外出开支可以提前做个简单计划。", "出门前列一下交通、餐饮和其他可能用到的项目。"),
            new Section("回顾一笔满意的消费，有助于了解自己重视什么。", "想想那笔钱花在哪里，以及它为什么让你觉得值得。"),
            new Section("把共同开支记清楚，后续沟通会省些力气。", "如果和他人合付了一笔账，今天可以把金额和用途记下来。")),
    HEALTH("health", "健康",
            new Section("忙起来时，给自己留一点休息空间。", "在日程里空出几分钟，起来走走或到窗边看看远处。"),
            new Section("今天可以留意哪段时间最适合安静下来。", "给自己安排一个短暂停顿，听听音乐或看看窗外。"),
            new Section("固定的小习惯可以让日程更从容。", "挑一个容易做到的休息时段，在日历里留个位置。"),
            new Section("连续坐着处理事情时，容易忘了留空当。", "做完手头一件事后，换个位置放松一下。"),
            new Section("今天可以给晚上的安排多留一点余地。", "把明早要用的东西提前收好，给睡前留些空闲时间。"),
            new Section("忙碌的一天也可以有一段属于自己的步调。", "如果方便，选一段熟悉的路，按舒服的节奏走一走。"));

    private final String id;
    private final String title;
    private final Section[] options;

    FortuneColumnContent(String id, String title, Section... options) {
        this.id = id;
        this.title = title;
        this.options = options;
    }

    static FortuneColumnsDTO forDate(LocalDate date, ZoneId timezone, ZodiacSign sign) {
        List<Column> columns = new ArrayList<>();
        for (FortuneColumnContent theme : values()) {
            columns.add(theme.reading(date, sign));
        }
        return new FortuneColumnsDTO(date.toString(), timezone.getId(), sign.name(), sign.getDisplayName(), columns);
    }

    private Column reading(LocalDate date, ZodiacSign sign) {
        int signIndex = sign.ordinal();
        int offset = signIndex + ordinal() * (1 + signIndex / options.length);
        int index = (int) Math.floorMod(date.toEpochDay() + offset, (long) options.length);
        Section option = options[index];
        return new Column(id, title, option.getSummary(), option.getAdvice());
    }
}
