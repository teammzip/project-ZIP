package com.zip.backend;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.zip.backend.auth.AuthService;
import com.zip.backend.auth.TokenService;
import com.zip.backend.auth.UserResponse;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class AuthIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired AuthService auth;
    @Autowired TokenService tokens;
    @Autowired JwtDecoder decoder;
    @Autowired JsonMapper json;

    @BeforeEach
    void seedAccount() {
        jdbc.update("INSERT INTO users (id, login_id, password_hash, email, nickname, address) VALUES (1, ?, ?, ?, ?, ?)",
            "tester01", passwords.encode("abcd123!"), "t@zip.com", "테스터", "서울 마포구");
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) SELECT 1, id, CURRENT_TIMESTAMP FROM terms_documents WHERE version = '2026-10-18'");
    }

    private org.springframework.mock.web.MockHttpServletResponse loginResponse(boolean remember) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"abcd123!\",\"remember\":" + remember + "}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value("1"))
            .andReturn().getResponse();
    }

    private String accessToken(org.springframework.mock.web.MockHttpServletResponse response) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(response.getContentAsString(), "$.accessToken");
    }

    private String login() throws Exception {
        return accessToken(loginResponse(true));
    }

    @Test void refreshRotatesTheCookieWithoutExtendingTheSessionAndLogoutRevokesBothTokens() throws Exception {
        var login = loginResponse(true);
        var cookie = login.getCookie("zip_refresh");
        assertNotNull(cookie);
        assertTrue(cookie.isHttpOnly());
        assertEquals("/api/auth", cookie.getPath());
        assertTrue(cookie.getMaxAge() > 6 * 86400);
        assertTrue(login.getHeader("Set-Cookie").contains("SameSite=Lax"));
        assertEquals("no-store", login.getHeader("Cache-Control"));
        assertFalse(login.getContentAsString().contains(cookie.getValue()));

        var jwt = decoder.decode(accessToken(login));
        assertEquals(900, java.time.Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt()).getSeconds());
        var sid = jwt.getClaimAsString("sid");
        var expiry = jdbc.queryForObject("SELECT expires_at FROM auth_sessions WHERE id = ?", java.sql.Timestamp.class, sid);
        var hash = jdbc.queryForObject("SELECT refresh_token_hash FROM auth_sessions WHERE id = ?", String.class, sid);
        String raw = cookie.getValue().split("\\.")[1];
        byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
            .digest(raw.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        assertEquals(java.util.HexFormat.of().formatHex(digest), hash);

        mvc.perform(post("/api/auth/refresh").cookie(cookie)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", "1234").cookie(cookie))
            .andExpect(status().isUnauthorized());
        var renewed = mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sid).cookie(cookie).secure(true))
            .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
            .andReturn().getResponse();
        var next = renewed.getCookie("zip_refresh");
        assertTrue(next.getSecure());
        assertNotEquals(cookie.getValue(), next.getValue());
        assertEquals(expiry, jdbc.queryForObject("SELECT expires_at FROM auth_sessions WHERE id = ?", java.sql.Timestamp.class, sid));
        assertNotEquals(hash, jdbc.queryForObject("SELECT refresh_token_hash FROM auth_sessions WHERE id = ?", String.class, sid));
        assertEquals(sid, decoder.decode(accessToken(renewed)).getClaimAsString("sid"));
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sid).cookie(cookie))
            .andExpect(status().isUnauthorized()).andExpect(header().doesNotExist("Set-Cookie"));

        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + accessToken(renewed)).cookie(next))
            .andExpect(status().isNoContent()).andExpect(cookie().maxAge("zip_refresh", 0));
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sid).cookie(next))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + accessToken(renewed)))
            .andExpect(status().isUnauthorized());
    }

    @Test void temporaryCookieRefreshesUntilTheSessionExpires() throws Exception {
        var login = loginResponse(false);
        Cookie temporary = login.getCookie("zip_refresh");
        assertEquals(-1, temporary.getMaxAge());
        var sid = decoder.decode(accessToken(login)).getClaimAsString("sid");
        var renewed = mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sid).cookie(temporary))
            .andExpect(status().isOk()).andExpect(cookie().maxAge("zip_refresh", -1)).andReturn();
        jdbc.update("UPDATE auth_sessions SET expires_at = ? WHERE id = ?", java.sql.Timestamp.from(Instant.now().minusSeconds(2)), sid);
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sid)
            .cookie(renewed.getResponse().getCookie("zip_refresh"))).andExpect(status().isUnauthorized());
    }

    @Test void loginMeLogoutInvalidatesToken() throws Exception {
        String token = login();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.username").value("tester01"))
            .andExpect(jsonPath("$.agreedAt").isString());
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
    }

    @Test void loginAndMeReturnTheSameMemberFields() throws Exception {
        var login = loginResponse(false);
        var body = json.readTree(login.getContentAsString());
        assertEquals(Set.of("accessToken", "user"), Set.copyOf(body.propertyNames()));
        var user = body.path("user");
        assertEquals(Set.of("id", "username", "email", "nickname", "address", "provider", "role", "status",
            "firstLogin", "agreedAt", "region", "warnCount", "banCount", "unseenWarnings", "suspension",
            "regionVerifiedAt", "bio", "avatarFileId", "avatarUrl", "avatarEmoji", "avatarColor"),
            Set.copyOf(user.propertyNames()));
        for (String field : Set.of("region", "suspension", "regionVerifiedAt", "avatarFileId", "avatarUrl", "avatarEmoji", "avatarColor")) {
            assertTrue(user.path(field).isNull(), field);
        }
        assertEquals(json.readTree("[]"), user.path("unseenWarnings"));
        var me = mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + accessToken(login)))
            .andExpect(status().isOk()).andReturn().getResponse();
        assertEquals(user, json.readTree(me.getContentAsString()));
    }

    /** 다른 기기에서 인증한 회원의 날씨 · 지도가 같은 이름의 다른 구와 헷갈리지 않게 시 · 도를 붙인 동네 이름도 준다 */
    @Test void memberRegionIncludesTheProvinceName() throws Exception {
        jdbc.update("UPDATE users SET region_id = 2 WHERE id = 1");
        String token = login();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.region.id").value("2"))
            .andExpect(jsonPath("$.region.name").value("마포구"))
            .andExpect(jsonPath("$.region.fullName").value("서울특별시 마포구"));
        // 시 · 도 자체가 회원 동네면 그 이름만
        jdbc.update("UPDATE users SET region_id = 1 WHERE id = 1");
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.region.fullName").value("서울특별시"));
    }

    @Test void birthDistinguishesMissingPersonalInfoFromAnEmptyDate() throws Exception {
        var me = get("/api/auth/me").header("Authorization", "Bearer " + login());
        mvc.perform(me).andExpect(status().isOk()).andExpect(jsonPath("$.birth").doesNotHaveJsonPath());

        jdbc.update("INSERT INTO user_personal_info(user_id,birth_date) VALUES (1,NULL)");
        mvc.perform(me).andExpect(jsonPath("$.birth").value(org.hamcrest.Matchers.nullValue()));

        jdbc.update("UPDATE user_personal_info SET birth_date=? WHERE user_id=1", java.sql.Date.valueOf("2000-02-29"));
        mvc.perform(me).andExpect(jsonPath("$.birth").value("2000-02-29"));
    }

    @Test void memberResponseUsesTwoSelectsForMultipleWarningsAndAgreementRows() {
        var started = java.sql.Timestamp.from(Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS).minusSeconds(60));
        var earlier = java.sql.Timestamp.from(started.toInstant().minusSeconds(60));
        jdbc.update("UPDATE users SET region_id = 2, region_verified_at = ? WHERE id = 1", started);
        jdbc.update("INSERT INTO user_personal_info (user_id, birth_date) VALUES (1, '2000-02-29')");
        jdbc.update("INSERT INTO user_profiles (user_id, bio, avatar_emoji) VALUES (1, '소개', '🐱')");
        jdbc.update("INSERT INTO users (id, nickname) VALUES (2, '다른회원')");
        jdbc.update("UPDATE user_term_agreements SET agreed_at = ? WHERE user_id = 1", earlier);
        jdbc.update("""
            INSERT INTO user_term_agreements (user_id, terms_id, agreed_at)
            SELECT 1, id, ? FROM terms_documents WHERE version = '2099-01-01' AND doc_type = 'SERVICE'
            """, started);
        jdbc.update("""
            INSERT INTO user_sanctions (id, user_id, sanction_type, reason, starts_at, ends_at, revoked_at, seen_at)
            VALUES (11, 1, 'WARNING', '두 번째', ?, NULL, NULL, NULL),
                   (12, 1, 'WARNING', '세 번째', ?, NULL, NULL, NULL),
                   (13, 1, 'WARNING', NULL, ?, NULL, NULL, NULL),
                   (14, 1, 'WARNING', '읽은 경고', ?, NULL, NULL, ?),
                   (15, 1, 'WARNING', '해제한 경고', ?, NULL, ?, NULL),
                   (16, 1, 'SUSPEND', '만료한 정지', ?, ?, NULL, NULL),
                   (17, 1, 'BAN', '해제한 정지', ?, NULL, ?, NULL),
                   (18, 2, 'WARNING', '다른 회원 경고', ?, NULL, NULL, NULL)
            """, started, started, earlier, started, started, started, started, earlier, started, earlier, started, started);

        Logger logger = (Logger) LoggerFactory.getLogger(JdbcTemplate.class);
        var originalLevel = logger.getLevel();
        var statements = new ListAppender<ILoggingEvent>();
        statements.start();
        logger.addAppender(statements);
        logger.setLevel(Level.DEBUG);
        UserResponse member;
        try {
            member = auth.me(1);
        } finally {
            logger.setLevel(originalLevel);
            logger.detachAppender(statements);
            statements.stop();
        }
        var sql = statements.list.stream()
            .map(ILoggingEvent::getFormattedMessage)
            .filter(message -> message.startsWith("Executing prepared SQL statement"))
            .toList();
        assertEquals(2, sql.size(), sql.toString());

        assertEquals(5, member.warnCount());
        assertEquals(2, member.banCount());
        assertEquals(java.util.List.of("13", "11", "12"), member.unseenWarnings().stream().map(UserResponse.Warning::id).toList());
        assertEquals("", member.unseenWarnings().get(0).reason());
        assertEquals(started.toInstant().toString(), member.agreedAt());
        assertEquals(started.toInstant().toString(), member.regionVerifiedAt());
        assertEquals("서울특별시 마포구", member.region().fullName());
        assertEquals("2000-02-29", member.birth().asString());
        assertEquals("소개", member.bio());
        assertEquals("🐱", member.avatarEmoji());
    }

    @Test void successfulLoginReturnsActiveAfterExpiredSuspensionIsCleared() throws Exception {
        var expired = java.sql.Timestamp.from(Instant.now().minusSeconds(60));
        jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE id = 1");
        jdbc.update("""
            INSERT INTO user_sanctions (user_id, sanction_type, starts_at, ends_at)
            VALUES (1, 'SUSPEND', ?, ?)
            """, java.sql.Timestamp.from(expired.toInstant().minusSeconds(60)), expired);

        var login = loginResponse(false);
        var user = json.readTree(login.getContentAsString()).path("user");
        assertEquals("ACTIVE", user.path("status").asString());
        assertEquals(1, user.path("banCount").asInt());
        var me = mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + accessToken(login)))
            .andExpect(status().isOk()).andReturn().getResponse();
        assertEquals(user, json.readTree(me.getContentAsString()));
    }

    @Test void firstLoginAndEmailLogin() throws Exception {
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"T@ZIP.COM\",\"password\":\"abcd123!\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.firstLogin").value(true));
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"abcd123!\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.firstLogin").value(true));
        mvc.perform(put("/api/me/housing-onboarding").header("Authorization", "Bearer " + login())
            .contentType("application/json").content("{\"action\":\"skip\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"abcd123!\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.firstLogin").value(false));
    }

    @Test void wrongPasswordDoesNotCreateSession() throws Exception {
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"wrong\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM auth_sessions", Integer.class));
    }

    @Test void passwordFailuresLockBothLoginIdentifiersAndExpireWithoutExtension() throws Exception {
        for (int attempt = 0; attempt < 5; attempt++) {
            String identifier = attempt % 2 == 0 ? "tester01" : "t@zip.com";
            mvc.perform(post("/api/auth/login").contentType("application/json")
                .content("{\"loginId\":\"" + identifier + "\",\"password\":\"wrong\"}"))
                .andExpect(status().is(attempt == 4 ? 423 : 400))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("누적 실패 " + (attempt + 1) + "/5회")));
        }
        assertEquals(5, jdbc.queryForObject("SELECT login_failures FROM users WHERE id=1", Integer.class));
        var since = jdbc.queryForObject("SELECT login_failure_since FROM users WHERE id=1", java.sql.Timestamp.class);
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"t@zip.com\",\"password\":\"abcd123!\"}"))
            .andExpect(status().is(423)).andExpect(jsonPath("$.code").value("LOGIN_LOCKED"));
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"wrong\"}"))
            .andExpect(status().is(423)).andExpect(jsonPath("$.code").value("LOGIN_LOCKED"));
        assertEquals(since, jdbc.queryForObject("SELECT login_failure_since FROM users WHERE id=1", java.sql.Timestamp.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM auth_sessions", Integer.class));
        jdbc.update("UPDATE users SET login_failure_since=? WHERE id=1", java.sql.Timestamp.from(Instant.now().minusSeconds(901)));
        login();
        assertEquals(0, jdbc.queryForObject("SELECT login_failures FROM users WHERE id=1", Integer.class));
    }

    @Test void passwordChangeRevokesAllSessions() throws Exception {
        String first = login();
        var second = loginResponse(true);
        String access = accessToken(second);
        mvc.perform(patch("/api/auth/me/password").header("Authorization", "Bearer " + first)
            .contentType("application/json").content("{\"currentPassword\":\"abcd123!\",\"newPassword\":\"newpass1!\"}"))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", decoder.decode(access).getClaimAsString("sid"))
            .cookie(second.getCookie("zip_refresh"))).andExpect(status().isUnauthorized());
        assertTrue(passwords.matches("newpass1!", jdbc.queryForObject("SELECT password_hash FROM users WHERE id = 1", String.class)));
    }

    @Test void invalidPasswordChangeKeepsSessionAndHash() throws Exception {
        String token = login();
        mvc.perform(patch("/api/auth/me/password").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"currentPassword\":\"wrong\",\"newPassword\":\"newpass1!\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/auth/me/password").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"currentPassword\":\"abcd123!\",\"newPassword\":\"short\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        assertTrue(passwords.matches("abcd123!", jdbc.queryForObject("SELECT password_hash FROM users WHERE id = 1", String.class)));
    }

    @Test void suspensionBlocksExistingTokenAndLogin() throws Exception {
        var login = loginResponse(true);
        String token = accessToken(login);
        jdbc.update("INSERT INTO user_sanctions (user_id, sanction_type, starts_at) VALUES (1, 'BAN', ?)", java.sql.Timestamp.from(Instant.now().minusSeconds(60)));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("SUSPENDED"));
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", decoder.decode(token).getClaimAsString("sid"))
            .cookie(login.getCookie("zip_refresh"))).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("SUSPENDED"));
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"tester01\",\"password\":\"abcd123!\"}"))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("SUSPENDED"));
    }

    @Test void expiredTamperedAndWrongSessionTokensAreRejected() throws Exception {
        String valid = login();
        var jwt = decoder.decode(valid);
        var now = Instant.now();
        String expired = tokens.issue(1, Long.parseLong(jwt.getClaimAsString("sid")), now.minusSeconds(100), now.minusSeconds(10));
        String wrongUser = tokens.issue(2, Long.parseLong(jwt.getClaimAsString("sid")), now, now.plusSeconds(60));
        String tampered = valid.substring(0, valid.lastIndexOf('.') + 1) + "bad-signature";
        for (String token : java.util.List.of(expired, wrongUser, tampered)) {
            mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
        }
        jdbc.update("UPDATE auth_sessions SET expires_at = ?", java.sql.Timestamp.from(now.minusSeconds(1)));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + valid)).andExpect(status().isUnauthorized());
    }

    @Test void unauthenticatedAndAdminRequestsAreDenied() throws Exception {
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").isString());
        mvc.perform(get("/api/admin/stats").header("Authorization", "Bearer " + login())).andExpect(status().isForbidden());
    }

    @Test void nicknameChangeIsTrimmedPersistedAndLimitedToCurrentUser() throws Exception {
        jdbc.update("INSERT INTO users (id, login_id, nickname) VALUES (2, 'other01', '다른회원')");
        String token = login();
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"nickname\":\"  새닉네임  \"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value("1"))
            .andExpect(jsonPath("$.nickname").value("새닉네임"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("새닉네임"));
        assertEquals("새닉네임", jdbc.queryForObject("SELECT nickname FROM users WHERE id = 1", String.class));
        assertEquals("다른회원", jdbc.queryForObject("SELECT nickname FROM users WHERE id = 2", String.class));
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        String newToken = login();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + newToken))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("새닉네임"));
    }

    @Test void invalidNicknameDoesNotChangeDatabase() throws Exception {
        String token = login();
        for (String body : java.util.List.of("{}", "{\"nickname\":null}", "{\"nickname\":\"   \"}",
            "{\"nickname\":\"가\"}", "{\"nickname\":\"abcdefghijklmn\"}")) {
            mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
                .contentType("application/json").content(body)).andExpect(status().isBadRequest());
        }
        assertEquals("테스터", jdbc.queryForObject("SELECT nickname FROM users WHERE id = 1", String.class));
        mvc.perform(patch("/api/auth/me").contentType("application/json").content("{\"nickname\":\"새닉네임\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"nickname\":\"새닉네임\"}"))
            .andExpect(status().isUnauthorized());
    }

    @Test void termsArePublicAndExcludeFutureVersions() throws Exception {
        mvc.perform(get("/api/terms")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
            .andExpect(jsonPath("$[0].version").value("2026-10-18"))
            .andExpect(jsonPath("$[1].consentKind").value("CONFIRM"));
        jdbc.update("INSERT INTO terms_documents (doc_type, version, title, content, consent_kind, is_required, effective_at) VALUES ('SERVICE', 'new', '새 약관', '본문', 'AGREE', TRUE, ?)", java.sql.Timestamp.from(Instant.now().minusSeconds(60)));
        mvc.perform(get("/api/terms")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
            .andExpect(jsonPath("$[0].version").value("new"));
    }

    @Test void profileFieldsPersistAndExplicitNullClearsOptionalFields() throws Exception {
        String token = login();
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"bio\":\"  요리 연습 중  \",\"avatarEmoji\":\"🐻\",\"avatarColor\":\"#ffd6a5\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("테스터"))
            .andExpect(jsonPath("$.bio").value("요리 연습 중")).andExpect(jsonPath("$.avatarEmoji").value("🐻"));
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"nickname\":\"새닉네임\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.bio").value("요리 연습 중"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.avatarColor").value("#ffd6a5"));
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"bio\":null,\"avatarEmoji\":null,\"avatarColor\":null,\"avatarFileId\":null}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.bio").value(""))
            .andExpect(jsonPath("$.avatarEmoji").isEmpty()).andExpect(jsonPath("$.avatarUrl").isEmpty());
    }

    @Test void invalidProfileOrForeignFileLeavesWholeUpdateUnchanged() throws Exception {
        String token = login();
        jdbc.update("INSERT INTO users (id, login_id, nickname) VALUES (2, 'other01', '다른회원')");
        jdbc.update("INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes) VALUES (50, 2, 'other.png', '/other', 'image/png', 10)");
        jdbc.update("INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes, deleted_at) VALUES (51, 1, 'deleted.png', '/deleted', 'image/png', 10, CURRENT_TIMESTAMP)");
        jdbc.update("INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes) VALUES (52, 1, 'document.pdf', '/document', 'application/pdf', 10)");
        for (String id : java.util.List.of("50", "51", "52", "999")) {
            mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
                .contentType("application/json").content("{\"nickname\":\"변경금지\",\"avatarFileId\":\"" + id + "\"}"))
                .andExpect(status().isNotFound());
        }
        for (String body : java.util.List.of("{\"bio\":\"" + "가".repeat(31) + "\"}",
            "{\"avatarColor\":\"url(bad)\"}", "{\"avatarEmoji\":\"" + "a".repeat(21) + "\"}",
            "{\"bio\":123}", "{\"avatarFileId\":123}", "{\"role\":\"ADMIN\"}", "{\"avatarFileId\":\"-1\"}")) {
            mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
                .contentType("application/json").content(body)).andExpect(status().isBadRequest());
        }
        assertEquals("테스터", jdbc.queryForObject("SELECT nickname FROM users WHERE id = 1", String.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_profiles", Integer.class));
    }

    private byte[] png() throws Exception {
        var image = new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB);
        var output = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(image, "png", output);
        return output.toByteArray();
    }

    @Test void uploadAttachReadAndRemoveProfilePhoto() throws Exception {
        String token = login();
        var file = new org.springframework.mock.web.MockMultipartFile("file", "profile.png", "image/png", png());
        String body = mvc.perform(multipart("/api/files").file(file).header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.type").value("image/png"))
            .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(body, "$.id");
        String url = com.jayway.jsonpath.JsonPath.read(body, "$.url");
        // Unlinked files are not publicly readable.
        mvc.perform(get(url)).andExpect(status().isNotFound());
        mvc.perform(get(url).header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"avatarFileId\":\"" + id + "\",\"avatarEmoji\":\"🐻\",\"avatarColor\":\"#123456\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.avatarUrl").value(url));
        mvc.perform(get(url)).andExpect(status().isOk()).andExpect(content().contentType("image/png"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.avatarFileId").value(id));
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"bio\":\"소개를 바꿨어요\",\"avatarEmoji\":\"\",\"avatarColor\":\"\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.bio").value("소개를 바꿨어요"))
            .andExpect(jsonPath("$.avatarFileId").value(id)).andExpect(jsonPath("$.avatarUrl").value(url))
            .andExpect(jsonPath("$.avatarEmoji").value(org.hamcrest.Matchers.nullValue()))
            .andExpect(jsonPath("$.avatarColor").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"avatarFileId\":null}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.avatarUrl").isEmpty());
        mvc.perform(get(url)).andExpect(status().isNotFound());
    }

    @Test void uploadRejectsWrongContentOversizeAndMissingAuthentication() throws Exception {
        String token = login();
        var image = new org.springframework.mock.web.MockMultipartFile("file", "p.png", "image/png", png());
        mvc.perform(multipart("/api/files").file(image)).andExpect(status().isUnauthorized());
        var fake = new org.springframework.mock.web.MockMultipartFile("file", "p.png", "image/png", "not an image".getBytes());
        mvc.perform(multipart("/api/files").file(fake).header("Authorization", "Bearer " + token)).andExpect(status().isBadRequest());
        var mismatch = new org.springframework.mock.web.MockMultipartFile("file", "p.jpg", "image/jpeg", png());
        mvc.perform(multipart("/api/files").file(mismatch).header("Authorization", "Bearer " + token)).andExpect(status().isBadRequest());
        var big = new org.springframework.mock.web.MockMultipartFile("file", "p.png", "image/png", new byte[2 * 1024 * 1024 + 1]);
        mvc.perform(multipart("/api/files").file(big).header("Authorization", "Bearer " + token)).andExpect(status().is(413));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM uploaded_files", Integer.class));
    }
}
