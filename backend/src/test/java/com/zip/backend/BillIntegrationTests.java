package com.zip.backend;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 월별 고정 지출(/api/bills/monthly)의 납부 · 해지 저장과 동시 납부.
 * 예전 일반 고정 지출 API(/api/bills, /api/bills/{id}, /api/bills/{id}/payments/{month})는 화면이 쓰지 않아 2026-11-28 에 지웠고,
 * 그 API 의 테스트도 함께 지웠다. 권한 · 인증 · 중복은 BillMonthlyWriteTests · BillMonthlyDeleteTests · BillMonthlyTests 가 확인한다.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql","/home-info-fixture.sql"})
class BillIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired ObjectMapper json;
    private String token;
    private final YearMonth current = YearMonth.now(ZoneId.of("Asia/Seoul"));

    @BeforeEach void seed() throws Exception {
        String hash = passwords.encode("abcd123!");
        jdbc.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (1, 'tester01', ?, '회원하나'), (2, 'tester02', ?, '회원둘')", hash, hash);
        token = login("tester01");
    }

    private String login(String id) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content(json.writeValueAsString(Map.of("loginId", id, "password", "abcd123!"))))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(body, "$.accessToken");
    }

    /** 이번 달 월별 고정 지출 등록 (납부 기한은 오늘 — 오늘은 항상 이번 달) */
    private String registerMonthly() throws Exception {
        String due = LocalDate.now(ZoneId.of("Asia/Seoul")).toString();
        String body = mvc.perform(post("/api/bills/monthly").param("month", current.toString()).param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token).contentType("application/json")
            .content(json.writeValueAsString(Map.of("name", "관리비", "tag", "관리비", "amount", 50000, "dueDate", due))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("관리비"))
            .andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(body, "$.id");
    }

    private MockHttpServletRequestBuilder paymentRequest(String id, String body) {
        return put("/api/bills/monthly/{id}/payment", id).param("month", current.toString()).param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token).contentType("application/json").content(body);
    }

    private MockHttpServletRequestBuilder terminationRequest(String id, String body) {
        return post("/api/bills/monthly/{id}/termination", id).param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token).contentType("application/json").content(body);
    }

    @Test void monthlyPaymentAndChosenTerminationRoutesPersistToDatabase() throws Exception {
        String id = registerMonthly();
        mvc.perform(paymentRequest(id, "{\"paid\":true}")).andExpect(status().isNoContent()).andExpect(content().string(""));
        assertNotNull(jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
        mvc.perform(paymentRequest(id, "{\"paid\":false}")).andExpect(status().isNoContent()).andExpect(content().string(""));
        assertNull(jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
        mvc.perform(paymentRequest(id, "{\"paid\":true}")).andExpect(status().isNoContent());
        String effective = LocalDate.now(ZoneId.of("Asia/Seoul")).toString();
        mvc.perform(terminationRequest(id, json.writeValueAsString(Map.of("effectiveDate", effective))))
            .andExpect(status().isNoContent()).andExpect(content().string(""));
        assertEquals(effective, jdbc.queryForObject("SELECT termination_date FROM bill_items WHERE id=?", java.sql.Date.class, Long.valueOf(id)).toString());
        assertNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
    }

    @Test void settlementRequestsRejectMissingNullCoercedOrExtraFieldsWithoutWriting() throws Exception {
        String id = registerMonthly();

        for (String body : List.of("{}", "{\"paid\":null}", "{\"paid\":\"false\"}", "{\"paid\":0}",
            "{\"paid\":{}}", "{\"paid\":[]}", "{\"paid\":true,\"amount\":1}")) {
            mvc.perform(paymentRequest(id, body)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("납부 여부 paid만 보내 주세요."));
        }

        String effective = LocalDate.now(ZoneId.of("Asia/Seoul")).plusDays(1).toString();
        for (var body : List.of(Map.of(), Map.of("effectiveDate", effective, "paid", true))) {
            mvc.perform(terminationRequest(id, json.writeValueAsString(body))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("해지 적용일을 입력해 주세요."));
        }
        for (String body : List.of("{\"effectiveDate\":null}", "{\"effectiveDate\":123}", "{\"effectiveDate\":[2026,12,5]}",
            "{\"effectiveDate\":\"2028-02-30\"}", "{\"effectiveDate\":\"0000-01-01\"}", "{\"effectiveDate\":\"2028-2-1\"}")) {
            mvc.perform(terminationRequest(id, body)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("납부 기한은 YYYY-MM-DD 형식의 실제 날짜여야 해요."));
        }
        for (String body : List.of("", "null", "[]", "\"2028-01-01\"", "true")) {
            mvc.perform(paymentRequest(id, body)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
            mvc.perform(terminationRequest(id, body)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
        }

        assertNull(jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
        assertNull(jdbc.queryForObject("SELECT termination_date FROM bill_items WHERE id=?", java.sql.Date.class, Long.valueOf(id)));
        assertNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
    }

    /** 같은 달 납부를 두 번 동시에 눌러도 월별 기록은 한 줄 (예전 API 테스트에서 옮김) */
    @Test void concurrentMonthlyPaymentRequestsKeepOneRow() throws Exception {
        String id = registerMonthly();
        var start = new java.util.concurrent.CountDownLatch(1);
        var executor = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            java.util.concurrent.Callable<Integer> request = () -> {
                start.await();
                return mvc.perform(paymentRequest(id, "{\"paid\":true}")).andReturn().getResponse().getStatus();
            };
            var a = executor.submit(request); var b = executor.submit(request); start.countDown();
            assertEquals(204, a.get(10, java.util.concurrent.TimeUnit.SECONDS));
            assertEquals(204, b.get(10, java.util.concurrent.TimeUnit.SECONDS));
            assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments WHERE bill_item_id=?", Integer.class, Long.valueOf(id)));
            assertNotNull(jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=?", java.sql.Timestamp.class, Long.valueOf(id)));
        } finally { executor.shutdownNow(); }
    }
}
