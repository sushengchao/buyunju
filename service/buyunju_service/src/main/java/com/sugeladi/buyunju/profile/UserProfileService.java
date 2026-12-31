package com.sugeladi.buyunju.profile;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sugeladi.buyunju.dto.UserProfileDTO;
import com.sugeladi.buyunju.fortune.ZodiacSign;
import com.sugeladi.buyunju.request.UserProfileRequest;
import com.sugeladi.buyunju.request.UserProfileRequest.Gender;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class UserProfileService {
    private static final ZoneId PROFILE_ZONE = ZoneId.of("Asia/Shanghai");
    private static final Pattern DATE_FORMAT = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");
    private static final TypeReference<List<String>> HOBBY_LIST = new TypeReference<List<String>>() {};

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public UserProfileService(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public UserProfileDTO get(String username) {
        List<UserProfileRequest> rows = jdbc.query(
                "SELECT nickname, gender, birth_date, occupation, hobbies FROM user_profile WHERE username = ?",
                (row, index) -> {
                    String gender = row.getString("gender");
                    return new UserProfileRequest(row.getString("nickname"), gender == null ? null : Gender.valueOf(gender),
                            row.getString("birth_date"), row.getString("occupation"), readHobbies(row.getString("hobbies")));
                }, username);
        UserProfileRequest fields = rows.isEmpty()
                ? new UserProfileRequest(null, null, null, null, Collections.emptyList()) : rows.get(0);
        return describe(username, fields, LocalDate.now(PROFILE_ZONE));
    }

    public UserProfileDTO update(String username, UserProfileRequest input) {
        LocalDate today = LocalDate.now(PROFILE_ZONE);
        UserProfileRequest fields = new UserProfileRequest(text(input.nickname, 64, "nickname"), input.gender,
                birthDate(input.birthDate, today), text(input.occupation, 100, "occupation"), hobbies(input.hobbies));
        jdbc.update("INSERT INTO user_profile (username, nickname, gender, birth_date, occupation, hobbies) VALUES (?, ?, ?, ?, ?, ?) "
                        + "ON DUPLICATE KEY UPDATE nickname = VALUES(nickname), gender = VALUES(gender), "
                        + "birth_date = VALUES(birth_date), occupation = VALUES(occupation), hobbies = VALUES(hobbies)",
                username, fields.nickname, fields.gender == null ? null : fields.gender.name(), fields.birthDate,
                fields.occupation, writeHobbies(fields.hobbies));
        return describe(username, fields, today);
    }

    private static UserProfileDTO describe(String username, UserProfileRequest fields, LocalDate today) {
        if (fields.birthDate == null) {
            return new UserProfileDTO(username, fields, null, null, null);
        }
        LocalDate birthDate = LocalDate.parse(fields.birthDate);
        ZodiacSign sign = ZodiacSign.fromBirthDate(birthDate);
        return new UserProfileDTO(username, fields, Period.between(birthDate, today).getYears(), sign.name(), sign.getDisplayName());
    }

    private static String text(String value, int limit, String field) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.codePointCount(0, trimmed.length()) > limit) {
            throw new InvalidProfileException(field + " 最多允许 " + limit + " 个字符。");
        }
        return trimmed;
    }

    private static String birthDate(String value, LocalDate today) {
        if (value == null) {
            return null;
        }
        if (!DATE_FORMAT.matcher(value).matches()) {
            throw new InvalidProfileException("birthDate 必须为 yyyy-MM-dd 格式的公历日期。");
        }
        try {
            LocalDate date = LocalDate.parse(value);
            if (date.getYear() >= 1000 && !date.isAfter(today)) {
                return value;
            }
        } catch (DateTimeParseException exception) {
            throw new InvalidProfileException("birthDate 必须为有效的公历日期。");
        }
        throw new InvalidProfileException("birthDate 必须在公元 1000 年至今天之间。");
    }

    private static List<String> hobbies(List<String> values) {
        if (values == null) {
            return Collections.emptyList();
        }
        if (values.size() > 20) {
            throw new InvalidProfileException("hobbies 最多允许 20 项。");
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String value : values) {
            String item = text(value, 40, "每项爱好");
            if (item == null) {
                throw new InvalidProfileException("每项爱好都必须填写内容。");
            }
            unique.add(item);
        }
        return new ArrayList<>(unique);
    }

    private List<String> readHobbies(String value) {
        try {
            return json.readValue(value, HOBBY_LIST);
        } catch (IOException exception) {
            throw new IllegalStateException("个人资料的爱好数据无法读取。", exception);
        }
    }

    private String writeHobbies(List<String> values) {
        try {
            return json.writeValueAsString(values);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("无法保存爱好。", exception);
        }
    }

    static class InvalidProfileException extends IllegalArgumentException {
        InvalidProfileException(String message) {
            super(message);
        }
    }
}
