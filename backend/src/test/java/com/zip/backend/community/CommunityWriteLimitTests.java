package com.zip.backend.community;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.zip.backend.common.ApiException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 커뮤니티 도배 방지(CommunityWriteLimit). 다른 테스트는 제한을 크게 두고(application-test.properties),
 * 여기서는 운영과 같은 숫자로 만든 제한에 시각을 직접 넘겨 확인해요.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/community-fixture.sql"})
class CommunityWriteLimitTests {
    /** 2026-12-11 15:00 한국 시간 */
    static final Instant NOW = Instant.parse("2026-12-11T06:00:00Z");
    /** 2026-12-11 0시 한국 시간 */
    static final Instant TODAY = Instant.parse("2026-12-10T15:00:00Z");

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired CommunityRepository repository;
    @Autowired TransactionTemplate transactions;
    CommunityWriteLimit limit;
    long nextId = 1000;

    @BeforeEach void seed() {
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, region_id, region_verified_at, role, created_at) VALUES
            (1, 'mapo01', ?, '마포주민', 2, CURRENT_TIMESTAMP, 'USER', ?),
            (2, 'newbie1', ?, '새회원', 2, CURRENT_TIMESTAMP, 'USER', ?),
            (9, 'admin01', ?, '운영자', 2, CURRENT_TIMESTAMP, 'ADMIN', ?)
            """, hash, Timestamp.from(NOW.minus(Duration.ofDays(30))), hash, Timestamp.from(NOW.minus(Duration.ofHours(3))),
            hash, Timestamp.from(NOW.minus(Duration.ofDays(30))));
        jdbc.update("INSERT INTO posts (id, user_id, region_id, category, title, body, created_at) VALUES (1, 9, 2, 'FREE', '댓글 달 글', '본문', ?)",
            Timestamp.from(NOW.minus(Duration.ofDays(2))));
        limit = new CommunityWriteLimit(repository, 30, 10, 5, 30, 24, 10, 5, 1, 10, 200);
    }

    private void checkPost(long userId, Instant now) {
        transactions.executeWithoutResult(tx -> limit.checkPost(userId, repository.lockWriter(userId), now));
    }

    private void checkComment(long userId, Instant now) {
        transactions.executeWithoutResult(tx -> limit.checkComment(userId, repository.lockWriter(userId), now));
    }

    private void posts(long user, int count, Instant at, String status) {
        for (int i = 0; i < count; i++) {
            jdbc.update("INSERT INTO posts (id, user_id, region_id, category, title, body, status, created_at) VALUES (?, ?, 2, 'FREE', '글', '본문', ?, ?)",
                nextId++, user, status, Timestamp.from(at));
        }
    }

    private void comments(long user, int count, Instant at) {
        for (int i = 0; i < count; i++) {
            jdbc.update("INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES (?, 1, ?, '댓글', ?)", nextId++, user, Timestamp.from(at));
        }
    }

    private String code(Runnable action) {
        return assertThrows(ApiException.class, action::run).code();
    }

    @Test void postsNeedThirtySecondsBetweenThem() {
        posts(1, 1, NOW.minusSeconds(10), "VISIBLE");
        var error = assertThrows(ApiException.class, () -> checkPost(1, NOW));
        assertEquals(429, error.status());
        assertEquals("POST_TOO_FAST", error.code());
        assertEquals("글은 30초에 한 번 쓸 수 있어요. 20초 뒤에 다시 써 주세요.", error.getMessage());
        assertDoesNotThrow(() -> checkPost(1, NOW.plusSeconds(20)));
    }

    @Test void postsAllowFivePerTenMinutesCountingDeletedAndHiddenOnes() {
        posts(1, 3, NOW.minus(Duration.ofMinutes(9)), "DELETED");
        posts(1, 1, NOW.minus(Duration.ofMinutes(8)), "HIDDEN");
        posts(1, 1, NOW.minus(Duration.ofMinutes(7)), "VISIBLE");
        assertEquals("POST_TOO_FAST", code(() -> checkPost(1, NOW)));
        // 9분 전 글 3개가 창을 벗어나면 다시 쓸 수 있음
        assertDoesNotThrow(() -> checkPost(1, NOW.plus(Duration.ofMinutes(1)).plusSeconds(1)));
    }

    @Test void postsAllowThirtyPerKoreanDay() {
        posts(1, 29, TODAY, "DELETED");
        assertDoesNotThrow(() -> checkPost(1, NOW));
        posts(1, 1, TODAY.plusSeconds(1), "VISIBLE");
        var error = assertThrows(ApiException.class, () -> checkPost(1, NOW));
        assertEquals("POST_DAILY_LIMIT", error.code());
        assertEquals("오늘은 글을 30개 모두 썼어요. 내일 다시 써 주세요.", error.getMessage());
        // 어제(한국 시간) 쓴 글은 세지 않음
        jdbc.update("UPDATE posts SET created_at = ? WHERE user_id = 1", Timestamp.from(TODAY.minusSeconds(1)));
        assertDoesNotThrow(() -> checkPost(1, NOW));
    }

    @Test void newAccountsWriteTenPostsADayForTheFirstDay() {
        posts(2, 10, TODAY.plusSeconds(1), "VISIBLE");
        var error = assertThrows(ApiException.class, () -> checkPost(2, NOW));
        assertEquals("POST_DAILY_LIMIT", error.code());
        assertEquals("가입 후 24시간 동안은 글을 하루 10개까지 쓸 수 있어요. 내일 다시 써 주세요.", error.getMessage());
        // 가입 24시간이 지나면 하루 30개 기준 (다음 날이라 오늘 개수도 0부터)
        assertDoesNotThrow(() -> checkPost(2, NOW.plus(Duration.ofHours(21))));
        // 다른 회원 · 댓글은 영향 없음
        assertDoesNotThrow(() -> checkPost(1, NOW));
        assertDoesNotThrow(() -> checkComment(2, NOW));
    }

    @Test void commentsNeedFiveSecondsAndTenPerMinuteAndTwoHundredADay() {
        comments(1, 1, NOW.minusSeconds(3));
        assertEquals("COMMENT_TOO_FAST", code(() -> checkComment(1, NOW)));
        jdbc.update("DELETE FROM comments");

        comments(1, 10, NOW.minusSeconds(50));
        var error = assertThrows(ApiException.class, () -> checkComment(1, NOW));
        assertEquals("댓글은 1분에 10개까지 쓸 수 있어요. 잠시 뒤에 다시 써 주세요.", error.getMessage());
        jdbc.update("DELETE FROM comments");

        comments(1, 200, TODAY);
        assertEquals("COMMENT_DAILY_LIMIT", code(() -> checkComment(1, NOW)));
        // 글은 따로 셈
        assertDoesNotThrow(() -> checkPost(1, NOW));
    }

    @Test void adminsAreNotLimited() {
        posts(9, 40, NOW.minusSeconds(1), "VISIBLE");
        comments(9, 300, NOW.minusSeconds(1));
        assertDoesNotThrow(() -> checkPost(9, NOW));
        assertDoesNotThrow(() -> checkComment(9, NOW));
    }

    @Test void theApiAnswersTooManyRequestsWithTheDailyCode() throws Exception {
        // 오늘(실제 시계 기준) 이미 1000개 → 테스트 설정의 하루 1000개에 걸림
        var today = java.time.LocalDate.now(com.zip.backend.common.Zones.KOREA).atStartOfDay(com.zip.backend.common.Zones.KOREA).toInstant();
        posts(1, 1000, today, "DELETED");
        String token = JsonPath.read(mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"mapo01\",\"password\":\"abcd123!\"}")).andReturn().getResponse().getContentAsString(), "$.accessToken");
        mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token).contentType("application/json")
                .content("{\"category\":\"FREE\",\"title\":\"제목\",\"body\":\"본문\"}"))
            .andExpect(status().isTooManyRequests())
            .andExpect(jsonPath("$.code").value("POST_DAILY_LIMIT"));
        assertEquals(1000, jdbc.queryForObject("SELECT COUNT(*) FROM posts WHERE user_id = 1", Integer.class));
    }
}
