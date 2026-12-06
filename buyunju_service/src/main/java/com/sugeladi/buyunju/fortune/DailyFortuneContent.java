package com.sugeladi.buyunju.fortune;

import com.sugeladi.buyunju.dto.DailyFortuneDTO;
import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;

import java.time.LocalDate;
import java.time.ZoneId;

enum DailyFortuneContent {
    PRIORITIZE(
            new Section("今天适合收拢注意力，把最重要的一件事先安排好。",
                    "从待办中选出一件今天必须完成的事，给它留出一段连续时间。"),
            new Section("多个任务可能争抢时间，先问清交付范围会更顺。",
                    "开工前写下一句话，说明今天要交付什么、几点交付。"),
            new Section("把自己的时间安排说清楚，有助于避免对方空等。",
                    "如果需要晚点回复，先发一条短消息，约定一个具体时间。")),
    START_SMALL(
            new Section("今天适合从一个小动作开始，边做边看思路是否清晰。",
                    "选一个搁置的计划，定十分钟，只做第一步。"),
            new Section("手上的新任务可以先形成一版草稿。",
                    "先列三个要点，找一位同事确认方向，再补细节。"),
            new Section("一件具体的小事能让交流更自然。",
                    "想联系谁时，可以发一句近期问候，或分享一件你们都感兴趣的小事。")),
    VERIFY(
            new Section("今天适合确认细节，尤其是临时调整过的安排。",
                    "挑一件重要安排，核对时间、地点和负责人。"),
            new Section("口头约定容易遗漏，留下简短记录能减少来回确认。",
                    "会议结束后发三行纪要，列出决定、负责人和截止时间。"),
            new Section("对方的话如果有两种理解，可以先问一句。",
                    "复述自己理解的重点，请对方确认或补充。")),
    MAKE_ROOM(
            new Section("今天可以给日程留一点弹性，方便应对临时变化。",
                    "在两件紧凑的安排之间留出十五分钟缓冲。"),
            new Section("如果有新增任务，先确认它在现有安排中的顺序。",
                    "接到临时需求时，和对方对齐截止时间以及需要顺延的工作。"),
            new Section("提前说明自己的时间边界，让对方更容易安排。",
                    "遇到时间冲突时，给出两个你能赴约的时间。")),
    COLLABORATE(
            new Section("今天适合把卡住的事情拿出来交流，看看是否有新的思路。",
                    "找一个合适的人说明卡点，提出一个具体问题。"),
            new Section("协作时，把你已有的信息先发给对方会更省时间。",
                    "求助时附上目标、已经试过的做法和需要对方确认的事项。"),
            new Section("及时回应别人的帮助，有助于延续这次交流。",
                    "给今天帮到你的人道谢，具体说出哪件事对你有帮助。")),
    WRAP_UP(
            new Section("今天适合收尾，把已完成的进展和下一步都理出来。",
                    "晚些时候写下今天完成的一件事，以及明天可以接着做的一步。"),
            new Section("已经推进到尾声的任务，值得再过一遍交付清单。",
                    "检查文档版本、收件人和附件，再发出交付消息。"),
            new Section("有过承诺的事情可以及时回音。",
                    "回看一条待回复的消息，告诉对方目前的进度和下一次更新时间。"));

    // 修改编排或文案时同步更新版本，方便调用方识别结果变化。
    private static final String RULE_VERSION = "zodiac-daily-v1";
    private static final DailyFortuneContent[] ROTATION = values();

    private final Section overall;
    private final Section work;
    private final Section relationships;

    DailyFortuneContent(Section overall, Section work, Section relationships) {
        this.overall = overall;
        this.work = work;
        this.relationships = relationships;
    }

    static DailyFortuneDTO forDate(LocalDate date, ZoneId timezone, ZodiacSign sign) {
        int index = (int) Math.floorMod(date.toEpochDay() + sign.ordinal(), (long) ROTATION.length);
        DailyFortuneContent content = ROTATION[index];
        return new DailyFortuneDTO(date.toString(), timezone.getId(), sign.name(), sign.getDisplayName(),
                RULE_VERSION, content.overall, content.work, content.relationships);
    }
}
