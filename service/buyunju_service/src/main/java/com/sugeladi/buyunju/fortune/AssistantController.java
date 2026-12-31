package com.sugeladi.buyunju.fortune;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.InputStream;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.TreeMap;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Semaphore;

@RestController
public class AssistantController {
    public static final String PATH = "/api/v1/assistant/chat";
    public static final String YI_PATH = "/api/v1/assistant/zhouyi";
    private final AssistantModel model;
    private final DailyFortuneService fortunes;
    private final ObjectMapper json;
    private final Semaphore slots = new Semaphore(6);
    private final Map<String, Integer> requests = new HashMap<>();
    private long minute;
    private int total;

    public AssistantController(AssistantModel model, DailyFortuneService fortunes, ObjectMapper json) {
        this.model = model;
        this.fortunes = fortunes;
        this.json = json;
    }

    @GetMapping(PATH)
    public ResponseEntity<?> status() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(Collections.singletonMap("configured", model.configured()));
    }

    @PostMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> chat(HttpServletRequest http) throws IOException {
        return handle(http, false);
    }

    @PostMapping(path = YI_PATH, consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> zhouyi(HttpServletRequest http) throws IOException {
        return handle(http, false, true);
    }

    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
    public static class YiPreview {
        public boolean consent;
        public String question;
        public String passage;

        void validate() {
            if (!consent || question == null || question.trim().isEmpty() || question.length() > 500
                    || passage == null || passage.trim().isEmpty() || passage.length() > 2500) {
                throw new IllegalArgumentException();
            }
        }
    }

    @PostMapping(path = "/api/v1/me/journal/review", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> review(HttpServletRequest http) throws IOException {
        return handle(http, true);
    }

    // Forward only the text the reader actually previewed, never fetch additional journal entries.
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
    public static class Review {
        public boolean consent;
        public TreeMap<String, String> notes;

        void validate() {
            if (!consent || notes == null || notes.size() < 2 || notes.size() > 7) throw new IllegalArgumentException();
            for (Map.Entry<String, String> note : notes.entrySet()) {
                String text = note.getValue();
                if (!note.getKey().matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") || text == null
                        || text.trim().isEmpty() || text.length() > 1000) throw new IllegalArgumentException();
                LocalDate.parse(note.getKey());
            }
            if (LocalDate.parse(notes.firstKey()).plusDays(6).isBefore(LocalDate.parse(notes.lastKey()))) {
                throw new IllegalArgumentException();
            }
        }
    }

    private ResponseEntity<?> handle(HttpServletRequest http, boolean weekly) throws IOException {
        return handle(http, weekly, false);
    }

    private ResponseEntity<?> handle(HttpServletRequest http, boolean weekly, boolean yi) throws IOException {
        String site = http.getHeader("Sec-Fetch-Site");
        if (site != null && !"same-origin".equals(site) && !"none".equals(site)) {
            return error(403, "请在卜运居页面内发起提问。");
        }
        if (!allow(http.getRemoteAddr())) return error(429, "提问有点频繁，请稍后再试。");
        // Bound the payload even for chunked requests, before binding history or user text.
        byte[] data = new byte[32769];
        int size = 0;
        InputStream input = http.getInputStream();
        while (size < data.length) {
            int count = input.read(data, size, data.length - size);
            if (count < 0) break;
            size += count;
        }
        if (size == data.length) return error(413, "对话内容过长，请精简后重试。");

        AssistantQuestion question = null;
        AssistantReading reading = null;
        Review review = null;
        YiPreview preview = null;
        try {
            if (yi) {
                preview = json.readValue(data, 0, size, YiPreview.class);
                if (preview == null) throw new IllegalArgumentException();
                preview.validate();
            } else if (weekly) {
                review = json.readValue(data, 0, size, Review.class);
                if (review == null) throw new IllegalArgumentException();
                review.validate();
            } else {
                question = json.readValue(data, 0, size, AssistantQuestion.class);
                if (question == null) throw new IllegalArgumentException();
                question.validate();
                reading = AssistantReading.forQuestion(question, fortunes);
            }
        } catch (IllegalArgumentException | DateTimeException | IOException invalid) {
            if (yi) return error(400, "请核对问题、所选卦文并确认发送。");
            if (weekly) return error(400, "请确认并选择同一周内至少两天的日记。");
            return error(400, "请检查星座、日期和问题内容，再试一次。");
        }

        String answer = null;
        String source = "builtin";
        if ((yi || weekly || question.useModel) && model.configured()) {
            source = "fallback";
            if (slots.tryAcquire()) {
                try {
                    answer = yi ? model.interpretYi(preview.question, preview.passage)
                            : weekly ? model.review(review.notes) : model.answer(question, reading);
                    if (answer != null) source = "ai";
                } finally {
                    slots.release();
                }
            }
        }
        Map<String, String> result = new LinkedHashMap<>();
        result.put("source", source);
        if (answer != null) result.put("answer", answer);
        else if (!weekly && !yi) result.put("answer", reading.suggest(question));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    // Per-instance limits for the public endpoint. Never trust a user-supplied forwarding header.
    private synchronized boolean allow(String client) {
        long now = System.currentTimeMillis() / 60000;
        if (minute != now) {
            requests.clear();
            minute = now;
            total = 0;
        }
        if (total >= 120 || requests.getOrDefault(client, 0) >= 15) return false;
        requests.merge(client, 1, Integer::sum);
        total++;
        return true;
    }

    private static ResponseEntity<?> error(int status, String message) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
                .body(Collections.singletonMap("message", message));
    }
}
