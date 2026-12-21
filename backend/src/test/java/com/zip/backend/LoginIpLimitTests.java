package com.zip.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zip.backend.auth.LoginIpLimit;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 한 IP 의 로그인 실패 제한. 테스트마다 다른 IP 를 써서 서로 영향을 주지 않게 한다 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
@TestPropertySource(properties = {"zip.auth.login-ip-per-window=3", "zip.auth.login-ip-per-day=10"})
class LoginIpLimitTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;

    @BeforeEach
    void seedAccount() {
        jdbc.update("INSERT INTO users (id, login_id, password_hash, email, nickname, address) VALUES (1, ?, ?, ?, ?, ?)",
            "tester01", passwords.encode("abcd123!"), "t@zip.com", "테스터", "서울 마포구");
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) SELECT 1, id, CURRENT_TIMESTAMP FROM terms_documents WHERE version = '2026-10-18'");
    }

    private ResultActions loginFrom(String ip, String loginId, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + loginId + "\",\"password\":\"" + password + "\"}")
            .with(request -> { request.setRemoteAddr(ip); return request; }));
    }

    @Test void tryingManyAccountsFromOneIpIsBlockedButOtherIpsAreNot() throws Exception {
        loginFrom("10.1.0.1", "nobody1", "wrong").andExpect(status().isBadRequest());
        loginFrom("10.1.0.1", "nobody2", "wrong").andExpect(status().isBadRequest());
        loginFrom("10.1.0.1", "tester01", "wrong").andExpect(status().isBadRequest());
        // 막힌 뒤에는 비밀번호가 맞아도 로그인되지 않고, 계정의 실패 횟수도 늘지 않음
        loginFrom("10.1.0.1", "tester01", "wrong").andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("LOGIN_IP_LIMIT"));
        loginFrom("10.1.0.1", "tester01", "abcd123!").andExpect(status().isTooManyRequests());
        assertEquals(1, jdbc.queryForObject("SELECT login_failures FROM users WHERE id=1", Integer.class));
        loginFrom("10.1.0.2", "tester01", "abcd123!").andExpect(status().isOk());
    }

    @Test void successfulLoginsDoNotUseTheLimit() throws Exception {
        for (int i = 0; i < 5; i++) loginFrom("10.1.1.1", "tester01", "abcd123!").andExpect(status().isOk());
        for (int i = 0; i < 3; i++) loginFrom("10.1.1.1", "nobody" + i, "wrong").andExpect(status().isBadRequest());
        loginFrom("10.1.1.1", "tester01", "abcd123!").andExpect(status().isTooManyRequests());
    }

    @Test void attemptsOnALockedAccountCountAndSuspendedOrServerErrorsDoNot() {
        var limit = new LoginIpLimit(new MovableClock(), 10, 2, 10, 10, 50);
        for (int status : new int[] {403, 403, 403, 500, 500}) assertEquals(status, statusOf(limit, fail(status)));
        assertThrows(IllegalStateException.class, () -> limit.run("ip", () -> { throw new IllegalStateException(); }));
        assertEquals(423, statusOf(limit, fail(423)));
        assertEquals(400, statusOf(limit, fail(400)));
        assertEquals(429, statusOf(limit, fail(400)));
    }

    @Test void windowOpensAgainAndTheDayLimitLastsADay() {
        var clock = new MovableClock();
        var limit = new LoginIpLimit(clock, 10, 2, 3, 10, 50);
        statusOf(limit, fail(400));
        statusOf(limit, fail(400));
        assertEquals(429, statusOf(limit, fail(400)));
        clock.now = clock.now.plus(Duration.ofMinutes(10));
        assertEquals(400, statusOf(limit, fail(400)));
        clock.now = clock.now.plus(Duration.ofHours(1));
        assertEquals(429, statusOf(limit, () -> "ok"));
        clock.now = clock.now.plus(Duration.ofHours(23));
        assertEquals(200, statusOf(limit, () -> "ok"));
    }

    @Test void simultaneousFailuresCannotExceedTheLimit() throws Exception {
        var limit = new LoginIpLimit(new MovableClock(), 10, 5, 100, 10, 50);
        var checked = new AtomicInteger();
        var start = new CountDownLatch(1);
        try (var pool = Closer.of(Executors.newFixedThreadPool(20))) {
            for (int i = 0; i < 20; i++) pool.service().submit(() -> {
                start.await();
                return statusOf(limit, () -> { checked.incrementAndGet(); throw new ApiException(400, "wrong"); });
            });
            start.countDown();
        }
        assertEquals(5, checked.get());
    }

    @Test void simultaneousSuccessfulLoginsWaitInsteadOfBeingBlocked() throws Exception {
        var limit = new LoginIpLimit(new MovableClock(), 10, 2, 100, 10, 50);
        var results = new java.util.concurrent.ConcurrentLinkedQueue<Integer>();
        var running = new AtomicInteger();
        var most = new AtomicInteger();
        var start = new CountDownLatch(1);
        try (var pool = Closer.of(Executors.newFixedThreadPool(12))) {
            for (int i = 0; i < 12; i++) pool.service().submit(() -> {
                start.await();
                return results.add(statusOf(limit, () -> {
                    most.accumulateAndGet(running.incrementAndGet(), Math::max);
                    pause(30);
                    running.decrementAndGet();
                    return "ok";
                }));
            });
            start.countDown();
        }
        assertEquals(java.util.Collections.nCopies(12, 200), java.util.List.copyOf(results));
        assertEquals(2, most.get());
        // 성공만 했으니 실패 횟수는 그대로 비어 있음
        assertEquals(400, statusOf(limit, fail(400)));
        assertEquals(400, statusOf(limit, fail(400)));
        assertEquals("LOGIN_IP_LIMIT", codeOf(limit));
    }

    @Test void waitingIsBoundedByTimeAndCountAndOtherIpsDoNotWait() throws Exception {
        var noWait = new LoginIpLimit(new MovableClock(), 10, 1, 100, 0, 50);
        var noQueue = new LoginIpLimit(new MovableClock(), 10, 1, 100, 10, 0);
        for (var limit : new LoginIpLimit[] {noWait, noQueue}) {
            var entered = new CountDownLatch(1);
            var finish = new CountDownLatch(1);
            try (var pool = Closer.of(Executors.newSingleThreadExecutor())) {
                pool.service().submit(() -> limit.run("ip", () -> { entered.countDown(); await(finish); return "ok"; }));
                await(entered);
                try {
                    assertEquals("LOGIN_BUSY", codeOf(limit));
                    assertEquals("ok", limit.run("other", () -> "ok"));
                } finally {
                    finish.countDown();
                }
            }
            assertEquals(200, statusOf(limit, () -> "ok"));
        }
    }

    private static String codeOf(LoginIpLimit limit) {
        return assertThrows(ApiException.class, () -> limit.run("ip", () -> "ok")).code();
    }

    private static void pause(long millis) {
        try { Thread.sleep(millis); } catch (InterruptedException e) { throw new IllegalStateException(e); }
    }

    private static void await(CountDownLatch latch) {
        try {
            if (!latch.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new IllegalStateException("시간 초과");
        } catch (InterruptedException e) { throw new IllegalStateException(e); }
    }

    private static Supplier<String> fail(int status) {
        return () -> { throw new ApiException(status, "x"); };
    }

    private static int statusOf(LoginIpLimit limit, Supplier<String> login) {
        try {
            limit.run("ip", login);
            return 200;
        } catch (ApiException e) {
            return e.status();
        }
    }

    /** JDK 17 의 ExecutorService 는 AutoCloseable 이 아니라서 끝날 때까지 기다리는 것만 감싼다 */
    private record Closer(java.util.concurrent.ExecutorService service) implements AutoCloseable {
        static Closer of(java.util.concurrent.ExecutorService service) { return new Closer(service); }
        @Override public void close() throws InterruptedException {
            service.shutdown();
            if (!service.awaitTermination(10, java.util.concurrent.TimeUnit.SECONDS)) throw new AssertionError("끝나지 않음");
        }
    }

    private static class MovableClock extends Clock {
        Instant now = Instant.parse("2026-12-16T03:00:00Z");
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }
}
