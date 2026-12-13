package com.zip.backend.notice;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 공지사항: 관리자만 쓰고 · 고치고 · 지우고, 회원은 목록 · 내용을 보고, 알림 보내기 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/home-info-fixture.sql"})
class NoticeIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    String member, quiet, admin;

    @BeforeEach void seed() throws Exception {
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, role) VALUES
            (1, 'mapo01', ?, '마포주민', 'USER'), (2, 'quiet01', ?, '조용한주민', 'USER'), (9, 'admin01', ?, '운영자', 'ADMIN')
            """, hash, hash, hash);
        jdbc.update("INSERT INTO user_settings (user_id, noti_on) VALUES (2, FALSE)");
        member = login("mapo01");
        quiet = login("quiet01");
        admin = login("admin01");
    }

    private String login(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private String create(String title, boolean pinned, boolean notify) throws Exception {
        var body = "{\"title\":\"" + title + "\",\"body\":\"첫 줄\\n둘째 줄\",\"pinned\":" + pinned + ",\"notify\":" + notify + "}";
        return JsonPath.read(call(admin, post("/api/admin/notices"), body).andExpect(status().isCreated())
            .andExpect(jsonPath("$.body").value("첫 줄\n둘째 줄")).andReturn().getResponse().getContentAsString(), "$.id");
    }

    @Test void adminWritesMembersRead() throws Exception {
        String first = create("점검 안내", false, false);
        String pinned = create("이용 규칙", true, false);
        call(member, get("/api/notices"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].id").value(pinned)) // 고정 먼저
            .andExpect(jsonPath("$[0].pinned").value(true))
            .andExpect(jsonPath("$[1].body").doesNotHaveJsonPath()); // 목록엔 내용 없음
        call(member, get("/api/notices/{id}", first), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.body").value("첫 줄\n둘째 줄"))
            .andExpect(jsonPath("$.author").value("운영자"));

        call(admin, patch("/api/admin/notices/{id}", first), "{\"title\":\"점검 안내 (변경)\",\"body\":\"새 내용\",\"pinned\":true}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("점검 안내 (변경)"))
            .andExpect(jsonPath("$.body").value("새 내용")).andExpect(jsonPath("$.pinned").value(true));
        call(admin, delete("/api/admin/notices/{id}", pinned), null).andExpect(status().isNoContent());
        call(member, get("/api/notices/{id}", pinned), null).andExpect(status().isNotFound());
        call(admin, delete("/api/admin/notices/{id}", pinned), null).andExpect(status().isNotFound());
        call(member, get("/api/notices/abc"), null).andExpect(status().isNotFound());
    }

    @Test void noticeResponsesKeepTheirJsonContract() throws Exception {
        Timestamp createdAt = Timestamp.from(Instant.parse("2026-11-21T02:00:00Z"));
        Timestamp updatedAt = Timestamp.from(Instant.parse("2026-11-21T03:00:00Z"));
        jdbc.update("""
            INSERT INTO notices (id, title, body, is_pinned, is_popup, created_at, updated_at)
            VALUES (42, '점검 안내', '본문', FALSE, TRUE, ?, ?)
            """, createdAt, updatedAt);

        String summary = """
            {"id":"42","title":"점검 안내","pinned":false,"popup":true,"author":"운영자",
             "createdAt":"2026-11-21T02:00:00Z","updatedAt":"2026-11-21T03:00:00Z"}
            """;
        String full = """
            {"id":"42","title":"점검 안내","body":"본문","pinned":false,"popup":true,"author":"운영자",
             "createdAt":"2026-11-21T02:00:00Z","updatedAt":"2026-11-21T03:00:00Z"}
            """;
        call(member, get("/api/notices"), null).andExpect(status().isOk())
            .andExpect(content().json("[" + summary + "]", JsonCompareMode.STRICT))
            .andExpect(jsonPath("$[0].id").isString());
        call(member, get("/api/notices/{id}", 42), null).andExpect(status().isOk())
            .andExpect(content().json(full, JsonCompareMode.STRICT));
        call(member, get("/api/notices/popups"), null).andExpect(status().isOk())
            .andExpect(content().json("[" + full + "]", JsonCompareMode.STRICT));
    }

    @Test void noticeListSelectsOnlySummaryColumns() throws Exception {
        Logger logger = (Logger) LoggerFactory.getLogger(JdbcTemplate.class);
        var originalLevel = logger.getLevel();
        var statements = new ListAppender<ILoggingEvent>();
        statements.start();
        logger.addAppender(statements);
        logger.setLevel(Level.DEBUG);
        try {
            call(member, get("/api/notices"), null).andExpect(status().isOk());
        } finally {
            logger.setLevel(originalLevel);
            logger.detachAppender(statements);
            statements.stop();
        }

        var select = Pattern.compile("(?is)\\bSELECT\\s+(.+?)\\s+FROM\\s+notices\\b");
        var projections = statements.list.stream()
            .map(ILoggingEvent::getFormattedMessage)
            .filter(message -> message.startsWith("Executing prepared SQL statement"))
            .flatMap(message -> select.matcher(message).results())
            .map(match -> match.group(1))
            .toList();
        assertEquals(1, projections.size(), projections.toString());
        String columns = projections.get(0);
        assertFalse(columns.contains("*") || columns.matches("(?is).*\\bbody\\b.*"), columns);
    }

    @Test void popupNoticesComeWithBodyNewestFirst() throws Exception {
        call(admin, post("/api/admin/notices"), "{\"title\":\"팝업 하나\",\"body\":\"첫 팝업\",\"popup\":true}").andExpect(status().isCreated());
        create("일반 공지", false, false);
        String second = JsonPath.read(call(admin, post("/api/admin/notices"), "{\"title\":\"팝업 둘\",\"body\":\"둘째 팝업\",\"popup\":true}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.popup").value(true)).andReturn().getResponse().getContentAsString(), "$.id");
        jdbc.update("UPDATE notices SET created_at = created_at + INTERVAL '1' MINUTE WHERE id = ?", Long.parseLong(second));
        call(member, get("/api/notices/popups"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].title").value("팝업 둘"))
            .andExpect(jsonPath("$[0].body").value("둘째 팝업"));
        // 팝업을 끄면 더는 안 뜸
        call(admin, patch("/api/admin/notices/{id}", second), "{\"title\":\"팝업 둘\",\"body\":\"둘째 팝업\",\"popup\":false}").andExpect(jsonPath("$.popup").value(false));
        call(member, get("/api/notices/popups"), null).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].title").value("팝업 하나"));
    }

    @Test void onlyAdminsCanWrite() throws Exception {
        call(member, post("/api/admin/notices"), "{\"title\":\"x\",\"body\":\"y\"}").andExpect(status().isForbidden());
        String id = create("공지", false, false);
        call(member, patch("/api/admin/notices/{id}", id), "{\"title\":\"x\",\"body\":\"y\"}").andExpect(status().isForbidden());
        call(member, delete("/api/admin/notices/{id}", id), null).andExpect(status().isForbidden());
        mvc.perform(get("/api/notices")).andExpect(status().isUnauthorized());
    }

    @Test void validatesTitleAndBody() throws Exception {
        call(admin, post("/api/admin/notices"), "{\"title\":\"  \",\"body\":\"y\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/notices"), "{\"title\":\"x\",\"body\":\"\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/notices"), "{\"title\":\"" + "가".repeat(101) + "\",\"body\":\"y\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/notices"), "{\"title\":\"x\",\"body\":\"" + "가".repeat(5001) + "\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/notices"), null).andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notices", Integer.class));

        String id = create("기존 공지", true, false);
        call(admin, patch("/api/admin/notices/{id}", id), "{\"title\":\"바꾼 제목\"}")
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("내용을 입력해 주세요."));
        call(admin, patch("/api/admin/notices/{id}", id), null)
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("공지 내용을 보내 주세요."));
        call(member, get("/api/notices/{id}", id), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("기존 공지")).andExpect(jsonPath("$.pinned").value(true));
    }

    @Test void notifyReachesMembersWithNotificationsOn() throws Exception {
        String id = create("새 기능 안내", false, true);
        call(member, get("/api/notifications"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].title").value("새 공지: 새 기능 안내"))
            .andExpect(jsonPath("$.items[0].link").value("notice"))
            .andExpect(jsonPath("$.items[0].refId").value(id));
        // 알림을 끈 회원 · 관리자에게는 없음
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id IN (2, 9)", Integer.class));
        create("조용한 공지", false, false);
        call(admin, patch("/api/admin/notices/{id}", id), """
            {"title":" 바뀐 안내 ","body":" 새 내용 ","pinned":null,"notify":true}
            """).andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("바뀐 안내")).andExpect(jsonPath("$.body").value("새 내용"))
            .andExpect(jsonPath("$.pinned").value(false)).andExpect(jsonPath("$.popup").value(false));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM notifications", Integer.class));
        // 공지 알림만 끈 회원에게도 없음 (V12 종류별)
        jdbc.update("INSERT INTO user_settings (user_id, noti_notice) VALUES (1, FALSE)");
        create("공지 알림 끈 뒤 공지", false, true);
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM notifications", Integer.class));
    }
}
