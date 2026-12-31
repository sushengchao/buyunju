package com.sugeladi.buyunju.fortune;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

final class FortuneEditorial {
    private FortuneEditorial() {
    }

    static List<String[]> readRows(String filename, int columns) {
        String path = "/fortune/" + filename;
        InputStream input = FortuneEditorial.class.getResourceAsStream(path);
        if (input == null) throw new IllegalStateException("Missing fortune content: " + path);

        List<String[]> rows = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
            String line;
            int lineNumber = 0;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                if (line.trim().isEmpty() || line.startsWith("#")) continue;
                String[] fields = line.split("\t", -1);
                if (fields.length != columns || Arrays.stream(fields).anyMatch(field -> field.trim().isEmpty())) {
                    throw new IllegalStateException("Invalid row in " + path + ":" + lineNumber);
                }
                rows.add(fields);
            }
        } catch (IOException exception) {
            throw new IllegalStateException("Cannot read fortune content: " + path, exception);
        }
        return rows;
    }
}
