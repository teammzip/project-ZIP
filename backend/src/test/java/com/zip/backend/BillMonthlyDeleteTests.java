package com.zip.backend;

import com.zip.backend.auth.AuthService;
import com.zip.backend.bills.BillInput;
import com.zip.backend.bills.BillService;
import com.zip.backend.common.ApiException;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql","/home-info-fixture.sql"})
class BillMonthlyDeleteTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired BillService service;
    @Autowired JwtDecoder decoder;
    String token, month;
    long user, session, id;
    @BeforeEach void seed() {
        token=auth.socialLogin("GOOGLE","monthly-delete","delete@example.com","삭제검증").accessToken();
        var jwt=decoder.decode(token);
        user=Long.parseLong(jwt.getSubject()); session=Long.parseLong(jwt.getClaimAsString("sid"));
        month=YearMonth.now(ZoneOffset.UTC).toString();
        var bill=service.registerPhoto(user,session,month,"UTC","a".repeat(64),"b".repeat(64),
            new BillInput.PhotoRegistration("공과금", "공과금", 40000, LocalDate.now(ZoneOffset.UTC).plusDays(10).toString()));
        id=Long.parseLong(bill.id());
    }
    @Test void deletionHidesRecordAndPreservesHistoryAndIdentity() throws Exception {
        var previous=YearMonth.parse(month).minusMonths(1).toString();
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (?,?,30000)",id,previous);
        String memoId = attachMemo();
        jdbc.update("INSERT INTO memos(user_id,title,body,items,ledger_source,ledger_key) VALUES (?,'이전 달','이전 달 메모','[]','bill',?)", user, id + ":" + previous);
        mvc.perform(put("/api/me/home-memos").header("Authorization", "Bearer " + token).contentType("application/json")
            .content("{\"ids\":[\"" + memoId + "\"]}")).andExpect(status().isOk());
        String tag = mvc.perform(get("/api/memos").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(header().exists(HttpHeaders.ETAG))
            .andReturn().getResponse().getHeader(HttpHeaders.ETAG);
        for(int i=0;i<2;i++) mvc.perform(delete("/api/bills/monthly/"+id).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isNoContent());
        mvc.perform(get("/api/bills/monthly").param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(get("/api/memos").header("Authorization", "Bearer " + token).header(HttpHeaders.IF_NONE_MATCH, tag))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].body").value("이전 달 메모"));
        mvc.perform(get("/api/me/home-memos").header("Authorization", "Bearer " + token)).andExpect(status().isOk())
            .andExpect(jsonPath("$.ids").isEmpty());
        assertNotNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month));
        assertNull(jdbc.queryForObject("SELECT memo FROM bill_payments WHERE bill_item_id=? AND period_ym=?", String.class, id, month));
        assertEquals(30000L,jdbc.queryForObject("SELECT amount FROM bill_payments WHERE bill_item_id=? AND period_ym=? AND deleted_at IS NULL",Long.class,id,previous));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_document_keys WHERE user_id=?",Integer.class,user));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports WHERE user_id=?",Integer.class,user));
        var update = BillInput.monthlyUpdate(Map.of("amount",1,"dueDate",LocalDate.now(ZoneOffset.UTC).toString()));
        assertEquals(404,assertThrows(ApiException.class,()->service.updateMonthly(user,session,id,YearMonth.parse(month),"UTC",update)).status());
    }
    @Test void paidRecordCannotBeDeletedUntilPaymentIsCancelled() throws Exception {
        String memoId = attachMemo();
        jdbc.update("UPDATE bill_payments SET paid_at=CURRENT_TIMESTAMP WHERE bill_item_id=? AND period_ym=?",id,month);
        var paidAt=jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month);
        mvc.perform(delete("/api/bills/monthly/"+id).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isConflict());
        assertEquals(paidAt,jdbc.queryForObject("SELECT paid_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month));
        assertNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month));
        assertEquals(40000L,jdbc.queryForObject("SELECT amount FROM bill_payments WHERE bill_item_id=? AND period_ym=?",Long.class,id,month));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM memos WHERE id=?", Integer.class, Long.parseLong(memoId)));
        mvc.perform(put("/api/bills/monthly/"+id+"/payment").param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content("{\"paid\":false}")).andExpect(status().isNoContent());
        mvc.perform(delete("/api/bills/monthly/"+id).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isNoContent());
        assertNotNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month));
    }
    @Test void unregisteredFutureAndUnauthorizedRequestsAreRejected() throws Exception {
        mvc.perform(delete("/api/bills/monthly/"+id).param("month",month).param("timeZone","UTC")).andExpect(status().isUnauthorized());
        assertEquals(404,assertThrows(ApiException.class,()->service.deleteMonthly(user,session,id,YearMonth.parse(month).minusMonths(1).toString(),"UTC")).status());
        assertEquals(400,assertThrows(ApiException.class,()->service.deleteMonthly(user,session,id,YearMonth.parse(month).plusMonths(1).toString(),"UTC")).status());
        String other=auth.socialLogin("GOOGLE","other-delete","other-delete@example.com","다른사용자").accessToken();
        mvc.perform(delete("/api/bills/monthly/"+id).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+other)).andExpect(status().isNotFound());
        assertNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?",java.sql.Timestamp.class,id,month));
    }

    @Test void memoDeletionFailureRollsBackBillDeletion() throws Exception {
        String memoId = attachMemo();
        jdbc.execute("CREATE TABLE bill_delete_test_guard (memo_id BIGINT REFERENCES memos(id))");
        try {
            jdbc.update("INSERT INTO bill_delete_test_guard(memo_id) VALUES (?)", Long.parseLong(memoId));
            mvc.perform(delete("/api/bills/monthly/" + id).param("month", month).param("timeZone", "UTC")
                .header("Authorization", "Bearer " + token)).andExpect(status().isConflict());
            assertNull(jdbc.queryForObject("SELECT deleted_at FROM bill_payments WHERE bill_item_id=? AND period_ym=?", java.sql.Timestamp.class, id, month));
            assertEquals("삭제 검증 메모", jdbc.queryForObject("SELECT memo FROM bill_payments WHERE bill_item_id=? AND period_ym=?", String.class, id, month));
        } finally {
            jdbc.execute("DROP TABLE bill_delete_test_guard");
        }
        mvc.perform(delete("/api/bills/monthly/" + id).param("month", month).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM memos WHERE id=?", Integer.class, Long.parseLong(memoId)));
    }

    private String attachMemo() {
        var input = BillInput.monthlyUpdate(Map.of("amount", 40000,
            "dueDate", LocalDate.now(ZoneOffset.UTC).plusDays(10).toString(), "memo", "삭제 검증 메모"));
        return service.updateMonthly(user, session, id, YearMonth.parse(month), "UTC", input).memoId();
    }
}
