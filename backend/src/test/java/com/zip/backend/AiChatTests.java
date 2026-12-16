package com.zip.backend;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.zip.backend.ai.GeminiClient;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

/** Saved AI conversations with Gemini itself replaced by a fake (no network, no real key). */
@SpringBootTest(properties = {"zip.oauth.frontend-url=http://localhost:3000", "zip.ai.daily-limit=2"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class AiChatTests {
    private static final byte[] PNG = Base64.getDecoder().decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1sAAAAASUVORK5CYII=");

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @MockitoBean GeminiClient gemini;

    private void seedUser(long id, String loginId) {
        jdbc.update("INSERT INTO users (id, login_id, password_hash, email, nickname, address) VALUES (?, ?, ?, ?, '테스터', '서울 마포구')",
            id, loginId, passwords.encode("abcd123!"), loginId + "@zip.com");
        jdbc.update("INSERT INTO user_settings (user_id) VALUES (?)", id);
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) SELECT ?, id, CURRENT_TIMESTAMP FROM terms_documents WHERE version = '2026-10-18'", id);
    }

    private String login(String loginId) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + loginId + "\",\"password\":\"abcd123!\",\"remember\":false}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + com.jayway.jsonpath.JsonPath.read(body, "$.accessToken");
    }

    private String newConversation(String token, String entryPoint, String topic) throws Exception {
        String body = mvc.perform(post("/api/ai/conversations").header("Authorization", token).contentType("application/json")
            .content("{\"entryPoint\":\"" + entryPoint + "\",\"topic\":" + (topic == null ? "null" : "\"" + topic + "\"") + "}"))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(body, "$.id");
    }

    private static String ask(String text) { return "{\"text\":\"" + text + "\"}"; }

    private org.springframework.test.web.servlet.ResultActions record(String token, String id, String card) throws Exception {
        return mvc.perform(post("/api/ai/conversations/" + id + "/exchanges").header("Authorization", token)
            .contentType("application/json").content("{\"text\":\"질문\",\"reply\":\"답\",\"card\":" + card + "}"));
    }

    @Test void anEmptyConversationKeepsNullFieldsInTheList() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        var creation = mvc.perform(post("/api/ai/conversations").header("Authorization", token).contentType("application/json")
                .content("""
                    {"entryPoint":"HOME_MODAL"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").isString());
        String id = com.jayway.jsonpath.JsonPath.read(creation.andReturn().getResponse().getContentAsString(), "$.id");
        creation.andExpect(content().json("""
            {"id":"%s"}
            """.formatted(id), JsonCompareMode.STRICT));
        String aiPageId = newConversation(token, "AI_PAGE", null);
        jdbc.update("UPDATE ai_conversations SET updated_at = ? WHERE id = ?",
            Timestamp.from(Instant.parse("2026-11-21T02:00:00Z")), Long.parseLong(id));

        mvc.perform(get("/api/ai/conversations").header("Authorization", token).param("entryPoint", "HOME_MODAL"))
            .andExpect(status().isOk())
            .andExpect(content().json("""
                [{"id":"%s","title":null,"topic":null,"entryPoint":"HOME_MODAL","updatedAt":"2026-11-21T02:00:00Z"}]
                """.formatted(id), JsonCompareMode.STRICT));
        mvc.perform(get("/api/ai/conversations").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].id").value(aiPageId)).andExpect(jsonPath("$[0].entryPoint").value("AI_PAGE"))
            .andExpect(jsonPath("$[1].id").value(id));
        mvc.perform(get("/api/ai/conversations").header("Authorization", token).param("entryPoint", "UNKNOWN"))
            .andExpect(status().isBadRequest());
    }

    @Test void aQuestionIsAnsweredAndBothMessagesAreSaved() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any())).thenReturn("식초와 베이킹소다를 써 보세요.");
        String id = newConversation(token, "AI_PAGE", "qna");

        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("곰팡이 어떻게 지워요?")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.id").isString())
            .andExpect(jsonPath("$.user.role").value("USER"))
            .andExpect(jsonPath("$.user.card").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.reply.role").value("ASSISTANT"))
            .andExpect(jsonPath("$.reply.createdAt").isString())
            .andExpect(jsonPath("$.reply.card").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.reply.text").value("식초와 베이킹소다를 써 보세요."));

        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(2))
            .andExpect(jsonPath("$.messages[0].text").value("곰팡이 어떻게 지워요?")).andExpect(jsonPath("$.messages[1].role").value("ASSISTANT"))
            .andExpect(jsonPath("$.messages[0].card").doesNotHaveJsonPath()).andExpect(jsonPath("$.messages[1].card").doesNotHaveJsonPath());
        mvc.perform(get("/api/ai/conversations?entryPoint=AI_PAGE").header("Authorization", token))
            .andExpect(jsonPath("$[0].title").value("곰팡이 어떻게 지워요?")).andExpect(jsonPath("$[0].topic").value("qna"));
        assertEquals(1, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id = 1", Integer.class));
    }

    @Test void nullAndBlankTextAreRejectedBeforeCallingAiOrSavingMessages() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "AI_PAGE", null);
        String conversation = "/api/ai/conversations/" + id;

        for (String invalid : List.of("null", "\"\"", "\" \\t\\n \"")) {
            mvc.perform(post(conversation + "/messages").header("Authorization", token).contentType("application/json")
                .content("{\"text\":%s}".formatted(invalid)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
            mvc.perform(post(conversation + "/exchanges").header("Authorization", token).contentType("application/json")
                .content("{\"text\":%s,\"reply\":\"답변\"}".formatted(invalid)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
            mvc.perform(post(conversation + "/exchanges").header("Authorization", token).contentType("application/json")
                .content("{\"text\":\"질문\",\"reply\":%s}".formatted(invalid)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
        }

        mvc.perform(get(conversation + "/messages/page").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.messages").isEmpty());
        verifyNoInteractions(gemini);
    }

    @Test void messagePagesUseAnExclusiveCursorAndKeepTheirOrderWhenNewMessagesArrive() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "AI_PAGE", null);
        String other = newConversation(token, "HOME_MODAL", null);
        String insert = """
            INSERT INTO ai_messages (id, conversation_id, role, content, created_at)
            VALUES (?, ?, 'USER', ?, CURRENT_TIMESTAMP)
            """;
        for (int number = 1; number <= 81; number++) {
            jdbc.update(insert, number * 2, Long.parseLong(id), "메시지 " + number);
            jdbc.update(insert, number * 2 + 1, Long.parseLong(other), "다른 대화 " + number);
        }
        String path = "/api/ai/conversations/" + id + "/messages";
        var firstPage = mvc.perform(get(path + "/page").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(40))
            .andExpect(jsonPath("$.messages[0].id").value("84"))
            .andExpect(jsonPath("$.messages[39].id").value("162"))
            .andExpect(jsonPath("$.nextBeforeId").value("84"));
        String before = com.jayway.jsonpath.JsonPath.read(firstPage.andReturn().getResponse().getContentAsString(), "$.nextBeforeId");
        jdbc.update(insert, 164, Long.parseLong(id), "새 메시지");
        mvc.perform(get(path + "/page").param("beforeId", before).header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(40))
            .andExpect(jsonPath("$.messages[0].id").value("4"))
            .andExpect(jsonPath("$.messages[39].id").value("82"))
            .andExpect(jsonPath("$.nextBeforeId").value("4"));
        mvc.perform(get(path + "/page").param("beforeId", "4").param("limit", "1").header("Authorization", token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.messages.length()").value(1))
            .andExpect(jsonPath("$.messages[0].id").value("2"))
            .andExpect(jsonPath("$.nextBeforeId").value(org.hamcrest.Matchers.nullValue()));
        verifyNoInteractions(gemini);
    }

    @Test void messagePagesValidateInputsAndRequireAnOwnedConversation() throws Exception {
        seedUser(1, "tester01");
        seedUser(2, "tester02");
        String owner = login("tester01");
        String other = login("tester02");
        String path = "/api/ai/conversations/" + newConversation(owner, "AI_PAGE", null) + "/messages/page";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", other)).andExpect(status().isNotFound());
        mvc.perform(get(path).header("Authorization", owner))
            .andExpect(status().isOk())
            .andExpect(content().json("""
                {"messages":[],"nextBeforeId":null}
                """, JsonCompareMode.STRICT));
        for (String limit : List.of("0", "41", "abc")) {
            mvc.perform(get(path).param("limit", limit).header("Authorization", owner)).andExpect(status().isBadRequest());
        }
        for (String before : List.of("0", "-1", "abc")) {
            mvc.perform(get(path).param("beforeId", before).header("Authorization", owner)).andExpect(status().isBadRequest());
        }
    }

    @Test void theHistorySentToTheAiComesFromTheDatabase() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any())).thenReturn("첫 답").thenAnswer(call -> {
            List<GeminiClient.Turn> turns = call.getArgument(1);
            assertEquals(3, turns.size());
            assertEquals("user", turns.get(0).role());
            assertEquals("첫 질문", turns.get(0).text());
            assertEquals("model", turns.get(1).role());
            assertEquals("둘째 질문", turns.get(2).text());
            return "둘째 답";
        });
        String id = newConversation(token, "HOME_MODAL", null);
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("첫 질문"))).andExpect(status().isOk());
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("둘째 질문"))).andExpect(status().isOk());
    }

    @Test void aPhotoWithoutTextUsesTheSavedConversationAndOnlyStoresText() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "AI_PAGE", "trash");
        String path = "/api/ai/conversations/" + id;
        mvc.perform(post(path + "/exchanges").header("Authorization", token).contentType("application/json")
            .content("{\"text\":\"이 물건은 어떻게 버려요?\",\"reply\":\"사진을 찍어 보여 주세요.\"}"))
            .andExpect(status().isOk());
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any(), any())).thenAnswer(call -> {
            assertTrue(call.<String>getArgument(0).contains("사용자가 선택한 주제: 분리배출"));
            assertEquals(List.of(
                new GeminiClient.Turn("user", "이 물건은 어떻게 버려요?"),
                new GeminiClient.Turn("model", "사진을 찍어 보여 주세요."),
                new GeminiClient.Turn("user", "사진을 첨부했어요.")), call.getArgument(1));
            com.zip.backend.documents.DocumentPhoto photo = call.getArgument(2);
            assertEquals("image/png", photo.mime());
            assertArrayEquals(PNG, photo.bytes());
            return "사진만으로는 물건의 재질을 확인하기 어려워요.";
        });

        mvc.perform(multipart(path + "/messages").file(new MockMultipartFile("photo", "sample.png", "image/png", PNG))
            .header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.text").value("사진을 첨부했어요."))
            .andExpect(jsonPath("$.reply.text").value("사진만으로는 물건의 재질을 확인하기 어려워요."));

        mvc.perform(get(path + "/messages/page").header("Authorization", token))
            .andExpect(jsonPath("$.messages.length()").value(4)).andExpect(jsonPath("$.messages[2].text").value("사진을 첨부했어요."));
        assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE attachment_id IS NOT NULL", Long.class));
        assertEquals(1, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id = 1", Integer.class));
    }

    @Test void aMissingOrInvalidPhotoAndAnUnownedConversationAreRejected() throws Exception {
        seedUser(1, "tester01");
        seedUser(2, "tester02");
        String token = login("tester01");
        String otherToken = login("tester02");
        String path = "/api/ai/conversations/" + newConversation(token, "AI_PAGE", null) + "/messages";
        when(gemini.enabled()).thenReturn(true);

        mvc.perform(multipart(path).header("Authorization", token)).andExpect(status().isBadRequest());
        mvc.perform(multipart(path).file(new MockMultipartFile("photo", "sample.png", "image/png", new byte[] {1, 2}))
            .header("Authorization", token)).andExpect(status().isBadRequest());
        mvc.perform(multipart(path).file(new MockMultipartFile("photo", "sample.png", "image/png", PNG))
            .param("text", "x".repeat(2001)).header("Authorization", token)).andExpect(status().isBadRequest());
        mvc.perform(multipart(path).file(new MockMultipartFile("photo", "sample.png", "image/png", PNG))
            .header("Authorization", otherToken)).andExpect(status().isNotFound());
        assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages", Long.class));
        assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM ai_usage_daily", Long.class));
    }

    @Test void theTopicGuidesTheAnswerWithoutChangingTheKeyword() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "AI_PAGE", "cook");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any())).thenAnswer(call -> {
            String system = call.getArgument(0);
            List<GeminiClient.Turn> turns = call.getArgument(1);
            assertTrue(system.contains("사용자가 선택한 주제: 분리배출"));
            assertEquals(1, turns.size());
            assertEquals("치킨 뼈", turns.get(0).text());
            return "치킨 뼈는 일반쓰레기로 버려 주세요.";
        });

        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token)
            .contentType("application/json").content("{\"text\":\"치킨 뼈\",\"topic\":\"trash\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.text").value("치킨 뼈"))
            .andExpect(jsonPath("$.reply.text").value("치킨 뼈는 일반쓰레기로 버려 주세요."));
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.messages[0].text").value("치킨 뼈"));
    }

    @Test void anExchangeTheAppAnsweredItselfIsSavedWithItsCard() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "HOME_MODAL", "summary");
        String card = """
            {"type":"SPEND_SUMMARY","data":{"month":11,"total":120000,"fixed":100000,"income":150000,
              "rows":[["월세",100000],["식비",20000]],"top":["식비",20000]}}
            """;
        record(token, id, card)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.card").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.reply.card").value(org.hamcrest.Matchers.aMapWithSize(2)))
            .andExpect(jsonPath("$.reply.card.data.prevTotal").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.reply.card.data.top[1]").value(20000));
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(jsonPath("$.messages[1].card.data.rows[0][0]").value("월세"))
            .andExpect(jsonPath("$.messages[1].card.data.income").value(150000));
        record(token, id, """
            {"type":"SPEND_SUMMARY","data":{"month":12,"total":0,"fixed":0,"prevTotal":120000,"rows":[],"top":null}}
            """)
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reply.card.data.top").hasJsonPath())
            .andExpect(jsonPath("$.reply.card.data.top").isEmpty())
            .andExpect(jsonPath("$.reply.card.data.prevTotal").value(120000))
            .andExpect(jsonPath("$.reply.card.data.income").doesNotHaveJsonPath());
        assertEquals(0, jdbc.queryForList("SELECT question_count FROM ai_usage_daily WHERE user_id = 1").size());
        verifyNoInteractions(gemini);
    }

    @Test void linkVariantsAndAnExplicitNullCardKeepTheirWireShapes() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "HOME_MODAL", null);
        record(token, id, "null").andExpect(status().isOk()).andExpect(jsonPath("$.reply.card").doesNotHaveJsonPath());
        record(token, id, """
            {"type":"LINK","data":{"to":"/ai","topicId":"clean","keyword":"곰팡이"}}
            """).andExpect(status().isOk());
        record(token, id, """
            {"type":"LINK","data":{"to":"/map","nearbyKeyword":"세탁소"}}
            """).andExpect(status().isOk());
        record(token, id, """
            {"type":"LINK","data":{"to":"/my/budget/expense","label":"가계부"}}
            """).andExpect(status().isOk());
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(jsonPath("$.messages[3].card.data.to").value("/ai"))
            .andExpect(jsonPath("$.messages[3].card.data.topicId").value("clean"))
            .andExpect(jsonPath("$.messages[3].card.data.keyword").value("곰팡이"))
            .andExpect(jsonPath("$.messages[5].card.data.to").value("/map"))
            .andExpect(jsonPath("$.messages[5].card.data.nearbyKeyword").value("세탁소"))
            .andExpect(jsonPath("$.messages[7].card.data.to").value("/my/budget/expense"))
            .andExpect(jsonPath("$.messages[7].card.data.label").value("가계부"))
            .andExpect(jsonPath("$.messages[7].card.data.bill").doesNotHaveJsonPath());
    }

    @Test void invalidCardsWriteNeitherMessageNorConversationTitle() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "HOME_MODAL", null);
        for (String card : List.of(
            "{\"type\":\"OTHER\",\"data\":{}}", "{\"type\":\"LINK\",\"data\":[]}",
            "{\"type\":\"LINK\",\"data\":{\"to\":\"/ai\",\"topicId\":\"clean\"}}",
            "{\"type\":\"LINK\",\"data\":{\"to\":\"/map\",\"nearbyKeyword\":null}}",
            "{\"type\":\"LINK\",\"data\":{\"to\":\"/my/budget/expense\",\"bill\":{\"id\":\"1\"}}}",
            "{\"type\":\"LINK\",\"data\":{\"to\":\"//example.invalid\"}}",
            "{\"type\":\"SPEND_SUMMARY\",\"data\":{\"month\":13,\"total\":0,\"fixed\":0,\"rows\":[],\"top\":null}}",
            "{\"type\":\"SPEND_SUMMARY\",\"data\":{\"month\":1,\"total\":\"0\",\"fixed\":0,\"rows\":[],\"top\":null}}",
            "{\"type\":\"SPEND_SUMMARY\",\"data\":{\"month\":1,\"total\":9007199254740992,\"fixed\":0,\"rows\":[],\"top\":null}}",
            "{\"type\":\"SPEND_SUMMARY\",\"data\":{\"month\":1,\"total\":0,\"fixed\":0,\"rows\":[[0,\"월세\"]],\"top\":null}}",
            "{\"type\":\"SPEND_SUMMARY\",\"data\":{\"month\":1,\"total\":0,\"fixed\":0,\"rows\":[]}}")) {
            record(token, id, card).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("카드 내용을 확인해 주세요."));
        }
        record(token, id, "{\"type\":\"LINK\",\"data\":null}").andExpect(status().isBadRequest());
        record(token, id, "{\"type\":\"LINK\",\"data\":{\"to\":\"/map\",\"nearbyKeyword\":\"" + "x".repeat(4000) + "\"}}")
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("카드 내용이 너무 길어요."));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages", Integer.class));
        assertNull(jdbc.queryForObject("SELECT title FROM ai_conversations WHERE id = ?", String.class, Long.parseLong(id)));
        verifyNoInteractions(gemini);
    }

    @Test void previouslyStoredCardDataIsReadWithoutApplyingNewRequestValidation() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "HOME_MODAL", null);
        jdbc.update("INSERT INTO ai_messages (conversation_id, role, content, card_type, card_data) VALUES (?, 'ASSISTANT', ?, 'SPEND_SUMMARY', ?)",
            Long.parseLong(id), "이전에 저장한 답변", "{\"month\":11,\"total\":120000,\"rows\":[[\"월세\",100000]]}");
        jdbc.update("INSERT INTO ai_messages (conversation_id, role, content, card_type, card_data) VALUES (?, 'ASSISTANT', ?, 'LINK', ?)",
            Long.parseLong(id), "이전에 등록한 고지서", "{\"to\":\"/my/budget/expense\",\"bill\":{\"id\":\"42\"}}");
        jdbc.update("INSERT INTO ai_messages (conversation_id, role, content, card_type, card_data) VALUES (?, 'ASSISTANT', ?, 'LINK', ?)",
            Long.parseLong(id), "이전 링크", "{\"to\":\"/my/calendar\",\"label\":null,\"legacy\":true}");
        jdbc.update("INSERT INTO ai_messages (conversation_id, role, content, card_type, card_data) VALUES (?, 'ASSISTANT', ?, 'OTHER', ?)",
            Long.parseLong(id), "알 수 없는 카드", "[\"원래 값\",null]");
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.messages[0].text").value("이전에 저장한 답변"))
            .andExpect(jsonPath("$.messages[0].card.data.total").value(120000))
            .andExpect(jsonPath("$.messages[0].card.data.fixed").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.messages[0].card.data.top").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.messages[1].card.data.bill.id").value("42"))
            .andExpect(jsonPath("$.messages[1].card.data.bill.month").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.messages[2].card.data.label").hasJsonPath())
            .andExpect(jsonPath("$.messages[2].card.data.legacy").value(true))
            .andExpect(jsonPath("$.messages[3].text").value("알 수 없는 카드"))
            .andExpect(jsonPath("$.messages[3].card.type").value("OTHER"))
            .andExpect(jsonPath("$.messages[3].card.data[0]").value("원래 값"))
            .andExpect(jsonPath("$.messages[3].card.data[1]").hasJsonPath());
    }

    @Test void unreadableStoredCardDoesNotHideTheConversation() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String id = newConversation(token, "HOME_MODAL", null);
        jdbc.update("INSERT INTO ai_messages (conversation_id, role, content, card_type, card_data) VALUES (?, 'ASSISTANT', ?, 'LINK', ?)",
            Long.parseLong(id), "카드 없이 읽을 수 있는 답변", "{invalid");
        record(token, id, "null").andExpect(status().isOk());
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(3))
            .andExpect(jsonPath("$.messages[0].text").value("카드 없이 읽을 수 있는 답변"))
            .andExpect(jsonPath("$.messages[0].card").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.messages[2].text").value("답"));
    }

    @Test void nobodyElseCanSeeUseOrDeleteAConversation() throws Exception {
        seedUser(1, "tester01");
        seedUser(2, "tester02");
        String owner = login("tester01");
        String other = login("tester02");
        when(gemini.enabled()).thenReturn(true);
        String id = newConversation(owner, "HOME_MODAL", null);
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", other)).andExpect(status().isNotFound());
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", other).contentType("application/json").content(ask("안녕"))).andExpect(status().isNotFound());
        record(other, id, "{\"type\":\"LINK\",\"data\":{\"to\":\"/map\"}}").andExpect(status().isNotFound());
        mvc.perform(delete("/api/ai/conversations/" + id).header("Authorization", other)).andExpect(status().isNotFound());
        mvc.perform(get("/api/ai/conversations").header("Authorization", other)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/ai/conversations/" + id + "/messages/page").header("Authorization", owner)).andExpect(status().isOk());
    }

    @Test void requiresLogin() throws Exception {
        mvc.perform(get("/api/ai/conversations")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/ai/conversations/1/messages").contentType("application/json").content(ask("안녕"))).andExpect(status().isUnauthorized());
    }

    @Test void answers503WhenNoKeyIsConfigured() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        when(gemini.enabled()).thenReturn(false);
        String id = newConversation(token, "HOME_MODAL", null);
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("안녕")))
            .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("AI_DISABLED"));
    }

    @Test void stopsAtTheDailyLimit() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any())).thenReturn("답변");
        String id = newConversation(token, "HOME_MODAL", null);
        for (int i = 0; i < 2; i++) {
            mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("질문" + i))).andExpect(status().isOk());
        }
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("또 질문")))
            .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("AI_LIMIT"));
        assertEquals(4, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages", Integer.class));
    }

    @Test void aFailedCallSavesNothingAndKeepsTheQuestion() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.chat(anyString(), any())).thenThrow(new IllegalStateException("boom"));
        String id = newConversation(token, "HOME_MODAL", null);
        mvc.perform(post("/api/ai/conversations/" + id + "/messages").header("Authorization", token).contentType("application/json").content(ask("안녕")))
            .andExpect(status().isBadGateway()).andExpect(jsonPath("$.code").value("AI_FAILED"));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id = 1", Integer.class));
    }

    @Test void deletingConversationsRemovesTheirMessagesAndWithdrawalRemovesEverything() throws Exception {
        seedUser(1, "tester01");
        String token = login("tester01");
        String first = newConversation(token, "HOME_MODAL", null);
        newConversation(token, "AI_PAGE", null);
        mvc.perform(post("/api/ai/conversations/" + first + "/exchanges").header("Authorization", token).contentType("application/json")
            .content("{\"text\":\"질문\",\"reply\":\"답\"}")).andExpect(status().isOk());
        mvc.perform(delete("/api/ai/conversations/" + first).header("Authorization", token)).andExpect(status().isNoContent());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM ai_conversations", Integer.class));
        mvc.perform(delete("/api/ai/conversations").header("Authorization", token)).andExpect(status().isNoContent());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM ai_conversations", Integer.class));
    }
}
