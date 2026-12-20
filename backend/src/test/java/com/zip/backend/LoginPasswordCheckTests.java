package com.zip.backend;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 로그인의 비밀번호 확인은 DB 연결(트랜잭션) 밖에서 하고, 그 사이 바뀐 비밀번호는 다시 확인해요. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class LoginPasswordCheckTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @MockitoSpyBean PasswordEncoder passwords;

    @BeforeEach
    void seedAccount() {
        jdbc.update("INSERT INTO users (id, login_id, password_hash, email, nickname) VALUES (1, 'tester01', ?, 't@zip.com', '테스터')",
            passwords.encode("abcd123!"));
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) SELECT 1, id, CURRENT_TIMESTAMP FROM terms_documents WHERE version = '2026-10-18'");
    }

    private ResultActions login(String loginId, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + loginId + "\",\"password\":\"" + password + "\"}"));
    }

    @Test void passwordIsCheckedWithoutHoldingATransaction() throws Exception {
        var checks = new AtomicInteger();
        var inTransaction = new AtomicBoolean();
        doAnswer(call -> {
            checks.incrementAndGet();
            if (TransactionSynchronizationManager.isActualTransactionActive()) inTransaction.set(true);
            return call.callRealMethod();
        }).when(passwords).matches(any(), any());

        login("tester01", "abcd123!").andExpect(status().isOk());
        login("tester01", "wrong").andExpect(status().isBadRequest());
        login("nobody", "wrong").andExpect(status().isBadRequest());

        assertEquals(3, checks.get());
        assertFalse(inTransaction.get());
    }

    @Test void passwordChangedDuringTheCheckIsVerifiedAgain() throws Exception {
        String newHash = passwords.encode("newpass1!");
        var checks = new AtomicInteger();
        doAnswer(call -> {
            Object result = call.callRealMethod();
            if (checks.incrementAndGet() == 1) jdbc.update("UPDATE users SET password_hash = ? WHERE id = 1", newHash);
            return result;
        }).when(passwords).matches(any(), any());

        login("tester01", "abcd123!").andExpect(status().isBadRequest());

        assertEquals(2, checks.get());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM auth_sessions", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT login_failures FROM users WHERE id = 1", Integer.class));
        login("tester01", "newpass1!").andExpect(status().isOk());
    }
}
