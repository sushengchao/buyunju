package com.sugeladi.buyunju.dto;

import com.sugeladi.buyunju.dto.DailyFortuneDTO.Section;
import lombok.Value;

@Value
public class PeriodFortuneDTO {
    String period;
    String startDate;
    String endDate;
    String timezone;
    String zodiacSign;
    String zodiacName;
    Section overall;
    Section work;
    Section relationships;
    String ruleVersion = "zodiac-period-v1";
    String note = "运势内容供娱乐与自我反思参考。";
}
