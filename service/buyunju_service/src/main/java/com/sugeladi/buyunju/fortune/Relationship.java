package com.sugeladi.buyunju.fortune;

public enum Relationship {
    LOVE("恋爱", "情感支持", "说出一个让你感到被在意的小动作。", "约会后问问对方，哪个瞬间最自在。"),
    MARRIAGE("婚姻", "生活节奏", "把这周最费心的一件家务写下来。", "主动认领一项固定分工，周末再一起调整。"),
    FRIEND("朋友", "沟通", "邀请对方分享一个最近的新兴趣。", "从对方的兴趣里挑一个，一起试一次。"),
    WORK("同事", "协作", "认领任务前，先说明交付时间和需要的支持。", "用一句话复述验收标准，约定反馈时间。"),
    FAMILY("家庭", "情感支持", "先问家人想倾诉还是想听办法。", "把关心落到一件对方愿意接受的小事上。"),
    CRUSH("暧昧", "沟通", "发出一次明确的邀请，给对方留出拒绝的空间。", "直接说清自己舒适的联系频率。");

    final String label, focus, first, second;

    Relationship(String label, String focus, String first, String second) {
        this.label = label;
        this.focus = focus;
        this.first = first;
        this.second = second;
    }
}
