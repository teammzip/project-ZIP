package com.zip.backend;

import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthService;
import com.zip.backend.common.ApiException;
import com.zip.backend.documents.AzureOcrClient;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;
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
    @MockitoBean AzureOcrClient ocr;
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
        confirm(BILL, draft, "register", token, bill(billingMonth, 50000).replace("50000", "18446744073709551616"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("금액은 0~9007199254740991원 정수여야 해요."));
        String duplicateDraft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        String first = confirm(BILL, draft, "register", token, bill(billingMonth, 50000)).andExpect(status().isOk())
            .andExpect(jsonPath("$.month").value(billingMonth)).andReturn().getResponse().getContentAsString();
        confirm(BILL, draft, "register", token, bill(month, 20000)).andExpect(status().isOk()).andExpect(content().json(first));
        confirm(BILL, duplicateDraft, "register", token, bill(billingMonth, -1)).andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("이미 등록한 사진이에요. 등록된 내역을 확인해 주세요."));
        assertEquals(1, count("bill_payments"));
        assertEquals(50000L, jdbc.queryForObject("SELECT amount FROM bill_payments WHERE paid_at IS NULL", Long.class));
        assertEquals("수정한 수도요금", jdbc.queryForObject("SELECT name FROM bill_items WHERE tag='공과금'", String.class));
        billPreview(photo(0)).andExpect(status().isConflict());
        billPreview(photo(1)).andExpect(status().isConflict());
        verify(gemini, times(3)).utilityBill(any(), anyString());
    }

    @Test void billFieldsWithAnUnexpectedJsonShapeAreLeftBlank() throws Exception {
        when(gemini.utilityBill(any(), anyString())).thenReturn("""
            {"kind":"WATER","amount":42400,"dueDate":[],"issuer":{},"billingMonth":{},"billReference":"SAMPLE-SHAPE"}
            """);
        billPreview(photo(0)).andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(42400))
            .andExpect(jsonPath("$.dueDate").isEmpty()).andExpect(jsonPath("$.issuer").isEmpty())
            .andExpect(jsonPath("$.billingMonth").isEmpty());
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

    @Test void failedBillPreviewAndConfirmationAllowRetryWithTheSamePhoto() throws Exception {
        when(gemini.utilityBill(any(), anyString())).thenReturn("""
            {"kind":"WATER","issuer":"가상수도","billingMonth":"%s","billReference":"SAMPLE-RETRY"}
            """.formatted(month));
        jdbc.execute("ALTER TABLE document_import_drafts ADD CONSTRAINT test_preview_guard CHECK (kind <> 'BILL')");
        try {
            billPreview(photo(0)).andExpect(status().isConflict());
            assertEquals(0, count("document_import_drafts"));
            assertEquals(0, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily", Integer.class));
        } finally {
            jdbc.execute("ALTER TABLE document_import_drafts DROP CONSTRAINT test_preview_guard");
        }

        String draft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        jdbc.execute("ALTER TABLE document_import_drafts ADD CONSTRAINT test_confirmation_guard CHECK (result_id IS NULL)");
        try {
            confirm(BILL, draft, "register", token, bill(month, 42000)).andExpect(status().isConflict());
            assertEquals(0, count("bill_payments"));
            assertEquals(0, count("bill_photo_imports"));
            assertEquals(0, count("bill_document_keys"));
        } finally {
            jdbc.execute("ALTER TABLE document_import_drafts DROP CONSTRAINT test_confirmation_guard");
        }
        String newDraft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        String registered = confirm(BILL, newDraft, "register", token, bill(month, 42000)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        confirm(BILL, newDraft, "register", token, bill(month, 42000)).andExpect(status().isOk()).andExpect(content().json(registered));
        assertEquals(1, count("bill_payments"));
        assertEquals(1, count("bill_photo_imports"));
        assertEquals(1, count("bill_document_keys"));
    }

    @Test void managementBillDoesNotDuplicateTheContractsMonthlyCharge() throws Exception {
        long user = jdbc.queryForObject("SELECT id FROM users WHERE email=?", Long.class, "doc-owner@example.com");
        jdbc.update("INSERT INTO bill_items(id,user_id,name,tag,default_amount,home_contract_kind) VALUES (102,?,'관리비','관리비',45000,'monthly')", user);
        jdbc.update("INSERT INTO home_contracts(user_id,contract_kind,management_bill_id) VALUES (?,'monthly',102)", user);
        when(gemini.utilityBill(any(), anyString())).thenReturn("{\"kind\":\"MANAGEMENT\"}");
        String draft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        var confirmation = bill(month, 20000).replace("WATER", "MANAGEMENT");
        confirm(BILL, draft, "register", token, confirmation).andExpect(status().isConflict());
        assertEquals(0, count("bill_payments"));

        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (102,?,45000)", month);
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
        byte[] oversized = new byte[1_000_001];
        System.arraycopy(photo(0).getBytes(), 0, oversized, 0, 9);
        var large = new MockMultipartFile("photo", "large.png", "image/png", oversized);
        mvc.perform(multipart(REPORT + "/preview").file(large).header("Authorization", token))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("1MB 이하의 JPG 또는 PNG 사진을 올려 주세요."));
        verifyNoInteractions(ocr);
        when(ocr.enabled()).thenReturn(false);
        mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("OCR_DISABLED"));
        verify(ocr, never()).read(any());
    }

    @Test void reportKeepsUsageAllowanceWhenProviderLimitsRequestsOrFindsNoText() throws Exception {
        when(ocr.read(any())).thenThrow(new ApiException(429, "OCR 사용량 한도", "OCR_LIMIT")).thenReturn(" ");
        mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("OCR_LIMIT"));
        mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isUnprocessableContent());
        assertEquals(0, jdbc.queryForObject("SELECT COALESCE(SUM(question_count), 0) FROM ai_usage_daily", Integer.class));
        assertEquals(0, count("document_import_drafts"));
    }

    @Test void reportPreviewCanRetryWithoutLosingUsageWhenDraftStorageIsUnavailable() throws Exception {
        when(ocr.read(any())).thenReturn("가스 48,250원");
        jdbc.execute("ALTER TABLE document_import_drafts RENAME TO unavailable_document_import_drafts");
        try {
            mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
                .andExpect(status().isInternalServerError());
            assertEquals(0, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily", Integer.class));
        } finally {
            jdbc.execute("ALTER TABLE unavailable_document_import_drafts RENAME TO document_import_drafts");
        }

        mvc.perform(multipart(REPORT + "/preview").file(photo(0)).header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.draftId").isNotEmpty())
            .andExpect(jsonPath("$.text").value("가스 48,250원"));
        assertEquals(1, count("document_import_drafts"));
        assertEquals(1, jdbc.queryForObject("SELECT question_count FROM ai_usage_daily", Integer.class));
    }

    @Test void reportRegistrationAndEditingShareTheRegisteredBillMemo() throws Exception {
        when(gemini.utilityBill(any(), anyString())).thenReturn("{\"kind\":\"WATER\"}");
        String billDraft = draftId(billPreview(photo(0)).andExpect(status().isOk()));
        var registered = response(confirm(BILL, billDraft, "register", token, bill(month, 42400)).andExpect(status().isOk()));
        String billId = registered.path("id").asString();
        String oldMonth = YearMonth.parse(month).minusMonths(1).toString();
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (?,?,9000)", Long.parseLong(billId), oldMonth);
        var before = response(billReport(billId, month, token).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").isEmpty()));
        billReport(billId, month, other).andExpect(status().isNotFound());
        billReport(billId, YearMonth.parse(month).minusMonths(2).toString(), token).andExpect(status().isNotFound());
        when(ocr.read(any())).thenReturn("신고인 가상\n확인 내용");
        String draft = draftId(mvc.perform(multipart(REPORT + "/preview").file(photo(1)).header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.text").value("신고인 가상\n확인 내용")));
        assertEquals(0, count("memos"));

        String original = "확인한 전체 신고서\n" + "보존".repeat(130);
        var registration = reportWrite(before, "수도요금 신고서", original).put("draftId", draft);
        writeBillReport(billId, month, other, registration).andExpect(status().isNotFound());
        var created = response(writeBillReport(billId, month, token, registration).andExpect(status().isOk()));
        String memoId = created.path("memoId").asString();
        writeBillReport(billId, month, token, registration).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").value(memoId));
        writeBillReport(billId, oldMonth, token, registration).andExpect(status().isConflict());

        var correction = reportWrite(created, "수정한 신고서", original + "\n두 번째 확인");
        writeBillReport(billId, month, token, correction).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").value(memoId));
        writeBillReport(billId, month, token, correction).andExpect(status().isOk());
        writeBillReport(billId, month, token, reportWrite(created, "오래된 편집", "다른 내용"))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("REPORT_MEMO_CHANGED"));
        billReport(billId, month, token).andExpect(status().isOk()).andExpect(jsonPath("$.body").value(correction.get("body").asString()));
        billReport(billId, oldMonth, token).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").isEmpty());
        mvc.perform(get("/api/bills/monthly").param("month", month).param("timeZone", "UTC").header("Authorization", token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].memoId").value(memoId))
            .andExpect(jsonPath("$.items[0].memoTitle").value("수정한 신고서"))
            .andExpect(jsonPath("$.items[0].memo").value(original.substring(0, 200)))
            .andExpect(jsonPath("$.items[0].amount").value(42400));
        mvc.perform(get("/api/memos").header("Authorization", token)).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(memoId)).andExpect(jsonPath("$[0].body").value(correction.get("body").asString()));
        assertEquals(1, count("memos"));
        assertEquals(0, count("ai_messages"));
        verify(ocr, times(1)).read(any());

        mvc.perform(delete("/api/bills/monthly/{id}", billId).param("month", month).param("timeZone", "UTC")
            .header("Authorization", token)).andExpect(status().isNoContent());
        billReport(billId, month, token).andExpect(status().isNotFound());
        writeBillReport(billId, month, token, correction).andExpect(status().isNotFound());
        billReport(billId, oldMonth, token).andExpect(status().isOk());
        mvc.perform(get("/api/memos").header("Authorization", token)).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        assertEquals(0, count("memos"));
    }

    @Test void existingBillMemoIsUpdatedWithTheSameIdAndPaymentRemainsPaid() throws Exception {
        var bill = bill(month, 10000);
        var manuallyRegistered = response(mvc.perform(post("/api/bills/monthly").param("month", month).param("timeZone", "UTC")
            .contentType("application/json").content(json.createObjectNode().put("tag", "공과금").put("amount", 10000)
                .put("dueDate", json.readTree(bill).get("dueDate").asString()).put("memo", "기존 메모").toString())
            .header("Authorization", token)).andExpect(status().isOk()));
        String billId = manuallyRegistered.path("id").asString();
        jdbc.update("UPDATE bill_payments SET paid_at=CURRENT_TIMESTAMP WHERE bill_item_id=?", Long.parseLong(billId));
        var before = response(billReport(billId, month, token).andExpect(status().isOk()).andExpect(jsonPath("$.body").value("기존 메모")));
        when(ocr.read(any())).thenReturn("새 신고 사항");
        String draft = draftId(mvc.perform(multipart(REPORT + "/preview").file(photo(1)).header("Authorization", token)).andExpect(status().isOk()));
        var edited = reportWrite(before, "확인된 신고서", "기존 메모\n\n새 신고 사항").put("draftId", draft);
        writeBillReport(billId, month, token, edited).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").value(before.get("memoId").asString()));
        assertEquals(1, count("memos"));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments WHERE paid_at IS NOT NULL", Integer.class));
    }

    private ResultActions billReport(String id, String targetMonth, String authorization) throws Exception {
        return mvc.perform(get(REPORT + "/bills/{id}", id).param("month", targetMonth).header("Authorization", authorization));
    }

    private ResultActions writeBillReport(String id, String targetMonth, String authorization, JsonNode fields) throws Exception {
        return mvc.perform(put(REPORT + "/bills/{id}", id).param("month", targetMonth).header("Authorization", authorization)
            .contentType("application/json").content(fields.toString()));
    }

    private ObjectNode reportWrite(JsonNode before, String title, String body) {
        return json.createObjectNode().put("title", title).put("body", body).put("revision", before.get("revision").asString());
    }

    private JsonNode response(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private MockMultipartFile photo(int marker) {
        return new MockMultipartFile("photo", "sample.png", "image/png", new byte[]{(byte) 137, 80, 78, 71, 13, 10, 26, 10, (byte) marker});
    }

    private ResultActions billPreview(MockMultipartFile file) throws Exception {
        return mvc.perform(multipart(BILL + "/preview").file(file).param("month", month).param("timeZone", "UTC")
            .header("Authorization", token));
    }

    private String draftId(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).path("draftId").asString();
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
