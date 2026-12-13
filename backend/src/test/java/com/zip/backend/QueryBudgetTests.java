package com.zip.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zip.backend.auth.AuthService;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 자주 불리는(주기 갱신) API 가 한 번에 보내는 SQL 개수 상한. 로그인 확인 1개 + 조회 몇 개 — 늘어나면 실패 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(QueryBudgetTests.Counting.class)
@Sql({"/auth-fixture.sql", "/home-info-fixture.sql", "/ledger-fixture.sql", "/document-import-fixture.sql"})
class QueryBudgetTests {
    static final AtomicInteger STATEMENTS = new AtomicInteger();
    static final AtomicInteger MEMO_READS = new AtomicInteger();
    static final AtomicInteger CATEGORY_READS = new AtomicInteger();

    @TestConfiguration
    static class Counting {
        @Bean
        static BeanPostProcessor countingDataSource() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String name) {
                    if (!(bean instanceof DataSource ds) || bean instanceof DelegatingDataSource) return bean;
                    return new DelegatingDataSource(ds) {
                        @Override public Connection getConnection() throws SQLException { return wrap(super.getConnection()); }
                        @Override public Connection getConnection(String u, String p) throws SQLException { return wrap(super.getConnection(u, p)); }
                    };
                }
            };
        }

        static Connection wrap(Connection target) {
            return (Connection) Proxy.newProxyInstance(Connection.class.getClassLoader(), new Class<?>[] { Connection.class }, (proxy, method, args) -> {
                String n = method.getName();
                if (n.equals("prepareStatement") || n.equals("createStatement") || n.equals("prepareCall")) STATEMENTS.incrementAndGet();
                if (n.equals("prepareStatement") && args[0] instanceof String sql && sql.contains(" FROM memos ")) {
                    MEMO_READS.incrementAndGet();
                }
                if (n.equals("prepareStatement") && args[0] instanceof String sql && sql.contains("FROM event_categories WHERE")) {
                    CATEGORY_READS.incrementAndGet(); // 이름으로 분류를 찾는 조회 (categoryByName)
                }
                try { return method.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }
            });
        }
    }

    @Autowired MockMvc mvc;
    @Autowired AuthService auth;
    @Autowired JdbcTemplate jdbc;

    /** 두 번째 호출(기본값 만들기 같은 첫 호출 비용이 빠진 평소 상태)의 SQL 개수 */
    int statements(String token, MockHttpServletRequestBuilder request) throws Exception {
        mvc.perform(request.header("Authorization", "Bearer " + token));
        STATEMENTS.set(0);
        int status = mvc.perform(request.header("Authorization", "Bearer " + token)).andReturn().getResponse().getStatus();
        assertThat(status).isEqualTo(200);
        return STATEMENTS.get();
    }

    @Test
    void polledApisStayWithinStatementBudget() throws Exception {
        String token = auth.socialLogin("GOOGLE", "query-budget", "query-budget@example.com", "예산회원").accessToken();
        String month = YearMonth.now(ZoneId.of("Asia/Seoul")).toString();
        assertThat(statements(token, get("/api/auth/me"))).isLessThanOrEqualTo(3);
        assertThat(statements(token, get("/api/events"))).isLessThanOrEqualTo(2);
        assertThat(statements(token, get("/api/memos"))).isLessThanOrEqualTo(3);
        assertThat(statements(token, get("/api/notifications"))).isLessThanOrEqualTo(4);
        assertThat(statements(token, get("/api/bills/monthly").param("month", month).param("timeZone", "Asia/Seoul"))).isLessThanOrEqualTo(4);
        assertThat(statements(token, get("/api/ledger/spend").param("month", month).param("timeZone", "Asia/Seoul"))).isLessThanOrEqualTo(2);
        assertThat(statements(token, get("/api/ledger/income").param("month", month).param("timeZone", "Asia/Seoul").param("incomeType", "fixed"))).isLessThanOrEqualTo(5);
        assertThat(statements(token, get("/api/me/salary/months/" + month).param("timeZone", "Asia/Seoul"))).isLessThanOrEqualTo(3);
        assertThat(statements(token, get("/api/me/home-info"))).isLessThanOrEqualTo(10);
    }

    @Test
    void savingAnExistingHomeContractStaysWithinStatementBudget() throws Exception {
        String token = auth.socialLogin("GOOGLE", "home-budget", "home-budget@example.test", "집예산").accessToken();
        var save = put("/api/me/home-info").contentType("application/json").content("""
            {"kind":"monthly","deposit":1000000,"rent":500000,"rentDay":5,"mgmtIncluded":false,"mgmtFee":30000,"contractFee":0}
            """);
        assertThat(statements(token, save)).isLessThanOrEqualTo(33);
    }

    @Test
    void eventsUseTwoStatementsWithProfileBirthdayOffSolarOrLunar() throws Exception {
        String token = auth.socialLogin("GOOGLE", "birthday-budget", "birthday-budget@example.test", "생일예산").accessToken();
        auth.socialLogin("GOOGLE", "other-budget", "other-budget@example.test", "다른회원");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE email='birthday-budget@example.test'", Long.class);
        long other = jdbc.queryForObject("SELECT id FROM users WHERE email='other-budget@example.test'", Long.class);
        jdbc.update("INSERT INTO user_personal_info(user_id, birth_date) VALUES (?, '2000-04-04')", user);
        jdbc.update("INSERT INTO user_personal_info(user_id, birth_date, birthday_display) VALUES (?, '1999-01-01', 'solar')", other);
        jdbc.update("INSERT INTO events(user_id, title, event_date) VALUES (?, '다른 회원 일정', '2026-04-16')", other);

        listEvents(token, false).andExpect(jsonPath("$.length()").value(0));
        jdbc.update("UPDATE user_personal_info SET birthday_display='solar' WHERE user_id=?", user);
        listEvents(token, false).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].source").value("PROFILE_BIRTHDAY"))
            .andExpect(jsonPath("$[0].date").value("2000-04-04"));

        jdbc.update("INSERT INTO events(user_id, title, event_date) VALUES (?, '기간 밖 일정', '2026-05-01')", user);
        // A ranged query that finds no event rows still returns the repeating profile birthday.
        listEvents(token, true).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value("0"));
        jdbc.update("""
            INSERT INTO events(user_id, title, event_date, is_anniversary, repeat_yearly, calendar_type, original_date, leap_month, calendar_fallback)
            VALUES (?, '기존 음력 기념일', '2023-03-22', TRUE, TRUE, 'lunar', '2023-02-01', TRUE, 'solar')
            """, user);
        jdbc.update("UPDATE user_personal_info SET birthday_display='lunar' WHERE user_id=?", user);
        listEvents(token, true).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].title").value("기존 음력 기념일"))
            .andExpect(jsonPath("$[0].originalDate").value("2023-02-01"))
            .andExpect(jsonPath("$[0].leapMonth").value(true))
            .andExpect(jsonPath("$[0].calendarFallback").value("solar"))
            .andExpect(jsonPath("$[0].birthday").doesNotExist())
            .andExpect(jsonPath("$[1].source").value("PROFILE_BIRTHDAY"))
            .andExpect(jsonPath("$[1].originalDate").value("2000-02-30"));
        jdbc.update("UPDATE user_personal_info SET birthday_display='off' WHERE user_id=?", user);
        listEvents(token, true).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].title").value("기존 음력 기념일"));
    }

    private org.springframework.test.web.servlet.ResultActions listEvents(String token, boolean ranged) throws Exception {
        var request = get("/api/events").header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (ranged) request.param("from", "2026-04-01").param("to", "2026-04-30");
        STATEMENTS.set(0);
        var result = mvc.perform(request).andExpect(status().isOk());
        assertThat(STATEMENTS.get()).isEqualTo(2); // authentication and versioned event list
        return result;
    }

    @Test
    void conditionalCalendarListsStayWithinTwoStatements() throws Exception {
        String token = auth.socialLogin("GOOGLE", "conditional-budget", "conditional-budget@example.test", "조건부조회").accessToken();
        String authorization = "Bearer " + token;
        mvc.perform(post("/api/events").header(HttpHeaders.AUTHORIZATION, authorization)
            .contentType("application/json").content("{\"date\":\"2026-04-16\",\"title\":\"조회 검증\"}"))
            .andExpect(status().isCreated());
        for (String range : new String[] {"", "?from=2026-04-01&to=2026-04-30"}) {
            String path = "/api/events" + range;
            String tag = mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getHeader(HttpHeaders.ETAG);
            for (String header : new String[] {tag, tag.substring(2), "\"older\", " + tag}) {
                STATEMENTS.set(0);
                var cached = mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, authorization)
                    .header(HttpHeaders.IF_NONE_MATCH, header)).andExpect(status().isNotModified()).andReturn().getResponse();
                assertThat(cached.getContentAsByteArray()).isEmpty();
                assertThat(STATEMENTS.get()).isEqualTo(2);
            }
            for (String header : new String[] {"\"old\"", "*", "malformed"}) {
                STATEMENTS.set(0);
                mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, authorization).header(HttpHeaders.IF_NONE_MATCH, header))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].title").value("조회 검증"));
                assertThat(STATEMENTS.get()).isEqualTo(2);
            }
        }
    }

    @Test
    void unchangedMemoListReadsTheVersionWithoutSelectingAnyMemos() throws Exception {
        String token = auth.socialLogin("GOOGLE", "memo-budget", "memo-budget@example.com", "예산회원").accessToken();
        String authorization = "Bearer " + token;
        var created = mvc.perform(post("/api/memos").header(HttpHeaders.AUTHORIZATION, authorization)
            .contentType("application/json").content("{\"body\":\"" + "메모".repeat(2_000) + "\"}")).andReturn().getResponse();
        assertThat(created.getStatus()).isEqualTo(201);

        for (String keyword : new String[] {"", "메모"}) {
            var first = mvc.perform(get("/api/memos").param("q", keyword).header(HttpHeaders.AUTHORIZATION, authorization))
                .andReturn().getResponse();
            assertThat(first.getStatus()).isEqualTo(200);
            assertThat(first.getHeader(HttpHeaders.ETAG)).isNotBlank();

            STATEMENTS.set(0);
            MEMO_READS.set(0);
            var cached = mvc.perform(get("/api/memos").param("q", keyword).header(HttpHeaders.AUTHORIZATION, authorization)
                .header(HttpHeaders.IF_NONE_MATCH, first.getHeader(HttpHeaders.ETAG))).andReturn().getResponse();
            assertThat(cached.getStatus()).isEqualTo(304);
            assertThat(cached.getContentAsByteArray()).isEmpty();
            assertThat(STATEMENTS.get()).isEqualTo(2); // authentication and version
            assertThat(MEMO_READS.get()).isZero();
        }
    }

    @Test
    void titleOnlyUpdateOfCategorizedEventKeepsItsCategoryWithoutLookingItUpAgain() throws Exception {
        String token = auth.socialLogin("GOOGLE", "update-budget", "update-budget@example.test", "수정예산").accessToken();
        String authorization = "Bearer " + token;
        var created = mvc.perform(post("/api/events").header(HttpHeaders.AUTHORIZATION, authorization)
            .contentType("application/json").content("{\"date\":\"2026-06-10\",\"title\":\"분류 있는 일정\",\"category\":\"집 관리\"}"))
            .andReturn().getResponse();
        assertThat(created.getStatus()).isEqualTo(201);
        var id = java.util.regex.Pattern.compile("\"id\":\"(\\d+)\"").matcher(created.getContentAsString());
        assertThat(id.find()).isTrue();

        CATEGORY_READS.set(0);
        mvc.perform(patch("/api/events/" + id.group(1)).header(HttpHeaders.AUTHORIZATION, authorization)
            .contentType("application/json").content("{\"title\":\"바꾼 제목\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("바꾼 제목"))
            .andExpect(jsonPath("$.category").value("집 관리"));
        // 저장된 분류 번호를 그대로 쓰므로 분류 이름 조회는 없어야 함
        assertThat(CATEGORY_READS.get()).isZero();
    }
}
