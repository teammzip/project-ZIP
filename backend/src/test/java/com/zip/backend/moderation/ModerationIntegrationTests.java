package com.zip.backend.moderation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.stream.IntStream;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 회원 관리 · 경고 · 정지 · 해제 · 통계, 내 경고 확인, 정지 만료 시 자동 복구 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class ModerationIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    String admin;

    @BeforeEach void seed() throws Exception {
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, role) VALUES
            (1, 'member01', ?, '청소고수', 'USER'), (2, 'member02', ?, '요리왕', 'USER'), (9, 'admin01', ?, '운영자', 'ADMIN')
            """, hash, hash, hash);
        admin = login("admin01").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        admin = JsonPath.read(admin, "$.accessToken");
    }

    private ResultActions login(String id) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType("application/json").content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}"));
    }

    private String token(String id) throws Exception {
        return JsonPath.read(login(id).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    @Test void onlyAdmins() throws Exception {
        String member = token("member01");
        call(member, get("/api/admin/stats"), null).andExpect(status().isForbidden());
        call(member, get("/api/admin/members"), null).andExpect(status().isForbidden());
        call(member, post("/api/admin/members/lookup"), "{\"nicknames\":[\"요리왕\"]}").andExpect(status().isForbidden());
        call(member, get("/api/admin/members/1/sanctions"), null).andExpect(status().isForbidden());
        call(member, post("/api/admin/members/2/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"x\"}").andExpect(status().isForbidden());
    }

    @Test void memberPageIncludesNullsAndStringIds() throws Exception {
        jdbc.update("INSERT INTO users (id, nickname, signup_provider, created_at) VALUES (3, '소셜회원', 'KAKAO', NULL)");

        call(admin, get("/api/admin/members").param("q", "소셜회원").param("sort", "joined"), null)
            .andExpect(status().isOk())
            .andExpect(content().json("""
                {"items":[{"id":"3","nickname":"소셜회원","username":null,"provider":"KAKAO","joinedAt":null,
                  "posts":0,"comments":0,"warns":0,"bans":0,"status":"ACTIVE","until":null,"permanent":false}],"hasNext":false}
                """, JsonCompareMode.STRICT));
        call(admin, get("/api/admin/members").param("q", "소셜회원").param("page", "1"), null)
            .andExpect(status().isOk()).andExpect(content().json("{\"items\":[],\"hasNext\":false}", JsonCompareMode.STRICT));
    }

    @Test void memberPagesAndSearchCanReachBeyondTheFirstThousand() throws Exception {
        jdbc.batchUpdate("INSERT INTO users (id, login_id, nickname, created_at) VALUES (?, ?, ?, ?)",
            IntStream.rangeClosed(100, 1100).mapToObj(id -> new Object[] {
                id, "paging" + id, "회원" + id, Timestamp.from(Instant.parse("2026-01-01T00:00:00Z"))
            }).toList());

        call(admin, get("/api/admin/members").param("q", "paging").param("sort", "joined"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(50))
            .andExpect(jsonPath("$.items[0].id").value("1100"))
            .andExpect(jsonPath("$.items[49].id").value("1051"))
            .andExpect(jsonPath("$.hasNext").value(true));
        call(admin, get("/api/admin/members").param("q", "paging").param("sort", "joined").param("page", "20"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].id").value("100"))
            .andExpect(jsonPath("$.hasNext").value(false));
        call(admin, get("/api/admin/members").param("q", "회원100").param("sort", "activity"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].id").value("100"));
    }

    @Test void suspensionFiltersKeepTemporaryAndPermanentMembersSeparate() throws Exception {
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"SUSPEND\",\"days\":3,\"reason\":\"도배\"}").andExpect(status().isOk());
        call(admin, post("/api/admin/members/2/sanctions"), "{\"type\":\"SUSPEND\",\"days\":1,\"reason\":\"도배\"}").andExpect(status().isOk());
        call(admin, post("/api/admin/members/2/sanctions"), "{\"type\":\"BAN\",\"reason\":\"광고\"}").andExpect(status().isOk());
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"욕설\"}").andExpect(status().isOk());

        call(admin, get("/api/admin/members").param("status", "TEMPORARY").param("minBans", "1").param("minWarns", "1"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].id").value("1"));
        call(admin, get("/api/admin/members").param("status", "PERMANENT"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].id").value("2"));
        call(admin, get("/api/admin/members").param("status", "SUSPENDED").param("sort", "bans"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", Matchers.contains("2", "1")));
        call(admin, post("/api/admin/members/lookup"), "{\"nicknames\":[\"요리왕\",\"요리\",\"운영자\"]}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value("2")).andExpect(jsonPath("$[0].permanent").value(true));
        call(admin, delete("/api/admin/members/1/sanctions/active"), null).andExpect(status().isOk());
        call(admin, get("/api/admin/members").param("status", "TEMPORARY"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test void administratorAndPersonalSanctionHistoryHaveTheirOwnFields() throws Exception {
        var start = Instant.parse("2026-10-01T00:00:00Z");
        var end = Instant.parse("2026-10-04T00:00:00Z");
        var revoked = Instant.parse("2026-10-02T00:00:00Z");
        jdbc.update("""
            INSERT INTO user_sanctions (id, user_id, sanction_type, reason, starts_at, ends_at, revoked_at, revoke_reason, created_by)
            VALUES (21, 1, 'SUSPEND', '도배', ?, ?, ?, '오해였어요', 9),
                   (20, 1, 'WARNING', NULL, ?, NULL, NULL, NULL, NULL)
            """, Timestamp.from(start), Timestamp.from(end), Timestamp.from(revoked), Timestamp.from(start.minusSeconds(60)));

        call(admin, get("/api/admin/members/1/sanctions"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                [{"id":"21","type":"SUSPEND","days":3,"reason":"도배","startsAt":"2026-10-01T00:00:00Z",
                  "endsAt":"2026-10-04T00:00:00Z","revokedAt":"2026-10-02T00:00:00Z","revokeReason":"오해였어요","by":"운영자"},
                 {"id":"20","type":"WARNING","days":null,"reason":"","startsAt":"2026-09-30T23:59:00Z",
                  "endsAt":null,"revokedAt":null,"revokeReason":null,"by":null}]
                """, JsonCompareMode.STRICT));
        call(token("member01"), get("/api/me/sanctions"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                [{"id":"21","type":"SUSPEND","days":3,"reason":"도배","at":"2026-10-01T00:00:00Z","revoked":true},
                 {"id":"20","type":"WARNING","days":null,"reason":"","at":"2026-09-30T23:59:00Z","revoked":false}]
                """, JsonCompareMode.STRICT));
        call(token("member02"), get("/api/me/sanctions"), null).andExpect(status().isOk())
            .andExpect(content().json("[]", JsonCompareMode.STRICT));
    }

    @Test void statsReturnsSixCountsWithExistingAggregationRules() throws Exception {
        call(admin, get("/api/admin/stats"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                {"members":2,"suspended":0,"totalBans":0,"totalWarns":0,"posts":0,"comments":0}
                """, JsonCompareMode.STRICT));

        Instant now = Instant.now();
        Timestamp past = Timestamp.from(now.minusSeconds(7200));
        Timestamp ended = Timestamp.from(now.minusSeconds(3600));
        Timestamp future = Timestamp.from(now.plusSeconds(7200));
        Timestamp later = Timestamp.from(now.plusSeconds(14400));
        jdbc.update("""
            INSERT INTO user_sanctions (user_id, sanction_type, starts_at, ends_at, revoked_at) VALUES
                (1, 'SUSPEND', ?, ?, NULL), (1, 'BAN', ?, NULL, NULL),
                (2, 'SUSPEND', ?, ?, NULL), (2, 'BAN', ?, NULL, ?), (2, 'SUSPEND', ?, ?, NULL),
                (1, 'WARNING', ?, NULL, NULL), (2, 'WARNING', ?, NULL, NULL), (2, 'WARNING', ?, NULL, NULL)
            """, past, future, past, past, ended, past, ended, future, later, past, past, past);
        jdbc.update("""
            INSERT INTO posts (id, user_id, region_id, category, title, body, status) VALUES
                (101, 1, 1, 'TALK', '글 1', '내용', 'VISIBLE'), (102, 2, 1, 'TALK', '글 2', '내용', 'VISIBLE'),
                (103, 9, 1, 'TALK', '글 3', '내용', 'VISIBLE'), (104, 2, 1, 'TALK', '글 4', '내용', 'VISIBLE'),
                (105, 1, 1, 'TALK', '글 5', '내용', 'HIDDEN'), (106, 2, 1, 'TALK', '글 6', '내용', 'DELETED')
            """);
        jdbc.update("""
            INSERT INTO comments (post_id, user_id, body, status) VALUES
                (101, 1, '댓글 1', 'VISIBLE'), (101, 2, '댓글 2', 'VISIBLE'), (102, 2, '댓글 3', 'VISIBLE'),
                (102, 9, '댓글 4', 'VISIBLE'), (103, 1, '댓글 5', 'VISIBLE'), (104, 1, '댓글 6', 'VISIBLE'),
                (101, 2, '댓글 7', 'HIDDEN'), (101, 1, '댓글 8', 'DELETED')
            """);
        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (2, 'POST', 101, 'SPAM')");

        call(admin, get("/api/admin/stats"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                {"members":2,"suspended":1,"totalBans":5,"totalWarns":3,"posts":4,"comments":6}
                """, JsonCompareMode.STRICT));
    }

    @Test void warningIsShownOnceThenMarkedSeen() throws Exception {
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"욕설\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.warns").value(1)).andExpect(jsonPath("$.status").value("ACTIVE"));
        String member = token("member01");
        String me = call(member, get("/api/auth/me"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.warnCount").value(1)).andExpect(jsonPath("$.banCount").value(0))
            .andExpect(jsonPath("$.unseenWarnings[0].reason").value("욕설")).andExpect(jsonPath("$.suspension").isEmpty())
            .andReturn().getResponse().getContentAsString();
        String warningId = JsonPath.read(me, "$.unseenWarnings[0].id");
        call(member, post("/api/me/warnings/seen"), "{\"ids\":[\"" + warningId + "\"]}").andExpect(status().isNoContent());
        call(member, get("/api/auth/me"), null).andExpect(jsonPath("$.unseenWarnings.length()").value(0)).andExpect(jsonPath("$.warnCount").value(1));
        call(member, get("/api/me/sanctions"), null).andExpect(jsonPath("$[0].type").value("WARNING"))
            .andExpect(jsonPath("$[0].reason").value("욕설")).andExpect(jsonPath("$[0].by").doesNotExist());
    }

    @Test void suspendBlocksImmediatelyAndUnbanKeepsHistory() throws Exception {
        String member = token("member01");
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"SUSPEND\",\"days\":3,\"reason\":\"도배\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("SUSPENDED")).andExpect(jsonPath("$.until").isString()).andExpect(jsonPath("$.permanent").value(false));
        // 이미 로그인한 토큰도 바로 막힘, 다시 로그인하면 언제 풀리는지 · 사유
        call(member, get("/api/auth/me"), null).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("SUSPENDED"));
        login("member01").andExpect(status().isForbidden())
            .andExpect(jsonPath("$.message").value(Matchers.allOf(Matchers.containsString("해제)"), Matchers.containsString("사유: 도배"))));
        call(admin, get("/api/admin/members").param("status", "SUSPENDED"), null).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].nickname").value("청소고수"));

        call(admin, delete("/api/admin/members/1/sanctions/active"), "{\"reason\":\"오해였어요\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACTIVE")).andExpect(jsonPath("$.bans").value(1));
        login("member01").andExpect(status().isOk());
        call(admin, get("/api/admin/members/1/sanctions"), null).andExpect(jsonPath("$[0].type").value("SUSPEND"))
            .andExpect(jsonPath("$[0].days").value(3)).andExpect(jsonPath("$[0].revokeReason").value("오해였어요")).andExpect(jsonPath("$[0].by").value("운영자"));
        call(admin, delete("/api/admin/members/1/sanctions/active"), null).andExpect(status().isBadRequest()); // 이미 풀림
    }

    @Test void permanentBan() throws Exception {
        call(admin, post("/api/admin/members/2/sanctions"), "{\"type\":\"BAN\",\"reason\":\"불법 광고\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.permanent").value(true)).andExpect(jsonPath("$.until").isEmpty());
        login("member02").andExpect(status().isForbidden()).andExpect(jsonPath("$.message").value(Matchers.containsString("영구 정지")));
    }

    @Test void invalidSanctionsAreRejected() throws Exception {
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"SUSPEND\",\"days\":2,\"reason\":\"x\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"  \"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/members/1/sanctions"), "{\"type\":\"KICK\",\"reason\":\"x\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/members/9/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"x\"}").andExpect(status().isBadRequest());
        call(admin, post("/api/admin/members/777/sanctions"), "{\"type\":\"WARNING\",\"reason\":\"x\"}").andExpect(status().isNotFound());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_sanctions", Integer.class));
    }

    @Test void expiredSuspensionRestoresButManualSuspensionStays() throws Exception {
        Timestamp past = Timestamp.from(Instant.now().minusSeconds(7200)), ended = Timestamp.from(Instant.now().minusSeconds(60));
        jdbc.update("INSERT INTO user_sanctions (user_id, sanction_type, reason, starts_at, ends_at) VALUES (1, 'SUSPEND', '지난 정지', ?, ?)", past, ended);
        jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE id IN (1, 2)");
        login("member01").andExpect(status().isOk());
        assertEquals("ACTIVE", jdbc.queryForObject("SELECT status FROM users WHERE id = 1", String.class));
        // 조치 기록 없이 직접 SUSPENDED 로 둔 계정은 그대로 막힘
        login("member02").andExpect(status().isForbidden());
    }
}
