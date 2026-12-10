package com.sugeladi.buyunju.dto;

import lombok.Value;

import java.util.List;

@Value
public class FortuneColumnsDTO {
    String date;
    String timezone;
    String zodiacSign;
    String zodiacName;
    List<Column> columns;

    @Value
    public static class Column {
        String id;
        String title;
        String summary;
        String advice;
    }
}
