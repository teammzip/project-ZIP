package com.zip.backend;

import com.zip.backend.auth.AuthService;
import com.zip.backend.auth.AuthRepository;
import com.zip.backend.ledger.LedgerCategoryService;
import com.zip.backend.ledger.LedgerService;
import com.zip.backend.ledger.SalaryService;
import com.zip.backend.memo.LedgerMemoWriter;
import java.time.*;
import java.util.Map;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import static org.mockito.Mockito.doReturn;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql","/ledger-fixture.sql"})
class SalaryIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired AuthService auth;
    @Autowired AuthRepository authRepository;
    @Autowired JdbcTemplate jdbc;
    @Autowired LedgerCategoryService categories;
    @Autowired LedgerMemoWriter memos;
    @Autowired PlatformTransactionManager transactions;
    @MockitoSpyBean Clock clock;
    String token;
    long owner;
    @BeforeEach void seed() {
        token=auth.socialLogin("GOOGLE","salary-user","salary@example.com","월급검증").accessToken();
        owner=jdbc.queryForObject("SELECT user_id FROM auth_sessions ORDER BY id LIMIT 1",Long.class);
    }
    @Autowired tools.jackson.databind.json.JsonMapper json;
    private LedgerService at(String instant) {
        var clock = Clock.fixed(Instant.parse(instant), ZoneOffset.UTC);
        return new LedgerService(jdbc, authRepository, clock, memos,
            new SalaryService(jdbc, authRepository, clock, json, transactions), categories);
    }

    @Test void salaryCanBeUpdatedUntilItsLocalMonthEndsAndNeverInsertedTwice() throws Exception {
        var boundary = Instant.parse("2026-01-31T15:30:00Z");
        doReturn(Clock.fixed(boundary, ZoneOffset.UTC)).when(clock).withZone(ZoneId.of("UTC"));
        doReturn(Clock.fixed(boundary, ZoneId.of("Asia/Seoul"))).when(clock).withZone(ZoneId.of("Asia/Seoul"));
        String entry = """
            {"amount":2300000,"date":"2026-01-15","cat":"월급","memo":"","incomeType":"fixed"}
            """;
        mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(entry)).andExpect(status().isCreated());
        long id = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?", Long.class, owner);
        String updated = entry.replace("2300000", "2450000");
        for (int i = 0; i < 2; i++) {
            mvc.perform(put("/api/ledger/income/{id}", id).param("timeZone", "UTC").header("Authorization", "Bearer " + token)
                .contentType("application/json").content(updated)).andExpect(status().isNoContent());
            mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", "Bearer " + token)
                .contentType("application/json").content(updated)).andExpect(status().isConflict());
        }
        mvc.perform(put("/api/ledger/income/{id}", id).param("timeZone", "Asia/Seoul").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(entry)).andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("해당 월이 지난 월급은 수정할 수 없어요. 이번 달 월급만 수정해 주세요."));
        doReturn(Clock.fixed(Instant.parse("2026-02-01T00:00:00Z"), ZoneOffset.UTC)).when(clock).withZone(ZoneId.of("UTC"));
        mvc.perform(put("/api/ledger/income/{id}", id).param("timeZone", "UTC").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(entry)).andExpect(status().isConflict());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, owner));
        assertEquals(2450000, jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?", Long.class, id));
    }

    private org.springframework.test.web.servlet.ResultActions saveSalary(String body) throws Exception {
        return mvc.perform(put("/api/me/salary").param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token).contentType("application/json").content(body));
    }

    @Test void fixedIncomeSourcesStayDistinctAfterEditsAndLegacyRowsAreNotGuessed() throws Exception {
        var today = LocalDate.now(ZoneOffset.UTC);
        var month = YearMonth.from(today);
        saveSalary("{\"amount\":2500000,\"incomePeriod\":\"monthly\",\"paymentDay\":1}").andExpect(status().isOk());
        long automatic = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,owner);
        String edit = """
            {"cat":"월급","incomeType":"fixed","amount":2600000,"date":"%s"}
            """.formatted(month.atDay(1));
        mvc.perform(put("/api/ledger/income/"+automatic).param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(edit)).andExpect(status().isNoContent());
        assertEquals("salary-settings",jdbc.queryForObject("SELECT registration_source FROM incomes WHERE id=?",String.class,automatic));
        mvc.perform(delete("/api/ledger/income/"+automatic).header("Authorization","Bearer "+token)).andExpect(status().isNoContent());
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(edit)).andExpect(status().isCreated());
        mvc.perform(get("/api/ledger/income").param("month",month.toString()).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].registrationSource").value("direct"))
            .andExpect(jsonPath("$[0].salaryManaged").value(true));
        long direct = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,owner);
        mvc.perform(put("/api/ledger/income/"+direct).param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(edit.replace("2600000","2700000"))).andExpect(status().isNoContent());
        assertEquals("direct",jdbc.queryForObject("SELECT registration_source FROM incomes WHERE id=?",String.class,direct));
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        jdbc.update("INSERT INTO incomes(user_id,category_id,amount,income_date,income_type) VALUES (?,?,2000000,?,'FIXED')",owner,category,month.minusMonths(1).atDay(1));
        long legacy = jdbc.queryForObject("SELECT MAX(id) FROM incomes WHERE user_id=?",Long.class,owner);
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,?)",owner,month.minusMonths(1).toString(),legacy);
        mvc.perform(get("/api/ledger/income").param("month",month.minusMonths(1).toString()).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].registrationSource").value("unknown"))
            .andExpect(jsonPath("$[0].salaryManaged").value(true));
        mvc.perform(get("/api/ledger/income").param("month",month.toString()).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].registrationSource").value("direct"));
    }

    @Test void salaryMonthStatusExplainsDeletedNotDueAndUnconfiguredMonths() throws Exception {
        String month = YearMonth.now(ZoneOffset.UTC).toString();
        mvc.perform(get("/api/me/salary/months/"+month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("unconfigured"));
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,12000001,'annual',31,?)",owner,month);
        var fixed = new SalaryService(jdbc, authRepository, Clock.fixed(Instant.parse("2026-02-27T12:00:00Z"),ZoneOffset.UTC), json, transactions);
        jdbc.update("UPDATE salary_settings SET start_month='2026-01' WHERE user_id=?",owner);
        var waiting = fixed.monthStatus(owner,"2026-02","UTC");
        assertEquals("not-due",waiting.status());
        assertEquals("2026-02-28",waiting.paymentDate());
        assertEquals(1000000,waiting.amount());
        var boundary = new SalaryService(jdbc, authRepository, Clock.fixed(Instant.parse("2026-02-27T15:00:00Z"), ZoneOffset.UTC), json, transactions);
        assertEquals("not-due", boundary.monthStatus(owner, "2026-02", "UTC").status());
        assertEquals("missing", boundary.monthStatus(owner, "2026-02", "Asia/Seoul").status());
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,'2026-01',NULL)",owner);
        assertEquals("deleted",fixed.monthStatus(owner,"2026-01","UTC").status());
        assertEquals("not-started",fixed.monthStatus(owner,"2025-12","UTC").status());
        jdbc.update("""
            INSERT INTO incomes(user_id,category_id,amount,income_date,income_type)
            SELECT ?,id,1000000,'2026-01-31','FIXED' FROM ledger_categories WHERE kind='INCOME' AND name='월급'
            """, owner);
        assertEquals("registered", fixed.monthStatus(owner, "2026-01", "UTC").status());
        auth.socialLogin("GOOGLE","month-other","month-other@example.test","다른회원");
        long other = jdbc.queryForObject("SELECT id FROM users WHERE email='month-other@example.test'", Long.class);
        assertEquals("unconfigured",fixed.monthStatus(other,"2026-01","UTC").status());
        mvc.perform(get("/api/me/salary/months/"+month)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/me/salary/months/not-a-month").param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isBadRequest());
    }

    @Test void explicitSalaryRestoreIsIdempotentAndKeepsSettingsAndOtherMonths() throws Exception {
        var month = YearMonth.now(ZoneOffset.UTC);
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,12000001,'annual',1,?)",owner,month.toString());
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,NULL),(?,?,NULL)",owner,month.toString(),owner,month.minusMonths(1).toString());
        String path = "/api/me/salary/months/"+month+"/restore";
        String other = auth.socialLogin("GOOGLE","restore-other","restore-other@example.test","다른회원").accessToken();
        mvc.perform(post(path).param("timeZone","UTC").header("Authorization","Bearer "+other)).andExpect(status().isConflict());
        for(int i=0;i<2;i++) mvc.perform(post(path).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("registered"));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?",Integer.class,owner));
        assertEquals(1000000L+(month.getMonthValue()==12?1:0),jdbc.queryForObject("SELECT amount FROM incomes WHERE user_id=?",Long.class,owner));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND income_id IS NULL",Integer.class,owner));
        assertEquals(12000001L,jdbc.queryForObject("SELECT amount FROM salary_settings WHERE user_id=?",Long.class,owner));
        mvc.perform(post(path)).andExpect(status().isUnauthorized());
    }

    @Test void failedSalaryRestorePreservesDeletionMarker() throws Exception {
        String month=YearMonth.now(ZoneOffset.UTC).toString();
        jdbc.update("INSERT INTO salary_settings(user_id,amount,payment_day,start_month) VALUES (?,2000000,1,?)",owner,month);
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,NULL)",owner,month);
        jdbc.execute("ALTER TABLE salary_records ADD CONSTRAINT reject_restored_link CHECK (income_id IS NULL)");
        try {
            mvc.perform(post("/api/me/salary/months/"+month+"/restore").param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isConflict());
            assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?",Integer.class,owner));
            assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND income_id IS NULL",Integer.class,owner));
        } finally { jdbc.execute("ALTER TABLE salary_records DROP CONSTRAINT reject_restored_link"); }
    }

    @Test void deletedSalaryCanBeEnteredAsANewRecordWithoutChangingRecurringSettings() throws Exception {
        var today = LocalDate.now(ZoneOffset.UTC);
        var month = YearMonth.from(today);
        String body = """
            {"amount":2300000,"date":"%s","cat":"월급","memo":"","incomeType":"fixed"}
            """.formatted(month.atDay(1));
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(body)).andExpect(status().isCreated());
        long original = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,owner);
        mvc.perform(delete("/api/ledger/income/"+original).header("Authorization","Bearer "+token)).andExpect(status().isNoContent());
        // Deletion must remain actionable even without recurring settings, or after changing them.
        mvc.perform(get("/api/me/salary/months/"+month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("deleted"));
        jdbc.update("INSERT INTO salary_settings(user_id,amount,payment_day,start_month) VALUES (?,0,31,?)",owner,month.plusMonths(1).toString());
        mvc.perform(get("/api/me/salary/months/"+month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("deleted"));
        mvc.perform(post("/api/me/salary/months/"+month+"/restore").param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isConflict());
        String replacement = body.replace("2300000","2800000").replace(month.atDay(1).toString(),today.toString());
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(replacement)).andExpect(status().isCreated());
        long fresh = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,owner);
        assertNotEquals(original,fresh);
        assertEquals(fresh,jdbc.queryForObject("SELECT income_id FROM salary_records WHERE user_id=? AND period_ym=?",Long.class,owner,month.toString()));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE id=?",Integer.class,original));
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token)
            .contentType("application/json").content(replacement)).andExpect(status().isConflict());
        mvc.perform(get("/api/ledger/income").param("timeZone","UTC").param("month",month.toString()).header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].amount").value(2800000)).andExpect(jsonPath("$[0].date").value(today.toString()));
        mvc.perform(get("/api/ledger/income-summary").param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$['"+month+"']").value(2800000));
        assertEquals(0,jdbc.queryForObject("SELECT amount FROM salary_settings WHERE user_id=?",Long.class,owner));
        assertEquals(month.plusMonths(1).toString(),jdbc.queryForObject("SELECT start_month FROM salary_settings WHERE user_id=?",String.class,owner));
    }

    @Test void salaryRequestDistinguishesMissingFieldsFromInvalidValues() throws Exception {
        for (String body : java.util.List.of(
            """
            {"amount":1200,"incomePeriod":"monthly"}
            """,
            """
            {"amount":1200,"incomePeriod":"monthly","paymentDay":25,"extra":true}
            """,
            """
            {"autoRegister":"false"}
            """,
            """
            {"autoRegister":null}
            """,
            """
            {"autoRegister":false,"amount":1200}
            """)) {
            saveSalary(body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("월급 금액과 수령일을 확인해 주세요."));
        }
        for (String body : java.util.List.of(
            """
            {"amount":1200,"incomePeriod":"monthly","paymentDay":null}
            """,
            """
            {"amount":1200,"incomePeriod":"monthly","paymentDay":"25"}
            """,
            """
            {"amount":"1200","incomePeriod":"monthly","paymentDay":25}
            """)) {
            saveSalary(body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("금액은 원 단위 정수여야 해요."));
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings WHERE user_id=?", Integer.class, owner));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, owner));
    }

    @Test void manualSalaryKeepsExistingRecordsAndOnlyCountsActualMonthlyEntries() throws Exception {
        String authorization = "Bearer " + token;
        var current = YearMonth.now(ZoneOffset.UTC);
        var previous = current.minusMonths(1);
        var older = current.minusMonths(2);
        saveSalary("""
            {"amount":2500000,"incomePeriod":"monthly","paymentDay":1}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.autoRegister").value(true));
        jdbc.update("UPDATE salary_settings SET start_month=? WHERE user_id=?", older.toString(), owner);

        saveSalary("""
            {"autoRegister":false}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.autoRegister").value(false))
            .andExpect(jsonPath("$.amount").value(2500000));
        mvc.perform(get("/api/me/salary/months/{month}", previous).param("timeZone", "UTC").header("Authorization", authorization))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("manual"))
            .andExpect(jsonPath("$.amount").value(0)).andExpect(jsonPath("$.paymentDate").isEmpty());
        mvc.perform(get("/api/ledger/income-summary").param("timeZone", "UTC").header("Authorization", authorization))
            .andExpect(status().isOk()).andExpect(jsonPath("$['" + current + "']").value(2500000))
            .andExpect(jsonPath("$['" + previous + "']").doesNotExist());

        var received = previous.atDay(19);
        String entry = """
            {"amount":2800000,"date":"%s","cat":"월급","incomeType":"fixed"}
            """.formatted(received);
        mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", authorization)
            .contentType("application/json").content(entry)).andExpect(status().isCreated());
        mvc.perform(get("/api/ledger/income").param("timeZone", "UTC").param("month", previous.toString()).header("Authorization", authorization))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].amount").value(2800000))
            .andExpect(jsonPath("$[0].date").value(received.toString()));
        mvc.perform(get("/api/ledger/income-summary").param("timeZone", "UTC").header("Authorization", authorization))
            .andExpect(status().isOk()).andExpect(jsonPath("$['" + previous + "']").value(2800000))
            .andExpect(jsonPath("$['" + older + "']").doesNotExist());
        long directId = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=? AND income_date=?", Long.class, owner, received);
        mvc.perform(delete("/api/ledger/income/{id}", directId).header("Authorization", authorization)).andExpect(status().isNoContent());
        mvc.perform(post("/api/me/salary/months/{month}/restore", previous).param("timeZone", "UTC").header("Authorization", authorization))
            .andExpect(status().isConflict());

        saveSalary("""
            {"amount":2600000,"incomePeriod":"monthly","paymentDay":1}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.autoRegister").value(true))
            .andExpect(jsonPath("$.startMonth").value(current.toString()));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, owner));
    }

    @Test void directSalaryAffectsOnlyItsMonthAndRejectsAnotherRecordForThatMonth() throws Exception {
        String date=LocalDate.now(ZoneOffset.UTC).toString();
        String body="{\"amount\":1000,\"date\":\""+date+"\",\"cat\":\"월급\",\"memo\":\"\",\"incomeType\":\"fixed\"}";
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body)).andExpect(status().isCreated());
        mvc.perform(get("/api/me/salary").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.incomePeriod").value("monthly"))
            .andExpect(jsonPath("$.startMonth").value(""));
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body)).andExpect(status().isConflict());
        mvc.perform(get("/api/ledger/income").param("timeZone","UTC").param("month",date.substring(0,7)).header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body.replace("월급","임대 수입"))).andExpect(status().isCreated());
        long id=jdbc.queryForObject("SELECT MAX(id) FROM incomes",Long.class);
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body)).andExpect(status().isConflict());
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records",Integer.class));
        String previous = LocalDate.parse(date).minusMonths(1).toString();
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(body.replace(date, previous))).andExpect(status().isCreated());
        at(YearMonth.from(LocalDate.parse(date)).plusMonths(1).atDay(10) + "T12:00:00Z").summary(owner, "UTC");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings",Integer.class));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records",Integer.class));
    }
    @Test void readingSettingsDoesNotUsePastLedgerRowsAsRecurringSalary() throws Exception {
        long category=jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        jdbc.update("INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type) VALUES (?,?,1500000,'2025-01-05','','FIXED'),(?,?,2700000,'2025-02-07','','FIXED')",owner,category,owner,category);
        for (int i=0;i<2;i++) mvc.perform(get("/api/me/salary").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.startMonth").value(""));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings", Integer.class));
    }
    @Test void directSalaryAndItsDeletionOverrideOnlyThatMonthsAutomaticRecord() throws Exception {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,2500000,'monthly',1,'2026-01')",owner);
        mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("""
                {"cat":"월급","amount":2300000,"date":"2026-01-05","incomeType":"fixed"}
                """)).andExpect(status().isCreated());
        long direct = jdbc.queryForObject("SELECT id FROM incomes WHERE income_date='2026-01-05'", Long.class);
        var service=at("2026-02-05T12:00:00Z");
        service.summary(owner,"UTC"); service.summary(owner,"UTC");
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records",Integer.class));
        assertEquals(2500000L,jdbc.queryForObject("SELECT amount FROM incomes WHERE income_date='2026-02-01'",Long.class));
        mvc.perform(delete("/api/ledger/income/{id}", direct).header("Authorization", "Bearer " + token))
            .andExpect(status().isNoContent());
        at("2026-03-05T12:00:00Z").summary(owner,"UTC");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE income_date<'2026-02-01'",Integer.class));
        assertEquals(2500000L,jdbc.queryForObject("SELECT amount FROM incomes WHERE income_date='2026-03-01'",Long.class));
        assertEquals(2500000L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
    }

    @Test void otherIncomeReadsLeaveDueSalaryForTheFixedIncomeList() throws Exception {
        var month = YearMonth.now(ZoneOffset.UTC).minusMonths(1);
        var otherIncomeDate = month.atDay(2);
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='용돈'", Long.class);
        jdbc.update("INSERT INTO incomes(user_id, category_id, amount, income_date, income_type) VALUES (?, ?, 700, ?, 'OTHER')",
            owner, category, otherIncomeDate);
        long otherIncomeId = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=? AND income_type='OTHER'", Long.class, owner);
        jdbc.update("INSERT INTO salary_settings(user_id, amount, income_period, payment_day, start_month) VALUES (?, 2500, 'monthly', 1, ?)",
            owner, month.toString());
        String otherIncome = """
            [{"id":"%s","amount":700,"date":"%s","cat":"용돈","memo":"","salaryCategory":false,"salaryManaged":false,"documentImported":false}]
            """.formatted(otherIncomeId, otherIncomeDate);

        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(get("/api/ledger/income").param("timeZone", "UTC").param("month", month.toString())
                .param("incomeType", "other").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(content().json(otherIncome, JsonCompareMode.STRICT));
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, owner));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=? AND income_type='FIXED'", Integer.class, owner));

        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(get("/api/ledger/income").param("timeZone", "UTC").param("month", month.toString())
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].amount").value(2500)).andExpect(jsonPath("$[0].salaryManaged").value(true));
        }
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND period_ym=?", Integer.class,
            owner, month.toString()));
        mvc.perform(get("/api/ledger/income-summary").param("timeZone", "UTC").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$['" + month + "']").value(3200));
    }

    @Test void salarySettingsCreateOneFixedIncomeAndAllowOnlyAmountLedgerEdits() throws Exception {
        for(int i=0;i<2;i++) mvc.perform(put("/api/me/salary").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content("{\"amount\":2500000,\"incomePeriod\":\"monthly\",\"paymentDay\":1}")).andExpect(status().isOk()).andExpect(jsonPath("$.monthlyAmount").value(2500000));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals("FIXED",jdbc.queryForObject("SELECT income_type FROM incomes",String.class));
        String month=YearMonth.now(ZoneOffset.UTC).toString();
        mvc.perform(get("/api/ledger/income").param("timeZone","UTC").param("month",month).header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].salaryManaged").value(true)).andExpect(jsonPath("$[0].amount").value(2500000));
        mvc.perform(get("/api/ledger/income-summary").param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(jsonPath("$['"+month+"']").value(2500000));
        long id=jdbc.queryForObject("SELECT id FROM incomes",Long.class);
        String paid=jdbc.queryForObject("SELECT income_date FROM incomes",java.sql.Date.class).toString();
        String edit="{\"amount\":%d,\"date\":\"%s\",\"cat\":\"%s\",\"memo\":\"\",\"incomeType\":\"fixed\"}";
        // 가계부에서는 해당 달의 금액과 메모만 변경할 수 있다.
        if (!paid.equals(LocalDate.now(ZoneOffset.UTC).toString())) mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(1,LocalDate.now(ZoneOffset.UTC),"월급"))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(1,paid,"임대 수입"))).andExpect(status().isConflict());
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(2400000,paid,"월급"))).andExpect(status().isNoContent());
        assertEquals(2400000L,jdbc.queryForObject("SELECT amount FROM incomes",Long.class));
        assertEquals(2500000L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE income_id=?",Integer.class,id));
        mvc.perform(put("/api/me/salary").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content("{\"amount\":3000000,\"incomePeriod\":\"monthly\",\"paymentDay\":1}")).andExpect(status().isOk());
        assertEquals(2400000L,jdbc.queryForObject("SELECT amount FROM incomes",Long.class));
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(2400000,paid,"월급").replace("\"memo\":\"\"", "\"memo\":\"확인 완료\""))).andExpect(status().isNoContent());
        assertEquals(3000000L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
        saveSalary("""
            {"amount":0.0,"incomePeriod":"monthly","paymentDay":1.0}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.monthlyAmount").value(0));
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(2400000,paid,"월급"))).andExpect(status().isNoContent());
        assertEquals(0L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
        at(YearMonth.now(ZoneOffset.UTC).plusMonths(1).atDay(5) + "T12:00:00Z").summary(owner, "UTC");
        // 가계부에서 고친 금액(2,400,000원) 그대로, 0원 저장 뒤 다음 달은 안 만듦
        assertEquals(2400000L, jdbc.queryForObject("SELECT SUM(amount) FROM incomes WHERE user_id=?", Long.class, owner));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, owner));
        mvc.perform(delete("/api/ledger/income/"+id).header("Authorization","Bearer "+token)).andExpect(status().isNoContent());
        mvc.perform(get("/api/me/salary").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.startMonth").value(month)).andExpect(jsonPath("$.amount").value(0));
        mvc.perform(get("/api/ledger/income").param("timeZone","UTC").param("month",month).header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE income_id IS NULL",Integer.class));
        mvc.perform(post("/api/ledger/income").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content("{\"amount\":2000000,\"date\":\""+LocalDate.now(ZoneOffset.UTC)+"\",\"cat\":\"월급\",\"memo\":\"\",\"incomeType\":\"fixed\"}")).andExpect(status().isCreated());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE income_id IS NOT NULL",Integer.class));
        mvc.perform(get("/api/me/salary")).andExpect(status().isUnauthorized());
    }
    @Test void legacyManualSalaryRowAllowsAmountEditOnly() throws Exception {
        doReturn(Clock.fixed(Instant.parse("2025-01-31T12:00:00Z"), ZoneOffset.UTC)).when(clock).withZone(ZoneId.of("UTC"));
        long category=jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        jdbc.update("INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type) VALUES (?,?,1500000,'2025-01-05','','FIXED')",owner,category);
        long id=jdbc.queryForObject("SELECT id FROM incomes",Long.class);
        String body="{\"amount\":1600000,\"date\":\"2025-01-05\",\"cat\":\"월급\",\"memo\":\"보너스 포함\",\"incomeType\":\"fixed\"}";
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body)).andExpect(status().isNoContent());
        assertEquals(1600000L,jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?",Long.class,id));
        mvc.perform(put("/api/ledger/income/"+id).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(body.replace("2025-01-05","2025-01-06"))).andExpect(status().isBadRequest());
    }
    @Test void onlyOpenMonthSalaryCanChangeAndAnnualSettingsStayUnchanged() throws Exception {
        doReturn(Clock.fixed(Instant.parse("2025-02-15T12:00:00Z"), ZoneOffset.UTC)).when(clock).withZone(ZoneId.of("UTC"));
        long category=jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        jdbc.update("INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type) VALUES (?,?,2000000,'2025-01-05','','FIXED'),(?,?,2000000,'2025-02-05','','FIXED')",owner,category,owner,category);
        long older=jdbc.queryForObject("SELECT MIN(id) FROM incomes",Long.class), latest=jdbc.queryForObject("SELECT MAX(id) FROM incomes",Long.class);
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,'2025-01',?),(?,'2025-02',?)",owner,older,owner,latest);
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,24000000,'annual',5,'2025-01')",owner);
        String edit="{\"amount\":%d,\"date\":\"%s\",\"cat\":\"월급\",\"memo\":\"\",\"incomeType\":\"fixed\"}";
        mvc.perform(put("/api/ledger/income/"+older).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(1900000,"2025-01-05"))).andExpect(status().isConflict());
        assertEquals(24000000L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
        mvc.perform(put("/api/ledger/income/"+latest).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json")
            .content(edit.formatted(2100000,"2025-02-05"))).andExpect(status().isNoContent());
        assertEquals(24000000L,jdbc.queryForObject("SELECT amount FROM salary_settings",Long.class));
        assertEquals("annual",jdbc.queryForObject("SELECT income_period FROM salary_settings",String.class));
        assertEquals(2000000L,jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?",Long.class,older));
        assertEquals(2100000L,jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?",Long.class,latest));
    }
    @Test void annualIncomeUsesMonthEndAndDecemberRemainderWithoutDuplicates() {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,12000001,'annual',31,'2026-01')",owner);
        var feb=at("2026-02-28T12:00:00Z");
        feb.summary(owner,"UTC"); feb.summary(owner,"UTC");
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals("2026-02-28",jdbc.queryForObject("SELECT MAX(income_date) FROM incomes",java.sql.Date.class).toString());
        at("2026-12-31T12:00:00Z").summary(owner,"UTC");
        assertEquals(12,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals(12000001L,jdbc.queryForObject("SELECT SUM(amount) FROM incomes",Long.class));
        assertEquals(1000001L,jdbc.queryForObject("SELECT amount FROM incomes WHERE income_date='2026-12-31'",Long.class));
    }
    @Test void futurePaydayIsExcludedAccordingToSelectedTimeZone() {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,1000000,'monthly',1,'2026-08')",owner);
        var service=at("2026-08-01T00:30:00Z");
        service.summary(owner,"America/Los_Angeles");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        service.summary(owner,"UTC");
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
    }
    @Test void incomeSummaryFollowsTheRequestedYearBoundaryAndSyncsOnlyEligibleSalary() {
        long category = jdbc.queryForObject(
            "SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='용돈'", Long.class);
        jdbc.update("""
            INSERT INTO incomes (user_id, category_id, amount, income_date, income_type) VALUES
            (?, ?, 99, '2024-12-31', 'OTHER'),
            (?, ?, 100, '2025-01-01', 'OTHER'),
            (?, ?, 200, '2025-02-01', 'FIXED'),
            (?, ?, 300, '2025-12-31', 'FIXED'),
            (?, ?, 400, '2025-12-31', 'OTHER'),
            (?, ?, 700, '2026-01-01', 'OTHER'),
            (?, ?, 800, '2026-01-02', 'OTHER')
            """, owner, category, owner, category, owner, category, owner, category,
            owner, category, owner, category, owner, category);
        jdbc.update("""
            INSERT INTO salary_settings (user_id, amount, income_period, payment_day, start_month)
            VALUES (?, 2500, 'monthly', 1, '2025-11')
            """, owner);
        jdbc.update("INSERT INTO salary_records (user_id, period_ym, income_id) VALUES (?, '2025-12', NULL)", owner);

        var ledger = at("2026-01-01T00:30:00Z");

        assertEquals(Map.of("2025-01", 100L, "2025-02", 200L, "2025-11", 2500L, "2025-12", 700L),
            ledger.summary(owner, "America/Los_Angeles"));
        var expected = Map.of("2025-02", 200L, "2025-11", 2500L, "2025-12", 700L, "2026-01", 3200L);
        assertEquals(expected, ledger.summary(owner, "UTC"));
        assertEquals(expected, ledger.summary(owner, "UTC"));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE income_id IS NOT NULL", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE income_id IS NULL", Integer.class));
    }
    @Test void fixedIncomeReadBackfillsPastMonthsWithoutReplacingLegacyOrDeletedSalary() {
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'", Long.class);
        jdbc.update("""
            INSERT INTO salary_settings(user_id, amount, income_period, payment_day, start_month)
            VALUES (?, 2500, 'monthly', 31, '2025-11')
            """, owner);
        jdbc.update("""
            INSERT INTO incomes(user_id, category_id, amount, income_date, income_type)
            VALUES (?, ?, 1500, '2025-11-21', 'FIXED')
            """, owner, category);
        jdbc.update("INSERT INTO salary_records(user_id, period_ym, income_id) VALUES (?, '2025-12', NULL)", owner);

        var ledger = at("2026-02-27T12:00:00Z");
        assertTrue(ledger.list(owner, "income", "2026-02", "UTC", "fixed").isEmpty());
        assertEquals(Map.of("2025-11", 1500L, "2026-01", 2500L), ledger.summary(owner, "UTC"));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, owner));
        var monthEnd = at("2026-02-28T12:00:00Z");
        var february = monthEnd.list(owner, "income", "2026-02", "UTC", "fixed");
        assertEquals(1, february.size());
        assertEquals("2026-02-28", february.get(0).date());
        assertTrue(february.get(0).salaryManaged());
    }
    @Test void incomeReadCanRetryAfterAutomaticRegistrationRollsBack() {
        jdbc.update("""
            INSERT INTO salary_settings(user_id, amount, payment_day, start_month)
            VALUES (?, 2500, 1, '2026-02')
            """, owner);
        var ledger = at("2026-02-01T12:00:00Z");
        jdbc.execute("ALTER TABLE salary_records ADD CONSTRAINT reject_auto_link CHECK (income_id IS NULL)");
        try {
            assertThrows(DataIntegrityViolationException.class, () -> ledger.summary(owner, "UTC"));
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, owner));
        } finally {
            jdbc.execute("ALTER TABLE salary_records DROP CONSTRAINT reject_auto_link");
        }
        assertEquals(Map.of("2026-02", 2500L), ledger.summary(owner, "UTC"));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, owner));
    }
    @Test void freshServiceCatchesUpMissedMonthsAndKeepsRecordsAcrossYearAndZoneChanges() {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,1000000,'monthly',31,'2026-11')",owner);
        at("2026-11-30T12:00:00Z").summary(owner,"UTC");
        // A fresh service instance represents losing all process-local state after restart.
        at("2027-02-28T12:00:00Z").summary(owner,"UTC");
        assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records",Integer.class));
        assertEquals(4000000L,jdbc.queryForObject("SELECT SUM(amount) FROM incomes",Long.class));
        assertEquals("2027-02-28",jdbc.queryForObject("SELECT MAX(income_date) FROM incomes",java.sql.Date.class).toString());
        at("2027-03-01T00:30:00Z").summary(owner,"America/Los_Angeles");
        at("2027-03-01T00:30:00Z").summary(owner,"Asia/Seoul");
        at("2027-03-01T00:30:00Z").summary(owner,"UTC");
        assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM incomes",Integer.class));
        assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM salary_records",Integer.class));
    }
    @Test void invalidAmountsDaysPeriodsAndOtherUsersAreIsolated() throws Exception {
        for(String body:new String[]{"{\"amount\":12,\"incomePeriod\":\"annual\",\"paymentDay\":0}","{\"amount\":11,\"incomePeriod\":\"annual\",\"paymentDay\":25}","{\"amount\":-1,\"incomePeriod\":\"monthly\",\"paymentDay\":25}","{\"amount\":1.5,\"incomePeriod\":\"monthly\",\"paymentDay\":25}","{\"amount\":12,\"incomePeriod\":\"weekly\",\"paymentDay\":25}"})
            mvc.perform(put("/api/me/salary").param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(body)).andExpect(status().isBadRequest());
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,1000000,'monthly',1,'2026-08')",owner);
        String other=auth.socialLogin("GOOGLE","salary-other","salary-other@example.com","다른월급").accessToken();
        mvc.perform(get("/api/me/salary").header("Authorization","Bearer "+other)).andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(0));
    }
}
