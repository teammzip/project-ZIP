package com.zip.backend;

import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthService;
import com.zip.backend.documents.DocumentAiClient;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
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
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/home-info-fixture.sql", "/document-import-fixture.sql"})
class DocumentImportTests {
    private static final String BILL = "/api/documents/bills";
    private static final String REPORT = "/api/documents/reports";
    @Autowired MockMvc mvc;
    @Autowired AuthService auth;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper json;
    @MockitoBean GeminiClient gemini;
    @MockitoBean DocumentAiClient ocr;
    String token;
    String other;
    String month = YearMonth.now(ZoneOffset.UTC).toString();

    @BeforeEach void login() {
        token = "Bearer " + auth.socialLogin("GOOGLE", "document-owner", "doc-owner@example.com", "문서회원").accessToken();
        other = "Bearer " + auth.socialLogin("GOOGLE", "document-other", "doc-other@example.com", "다른회원").accessToken();
        when(gemini.enabled()).thenReturn(true);
        when(ocr.enabled()).thenReturn(true);
    }

    @Test void utilityPreviewIsEditableAndOnlyConfirmationRegistersOnce() throws Exception {
        String billingMonth = YearMonth.parse(month).minusMonths(1).toString();
        when(gemini.utilityBill(any(), eq("image/png"))).thenReturn("""
            {"kind":"ELECTRICITY","amount":42730,"dueDate":"2026-02-30","issuer":"가상전력","billingMonth":"%s","billReference":"SAMPLE-1"}
            """.formatted(billingMonth));
        String draft = draftId(billPreview(photo(0)).andExpect(status().isOk())
            .andExpect(jsonPath("$.kind").value("ELECTRICITY")).andExpect(jsonPath("$.amount").value(42730))
            .andExpect(jsonPath("$.billingMonth").value(billingMonth)).andExpect(jsonPath("$.issuer").value("가상전력"))
            .andExpect(jsonPath("$.dueDate").isEmpty()).andExpect(jsonPath("$.billReference").doesNotExist()));
        assertEquals(0, count("bill_payments"));
        confirm(BILL, draft, "register", other, bill(billingMonth, 50000)).andExpect(status().isNotFound());
        confirm(BILL, draft, "register", token, bill(billingMonth, -1)).andExpect(status().isBadRequest());
        confirm(BILL, draft, "register", token, bill(billingMonth, 50000).replace("50000", "50000.5"))
            .andExpect(status().isBadRequest());
        String first = confirm(BILL, draft, "register", token, bill(billingMonth, 50000)).andExpect(status().isOk())
            .andExpect(jsonPath("$.month").value(billingMonth)).andReturn().getResponse().getContentAsString();
        confirm(BILL, draft, "register", token, bill(month, 20000)).andExpect(status().isOk()).andExpect(content().json(first));
        assertEquals(1, count("bill_payments"));
        assertEquals(50000L, jdbc.queryForObject("SELECT amount FROM bill_payments WHERE paid_at IS NULL", Long.class));
        assertEquals("수정한 수도요금", jdbc.queryForObject("SELECT name FROM bill_items WHERE tag='공과금'", String.class));
        billPreview(photo(0)).andExpect(status().isConflict());
        billPreview(photo(1)).andExpect(status().isConflict());
        verify(gemini, times(2)).utilityBill(any(), anyString());
    }

    @Test void explicitUnsupportedBillIsRejectedAndUnknownFieldsCanBeEntered() throws Exception {
        when(gemini.utilityBill(any(), anyString())).thenReturn("{\"kind\":\"UNSUPPORTED\"}",
            "{\"kind\":\"UNKNOWN\",\"amount\":-100}");
        billPreview(photo(0)).andExpect(status().isUnprocessableContent());
        String draft = draftId(billPreview(photo(0)).andExpect(status().isOk()).andExpect(jsonPath("$.amount").isEmpty()));
        jdbc.update("UPDATE document_import_drafts SET expires_at='2000-01-01 00:00:00' WHERE id=?", draft);
        confirm(BILL, draft, "register", token, bill(month, 1000)).andExpect(status().isGone());
        assertEquals(0, count("bill_payments"));
    }

    @Test void managementBillDoesNotDuplicateTheContractsMonthlyCharge() throws Exception {
        long user = jdbc.queryForObject("SELECT id FROM users WHERE email=?", Long.class, "doc-owner@example.com");
        jdbc.update("INSERT INTO bill_items(id,user_id,name,tag,home_contract_kind) VALUES (102,?,'관리비','관리비','monthly')", user);
        jdbc.update("INSERT INTO home_contracts(user_id,contract_kind,management_bill_id) VALUES (?,'monthly',102)", user);
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (102,?,45000)", month);
        when(gemini.utilityBill(any(), anyString())).thenReturn("{\"kind\":\"MANAGEMENT\"}");
        String draft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        var confirmation = bill(month, 20000).replace("WATER", "MANAGEMENT");
        confirm(BILL, draft, "register", token, confirmation).andExpect(status().isConflict());
        assertEquals(1, count("bill_payments"));
    }

    @Test void reportPreviewUsesOcrAndEditedTextIsSavedOnlyInOwnersMemos() throws Exception {
        when(ocr.read(any())).thenReturn("신고인 홍길동\n신고 내용 가상 견본");
        String draft = draftId(mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.text").value("신고인 홍길동\n신고 내용 가상 견본")));
        assertEquals(0, count("memos"));
        String edits = "{\"title\":\"신고서 초안\",\"body\":\"수정한 내용\"}";
        confirm(REPORT, draft, "save", other, edits).andExpect(status().isNotFound());
        confirm(BILL, draft, "register", token, bill(month, 20000)).andExpect(status().isNotFound());
        String result = confirm(REPORT, draft, "save", token, edits).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        confirm(REPORT, draft, "save", token, edits).andExpect(status().isOk()).andExpect(content().json(result));
        assertEquals(1, count("memos"));
        mvc.perform(get("/api/memos").header("Authorization", token)).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].body").value("수정한 내용"));
        mvc.perform(get("/api/memos").header("Authorization", other)).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        verifyNoInteractions(gemini);
    }

    @Test void reportRejectsInvalidImageWithoutAnOcrCall() throws Exception {
        var invalid = new MockMultipartFile("photo", "wrong.png", "image/png", new byte[]{1, 2, 3});
        mvc.perform(multipart(REPORT + "/preview").file(invalid).header("Authorization", token)).andExpect(status().isBadRequest());
        verifyNoInteractions(ocr);
        when(ocr.enabled()).thenReturn(false);
        mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("OCR_DISABLED"));
        verify(ocr, never()).read(any());
    }

    private MockMultipartFile photo(int marker) {
        return new MockMultipartFile("photo", "sample.png", "image/png", new byte[]{(byte) 137, 80, 78, 71, 13, 10, 26, 10, (byte) marker});
    }

    private ResultActions billPreview(MockMultipartFile file) throws Exception {
        return mvc.perform(multipart(BILL + "/preview").file(file).param("month", month).param("timeZone", "UTC")
            .header("Authorization", token));
    }

    private String draftId(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).path("draftId").asText();
    }

    private ResultActions confirm(String path, String draft, String action, String authorization, String body) throws Exception {
        return mvc.perform(post(path + "/{id}/" + action, draft).header("Authorization", authorization)
            .contentType("application/json").content(body));
    }

    private String bill(String targetMonth, int amount) {
        return """
            {"month":"%s","kind":"WATER","name":"수정한 수도요금","amount":%d,"dueDate":"%s"}
            """.formatted(targetMonth, amount, LocalDate.now(ZoneOffset.UTC).plusDays(5));
    }

    private int count(String table) { return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class); }
}
