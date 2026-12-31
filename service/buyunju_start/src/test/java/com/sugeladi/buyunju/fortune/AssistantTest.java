package com.sugeladi.buyunju.fortune;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sun.net.httpserver.HttpServer;
import org.junit.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.Assert.*;

public class AssistantTest {
    private final ObjectMapper json = new ObjectMapper();
    private final DailyFortuneService service = new DailyFortuneService();
    private final AssistantController controller = new AssistantController(
            new AssistantModel(json, "", "", "", 1000), service, json);

    private ObjectNode question(String topic) {
        return json.createObjectNode().put("sign", "ARIES").put("date", "2026-12-24")
                .put("topic", topic).put("question", "该怎么开始？");
    }

    private MockHttpServletRequest post(ObjectNode body) throws IOException {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", AssistantController.PATH);
        request.setContent(json.writeValueAsBytes(body));
        return request;
    }

    private JsonNode response(AssistantController api, ObjectNode body) throws IOException {
        ResponseEntity<?> result = api.chat(post(body));
        assertEquals(200, result.getStatusCodeValue());
        assertEquals("no-store", result.getHeaders().getCacheControl());
        return json.valueToTree(result.getBody());
    }

    @Test
    public void usesTheActualColumnAndPeriodAndLabelsBuiltInReplies() throws IOException {
        service.columnsForSign("ARIES", "2026-12-24", null).getColumns().forEach(column -> {
            AssistantQuestion q = json.convertValue(question(column.getId()), AssistantQuestion.class);
            String answer = AssistantReading.forQuestion(q, service).suggest(q);
            assertTrue(answer.contains(column.getSummary()));
            assertTrue(answer.contains(column.getAdvice()));
        });
        JsonNode week = response(controller, question("work").put("period", "week"));
        assertEquals("builtin", week.path("source").asText());
        assertTrue(week.path("answer").asText().contains(service.periodForSign(
                "ARIES", "week", "2026-12-24", null).getWork().getAdvice()));
        JsonNode weather = response(controller, question("overall").put("weather", "小雨 · 户外活动")
                .put("question", "出门怎么安排？"));
        assertTrue(weather.path("answer").asText().contains("室内"));
    }

    @Test
    public void luckyPromptsUseTheSelectedDayAndNeverInventPeriodScores() throws IOException {
        ObjectNode input = question("overall").put("question", "幸运色和宜忌是什么？");
        String answer = response(controller, input).path("answer").asText();
        com.sugeladi.buyunju.dto.DailyFortuneDTO.Highlights actual =
                service.forSign("ARIES", "2026-12-24", null).highlights;
        assertTrue(answer.contains(actual.color) && answer.contains(actual.favor) && answer.contains(actual.avoid));
        assertTrue(response(controller, input.put("period", "month")).path("answer").asText().contains("切回日运"));
    }

    @Test
    public void handlesAllRelationshipsAndKeepsTheSituationWhenRephrasing() throws IOException {
        for (Relationship relation : Relationship.values()) {
            ObjectNode pair = question("pair").put("with", "LEO").put("relation", relation.name());
            assertTrue(response(controller, pair).path("answer").asText().contains(relation.label));
            pair.put("question", "再短一点");
            assertFalse(response(controller, pair).path("answer").asText().isEmpty());
        }
        ObjectNode pair = question("pair").put("with", "LEO").put("relation", "FRIEND").put("question", "帮我回复");
        pair.putArray("history").addObject().put("question", "他取消了两次，怎么办？").put("answer", "先沟通。");
        String opener = response(controller, pair).path("answer").asText();
        assertTrue(opener.contains("没约成"));
        pair.put("question", "再短一点");
        String brief = response(controller, pair).path("answer").asText();
        assertTrue(brief.contains("提前"));
        assertTrue(brief.length() < opener.length());
    }

    @Test
    public void differentiatesFirstQuestionsFromShorterOrMoreCasualRewrites() throws IOException {
        ObjectNode first = question("pair").put("with", "LEO").put("relation", "CRUSH")
                .put("question", "如何自然地发出邀请？");
        assertTrue(response(controller, first).path("answer").asText().contains("白羊座 × 狮子座"));
        first.putArray("history").addObject().put("question", "如何自然地发出邀请？").put("answer", "一起喝咖啡吗？");
        String reworded = response(controller, first.put("question", "换个自然的说法")).path("answer").asText();
        assertTrue(reworded.contains("小店"));

        ObjectNode lucky = question("overall").put("question", "再短一点");
        lucky.putArray("history").addObject().put("question", "今天的幸运色和宜忌是什么？").put("answer", "原解读");
        String shortAnswer = response(controller, lucky).path("answer").asText();
        assertTrue(shortAnswer.length() < 60 && shortAnswer.contains("幸运色"));
    }

    @Test
    public void rejectsInvalidContextsAndLimitsBeforeAnyProviderCall() throws IOException {
        ObjectNode tooMany = question("overall");
        tooMany.putArray("history").add(1).add(2).add(3).add(4).add(5);
        for (ObjectNode body : Arrays.asList(question("pair"), question("wrong"), question("work").put("date", "x"),
                question("overall").put("question", "  "), question("love").put("period", "week"),
                question("health").put("tone", "bad"), tooMany)) {
            assertEquals(400, controller.chat(post(body)).getStatusCodeValue());
        }
        MockHttpServletRequest large = post(question("work"));
        large.setContent(new byte[32769]);
        assertEquals(413, controller.chat(large).getStatusCodeValue());
        MockHttpServletRequest crossSite = post(question("work"));
        crossSite.addHeader("Sec-Fetch-Site", "cross-site");
        assertEquals(403, controller.chat(crossSite).getStatusCodeValue());
        assertFalse(new AssistantModel(json, "http://example.org/chat", "demo", "", 1000).configured());
    }

    @Test
    public void configuredEndpointReceivesOnlyTheChosenContextAndHasLocalFallback() throws IOException {
        HttpServer stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        AtomicReference<JsonNode> payload = new AtomicReference<>();
        AtomicReference<String> auth = new AtomicReference<>();
        stub.createContext("/chat", exchange -> {
            auth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            payload.set(json.readTree(exchange.getRequestBody()));
            byte[] answer = "{\"choices\":[{\"message\":{\"content\":\"测试回答\"}}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, answer.length);
            exchange.getResponseBody().write(answer);
            exchange.close();
        });
        stub.createContext("/failed", exchange -> {
            exchange.sendResponseHeaders(503, -1);
            exchange.close();
        });
        stub.start();
        try {
            String url = "http://127.0.0.1:" + stub.getAddress().getPort();
            AssistantController api = new AssistantController(new AssistantModel(json, url + "/chat",
                    "test-model", "test-key", 3000), service, json);
            ObjectNode input = question("career").put("background", "摄影").put("weather", "晴");
            input.putArray("history").addObject().put("question", "如何汇报？").put("answer", "列出进度。");
            assertEquals("builtin", response(api, input).path("source").asText());
            assertNull(payload.get());
            JsonNode answer = response(api, input.put("useModel", true));
            assertEquals("ai", answer.path("source").asText());
            assertEquals("测试回答", answer.path("answer").asText());
            assertEquals("Bearer test-key", auth.get());
            assertEquals("test-model", payload.get().path("model").asText());
            JsonNode messages = payload.get().path("messages");
            assertEquals(4, messages.size());
            assertEquals("列出进度。", messages.path(2).path("content").asText());
            String details = messages.path(3).path("content").asText();
            assertTrue(details.contains("摄影") && details.contains("晴") && details.contains("白羊座"));
            assertFalse(payload.get().toString().contains("test-key"));
            ObjectNode review = json.createObjectNode().put("consent", true).put("username", "never-send");
            review.putObject("notes").put("2026-12-30", "散步").put("2027-01-01", "阅读");
            JsonNode summary = json.valueToTree(api.review(post(review)).getBody());
            assertEquals("ai", summary.path("source").asText());
            assertEquals("测试回答", summary.path("answer").asText());
            assertTrue(payload.get().toString().contains("阅读"));
            assertFalse(payload.get().toString().contains("never-send"));
            assertFalse(payload.get().toString().contains("摄影"));
            ObjectNode yi = json.createObjectNode().put("question", "要不要换书桌？")
                    .put("passage", "井卦，井渫不食").put("room", "never-send");
            assertEquals(400, api.zhouyi(post(yi)).getStatusCodeValue());
            assertEquals(200, api.zhouyi(post(yi.put("consent",true))).getStatusCodeValue());
            assertTrue(payload.get().toString().contains("井渫不食"));
            assertTrue(payload.get().toString().contains("要不要换书桌"));
            assertFalse(payload.get().toString().contains("never-send"));
            assertFalse(payload.get().toString().contains("摄影"));
            assertEquals("builtin", json.valueToTree(controller.zhouyi(post(yi)).getBody()).path("source").asText());
            AssistantController unavailable = new AssistantController(new AssistantModel(json, url + "/failed",
                    "test-model", "test-key", 1000), service, json);
            assertEquals("fallback", response(unavailable, input).path("source").asText());
            assertEquals("fallback", json.valueToTree(unavailable.zhouyi(post(yi)).getBody()).path("source").asText());
        } finally {
            stub.stop(0);
        }
    }
}
