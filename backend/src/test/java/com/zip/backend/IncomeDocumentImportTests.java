package com.zip.backend;

import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthService;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.json.JsonMapper;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/ledger-fixture.sql", "/document-import-fixture.sql"})
class IncomeDocumentImportTests {
    private static final String PATH = "/api/documents/incomes";
    private static final String RECEIVED_DATE = "2026-01-15";
    private static final String MONTH = "2026-01";
    private static final byte[] PNG = {(byte) 137, 80, 78, 71, 13, 10, 26, 10, 1};
    @Autowired MockMvc mvc;
    @Autowired AuthService auth;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper json;
    @MockitoBean GeminiClient gemini;
    String owner;
    String other;

    @BeforeEach void login() {
        owner = "Bearer " + auth.socialLogin("GOOGLE", "income-owner", "income-owner@example.com", "수입 회원").accessToken();
        other = "Bearer " + auth.socialLogin("GOOGLE", "income-other", "income-other@example.com", "다른 회원").accessToken();
        when(gemini.enabled()).thenReturn(true);
    }

    @Test void pdfPreviewDoesNotSaveAndConfirmationDeduplicatesAcrossDrafts() throws Exception {
        when(gemini.fixedIncomeDocument(any(), eq("application/pdf"))).thenReturn("""
            {"kind":"INTEREST","amount":15000,"receivedDate":"2026-01-15","accountNumber":"ignored"}
            """);
        var file = file("application/pdf", "%PDF-1.7\n%%EOF".getBytes(StandardCharsets.UTF_8));
        String first = draft(preview(file, owner).andExpect(jsonPath("$.kind").value("INTEREST"))
            .andExpect(jsonPath("$.amount").value(15000)).andExpect(jsonPath("$.receivedDate").value(RECEIVED_DATE))
            .andExpect(jsonPath("$.accountNumber").doesNotExist()));
        String second = draft(preview(file, owner));
        assertEquals(0, count("incomes"));
        confirm(first, other, "이자", RECEIVED_DATE, 18000).andExpect(status().isNotFound());
        confirm(first, owner, "이자", "9999-12-31", 18000).andExpect(status().isBadRequest());
        String response = confirm(first, owner, "이자", RECEIVED_DATE, 18000).andExpect(status().isOk())
            .andExpect(jsonPath("$.month").value(MONTH)).andReturn().getResponse().getContentAsString();
        String recordId = json.readTree(response).path("id").asString();
        confirm(first, owner, "이자", RECEIVED_DATE, 18000).andExpect(status().isOk()).andExpect(content().json(response));
        confirm(second, owner, "이자", RECEIVED_DATE, 18000).andExpect(status().isConflict());
        preview(file, owner).andExpect(status().isOk())
            .andExpect(jsonPath("$.registeredMonth").value(MONTH)).andExpect(jsonPath("$.id").value(recordId))
            .andExpect(jsonPath("$.draftId").doesNotExist());
        verify(gemini, times(2)).fixedIncomeDocument(any(), eq("application/pdf"));
        assertEquals(2, count("document_import_drafts"));
        preview(file, other).andExpect(status().isOk());
        assertEquals(1, count("income_document_imports"));
        mvc.perform(get("/api/ledger/income").param("month", MONTH).param("timeZone", "UTC").header("Authorization", owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].amount").value(18000)).andExpect(jsonPath("$[0].cat").value("이자"))
            .andExpect(jsonPath("$[0].date").value(RECEIVED_DATE)).andExpect(jsonPath("$[0].documentImported").value(true));
        mvc.perform(get("/api/ledger/income").param("month", MONTH).param("timeZone", "UTC").header("Authorization", other))
            .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());

        mvc.perform(delete("/api/ledger/income/{id}", recordId).header("Authorization", owner)).andExpect(status().isNoContent());
        assertEquals(0, count("income_document_imports"));
        confirm(first, owner, "이자", RECEIVED_DATE, 18000).andExpect(status().isGone());
        preview(file, owner).andExpect(status().isOk());
    }

    @Test void repeatedSalaryCannotCreateAnotherRecordAndFailedConfirmationRollsBack() throws Exception {
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2300000,"receivedDate":"2026-01-15"}
            """);
        String first = draft(preview(file("image/png", PNG), owner));
        jdbc.execute("ALTER TABLE income_document_imports ADD CONSTRAINT force_import_failure CHECK (income_id < 0)");
        try {
            confirm(first, owner, "월급", RECEIVED_DATE, 2300000).andExpect(status().isConflict());
            assertEquals(0, count("incomes"));
            assertEquals(0, count("salary_settings"));
        } finally {
            jdbc.execute("ALTER TABLE income_document_imports DROP CONSTRAINT force_import_failure");
        }
        confirm(first, owner, "월급", RECEIVED_DATE, 2300000).andExpect(status().isOk());
        assertEquals(2300000L, jdbc.queryForObject("SELECT amount FROM salary_settings", Long.class));
        byte[] secondPhoto = PNG.clone();
        secondPhoto[8] = 2;
        String second = draft(preview(file("image/png", secondPhoto), owner));
        confirm(second, owner, "월급", RECEIVED_DATE, 2500000).andExpect(status().isConflict());
        assertEquals(1, count("incomes"));
    }

    @Test void salaryDocumentReplacesSameMonthAndKeepsItsMemoAndLaterDocumentAsBasis() throws Exception {
        SalaryFixture fixtures = mockSalaryFiles();
        mvc.perform(put("/api/me/salary").param("timeZone", "UTC").header("Authorization", owner)
            .contentType("application/json").content("""
                {"amount":36000000,"incomePeriod":"annual","paymentDay":25}
                """)).andExpect(status().isOk());
        long user = jdbc.queryForObject("SELECT user_id FROM salary_settings", Long.class);
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE name='월급'", Long.class);
        jdbc.update("INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type) VALUES (?,?,3000000,'2026-02-25','기존 메모','FIXED')",
            user, category);
        String record = jdbc.queryForObject("SELECT id FROM incomes WHERE income_date='2026-02-25'", String.class);
        jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,'2026-02',?)", user, record);
        String latest = draft(preview(fixtures.first(), owner));
        confirm(latest, owner, "월급", "2026-02-15", 2750000).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(record));
        assertEquals("기존 메모", jdbc.queryForObject("SELECT memo FROM incomes WHERE id=?", String.class, record));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE income_date BETWEEN '2026-02-01' AND '2026-02-28'", Integer.class));
        String prior = draft(preview(fixtures.second(), owner));
        confirm(prior, owner, "월급", RECEIVED_DATE, 2300000).andExpect(status().isOk());
        mvc.perform(get("/api/me/salary").header("Authorization", owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.incomePeriod").value("monthly"))
            .andExpect(jsonPath("$.monthlyAmount").value(2750000)).andExpect(jsonPath("$.paymentDay").value(15));
        mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", owner)
            .contentType("application/json").content("""
                {"cat":"월급","incomeType":"fixed","date":"2026-02-16","amount":2750000}
                """)).andExpect(status().isConflict());
    }

    @Test void exactFixedIncomeDuplicatesAreBlockedAcrossDifferentFilesAndDirectEntry() throws Exception {
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"INTEREST","amount":15000,"receivedDate":"2026-01-15"}
            """);
        String first = draft(preview(file("image/png", PNG), owner));
        confirm(first, owner, "이자", RECEIVED_DATE, 15000).andExpect(status().isOk());
        byte[] second = PNG.clone();
        second[8] = 2;
        confirm(draft(preview(file("image/png", second), owner)), owner, "이자", RECEIVED_DATE, 15000)
            .andExpect(status().isConflict());
        mvc.perform(post("/api/ledger/income").param("timeZone", "UTC").header("Authorization", owner)
            .contentType("application/json").content("""
                {"cat":"이자","incomeType":"fixed","date":"2026-01-15","amount":15000}
                """)).andExpect(status().isConflict());
        assertEquals(1, count("incomes"));
    }

    private record SalaryFixture(MockMultipartFile first, MockMultipartFile second) {}

    private SalaryFixture mockSalaryFiles() {
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2750000,"receivedDate":"2026-02-15"}
            """);
        byte[] second = PNG.clone();
        second[8] = 2;
        return new SalaryFixture(file("image/png", PNG), file("image/png", second));
    }

    @Test void rejectsWrongFormatAndUnrelatedDocumentsAndLeavesUnclearFieldsBlank() throws Exception {
        preview(file("application/pdf", PNG), owner).andExpect(status().isBadRequest());
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("{\"kind\":\"UNSUPPORTED\"}",
            "{\"kind\":\"UNKNOWN\",\"amount\":-1,\"receivedDate\":\"2026-02-30\"}");
        preview(file("image/png", PNG), owner).andExpect(status().isUnprocessableContent());
        String id = draft(preview(file("image/png", PNG), owner)
            .andExpect(jsonPath("$.amount").isEmpty()).andExpect(jsonPath("$.receivedDate").isEmpty()));
        assertEquals(1, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily", Integer.class));
        jdbc.update("UPDATE document_import_drafts SET expires_at='2000-01-01 00:00:00' WHERE id=?", id);
        confirm(id, owner, "연금", RECEIVED_DATE, 10000).andExpect(status().isGone());
    }

    private ResultActions preview(MockMultipartFile file, String token) throws Exception {
        return mvc.perform(multipart(PATH + "/preview").file(file).param("timeZone", "UTC").header("Authorization", token));
    }

    private String draft(ResultActions result) throws Exception {
        return json.readTree(result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("draftId").asString();
    }

    private ResultActions confirm(String id, String token, String cat, String date, int amount) throws Exception {
        return mvc.perform(post(PATH + "/{id}/register", id).header("Authorization", token).contentType("application/json")
            .content("{\"cat\":\"%s\",\"receivedDate\":\"%s\",\"amount\":%d}".formatted(cat, date, amount)));
    }

    private MockMultipartFile file(String mime, byte[] bytes) {
        return new MockMultipartFile("file", "income-sample", mime, bytes);
    }

    private int count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
    }
}
