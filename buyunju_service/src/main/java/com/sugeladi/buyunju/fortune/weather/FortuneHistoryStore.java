package com.sugeladi.buyunju.fortune.weather;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.io.IOException;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;

@Repository
public class FortuneHistoryStore {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public FortuneHistoryStore(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    long save(String username, ObjectNode result) {
        GeneratedKeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO fortune_history (username, snapshot) VALUES (?, ?)", Statement.RETURN_GENERATED_KEYS);
            statement.setString(1, username);
            statement.setString(2, result.toString());
            return statement;
        }, keys);
        return keys.getKey().longValue();
    }

    ObjectNode list(String username, Long before, int limit, String city, String date) {
        // Existing snapshots have no separate date/city columns. Scan bounded pages until one extra match.
        List<ObjectNode> rows = new java.util.ArrayList<>();
        int batch = city.isEmpty() && date.isEmpty() ? limit + 1 : 50;
        long cursor = before == null ? Long.MAX_VALUE : before;
        while (rows.size() <= limit) {
            List<ObjectNode> page = jdbc.query(
                    "SELECT id, snapshot FROM fortune_history WHERE username = ? AND id < ? ORDER BY id DESC LIMIT ?",
                    (row, index) -> summary(row.getLong("id"), row.getString("snapshot")), username, cursor, batch);
            for (ObjectNode item : page) {
                if (item.path("city").asText().contains(city)
                        && (date.isEmpty() || date.equals(item.path("date").asText()))) rows.add(item);
            }
            if (page.size() < batch) break;
            cursor = page.get(batch - 1).path("id").asLong();
        }
        ObjectNode result = json.createObjectNode();
        ArrayNode items = result.putArray("items");
        rows.stream().limit(limit).forEach(items::add);
        if (rows.size() > limit) result.put("nextBefore", rows.get(limit - 1).path("id").asText());
        else result.putNull("nextBefore");
        return result;
    }

    ObjectNode get(String username, long id) {
        List<String> records = jdbc.queryForList("SELECT snapshot FROM fortune_history WHERE username = ? AND id = ?",
                String.class, username, id);
        if (records.isEmpty()) throw notFound();
        return decode(records.get(0)).put("historyId", Long.toString(id));
    }

    void delete(String username, long id) {
        if (jdbc.update("DELETE FROM fortune_history WHERE username = ? AND id = ?", username, id) == 0) {
            throw notFound();
        }
    }

    private ObjectNode summary(long id, String payload) {
        JsonNode snapshot = decode(payload);
        JsonNode reading = snapshot.path("reading");
        return json.createObjectNode().put("id", Long.toString(id)).put("createdAt", snapshot.path("createdAt").asText())
                .put("date", reading.path("date").asText()).put("zodiacName", reading.path("zodiacName").asText())
                .put("city", snapshot.path("location").path("name").asText())
                .put("condition", snapshot.path("weather").path("condition").asText());
    }

    private ObjectNode decode(String payload) {
        try {
            return (ObjectNode) json.readTree(payload);
        } catch (IOException exception) {
            throw new IllegalStateException("无法读取运势历史。", exception);
        }
    }

    private static WeatherFortuneException notFound() {
        return new WeatherFortuneException(HttpStatus.NOT_FOUND, "HISTORY_NOT_FOUND", "找不到这条历史记录。");
    }
}
