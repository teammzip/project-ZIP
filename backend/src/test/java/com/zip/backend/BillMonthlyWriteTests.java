package com.zip.backend;

import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthService;
import com.zip.backend.bills.BillInput.PhotoRegistration;
import com.zip.backend.bills.BillService;
import com.zip.backend.common.ApiException;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.mock.web.MockPart;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import static org.junit.jupiter.api.Assertions.*;
import static com.zip.backend.bills.BillInput.monthlyCreate;
import static com.zip.backend.bills.BillInput.monthlyUpdate;
import static org.hamcrest.Matchers.aMapWithSize;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="zip.ai.daily-limit=2")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql","/home-info-fixture.sql"})
class BillMonthlyWriteTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired BillService service;
    @Autowired com.zip.backend.ai.AiService ai;
    @Autowired JwtDecoder decoder;
    @MockitoBean GeminiClient gemini;
    String token, month, manualDueDate;
    LocalDate today;
    long user, session, conversationId;
    @BeforeEach void seed() {
        token=auth.socialLogin("GOOGLE","monthly-write","write@example.com","월별등록").accessToken();
        var jwt=decoder.decode(token); user=Long.parseLong(jwt.getSubject()); session=Long.parseLong(jwt.getClaimAsString("sid"));
        today = LocalDate.now(ZoneOffset.UTC);
        month = YearMonth.from(today).toString();
        manualDueDate = today.plusDays(1).toString();
        conversationId=Long.parseLong(ai.create(user,"AI_PAGE","bill").id());
        when(gemini.enabled()).thenReturn(true);
    }
    Map<String,Object> input(long amount) { return Map.of("name","전기","tag","공과금","amount",amount,"dueDate",manualDueDate); }
    @Test void registrationWithoutNameUsesCategoryAsDisplayName() {
        var saved=service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(Map.of("tag","통신","amount",30000,"dueDate",manualDueDate)));
        assertEquals("통신",saved.name());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }

    @Test void monthlyRegistrationRejectsRentAndJeonseLabelsInEitherField() {
        var selected = YearMonth.parse(month);
        for (var labels : List.of(List.of("월세", "기타"), List.of("집세", "월세"), List.of("전세 보증금", "기타"),
                List.of("전세 대출 이자", "기타"), List.of("이체", "전세"))) {
            var request = monthlyCreate(Map.of("name", labels.get(0), "tag", labels.get(1), "amount", 50000,
                "dueDate", selected.atEndOfMonth().toString()));
            assertEquals(409, assertThrows(ApiException.class, () -> service.registerMonthly(user, session, selected, "UTC", request)).status());
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_items", Integer.class));
    }

    @Test void monthlyManagementDeduplicatesAcrossNamesAndImportsWithinOwnerAndMonth() throws Exception {
        var selected = YearMonth.parse(month);
        var due = selected.atEndOfMonth().toString();
        var first = monthlyCreate(Map.of("name", "월간 고지서", "tag", "관리비", "amount", 50000, "dueDate", due));
        var saved = service.registerMonthly(user, session, selected, "UTC", first);
        var photo = Map.<String, Object>of("name", "아파트 관리비", "tag", "공과금", "amount", 51000, "dueDate", due);
        assertEquals(409, assertThrows(ApiException.class,
            () -> service.registerMonthly(user, session, selected, "UTC", monthlyCreate(photo))).status());
        assertEquals(409, assertThrows(ApiException.class,
            () -> service.registerPhoto(user, session, month, "UTC", "b".repeat(64), null,
                new PhotoRegistration("아파트 관리비", "공과금", 51000, due))).status());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports", Integer.class));
        assertEquals(saved.id(), service.registerMonthly(user, session, selected.minusMonths(1), "UTC", first).id());

        String other = auth.socialLogin("GOOGLE", "management-other", "management-other@example.com", "다른 회원").accessToken();
        mvc.perform(post("/api/bills/monthly").param("month", month).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + other).contentType("application/json")
            .content("""
                {"name":"다른 관리비","tag":"관리비","amount":52000,"dueDate":"%s"}
                """.formatted(due))).andExpect(status().isOk());
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }

    @Test void managementCheckUsesOnlyRecordedAndNonDeletedPaymentsButRetainsInactivePaidRecords() {
        var selected = YearMonth.parse(month);
        var request = monthlyCreate(Map.of("name", "단지 청구서", "tag", "관리비", "amount", 50000,
            "dueDate", selected.atEndOfMonth().toString()));
        jdbc.update("""
            INSERT INTO bill_items(id,user_id,name,tag) VALUES
            (21,?,'계약 · 관리비','기타'),(22,?,'아파트 관리비','기타'),(23,?,'관리비','월세')
            """, user, user, user);
        jdbc.update("""
            INSERT INTO bill_payments(bill_item_id,period_ym,amount,deleted_at) VALUES
            (22,?,49000,CURRENT_TIMESTAMP),(23,?,50000,NULL)
            """, month, month);

        long id = Long.parseLong(service.registerMonthly(user, session, selected, "UTC", request).id());
        jdbc.update("UPDATE bill_items SET name='공동주택 · 관리비', tag='기타', is_active=0 WHERE id=?", id);
        jdbc.update("UPDATE bill_payments SET paid_at=CURRENT_TIMESTAMP WHERE bill_item_id=? AND period_ym=?", id, month);

        assertEquals(409, assertThrows(ApiException.class,
            () -> service.registerMonthly(user, session, selected, "UTC", request)).status());
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }

    @Test void categoryRenameCannotTurnExistingBillsIntoHousingExpenses() throws Exception {
        var due = YearMonth.parse(month).atEndOfMonth().toString();
        service.registerMonthly(user, session, YearMonth.parse(month), "UTC",
            monthlyCreate(Map.of("name", "청구서", "tag", "기타", "amount", 50000, "dueDate", due)));
        mvc.perform(post("/api/me/ledger-categories").param("scope", "bill").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"action\":\"rename\",\"name\":\"기타\",\"target\":\"계약 관리비\"}"))
            .andExpect(status().isConflict());
        assertEquals("기타", jdbc.queryForObject("SELECT tag FROM bill_items WHERE user_id=?", String.class, user));
    }
    @Test void monthlyRegistrationAndEditPreserveOtherMonthAndPaidStatus() {
        var created=service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(input(40000)));
        long id=Long.parseLong(created.id());
        var previous=YearMonth.parse(month).minusMonths(1);
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (?,?,?)",id,previous.toString(),30000);
        jdbc.update("UPDATE bill_payments SET paid_at=CURRENT_TIMESTAMP WHERE bill_item_id=? AND period_ym=?",id,month);
        String updatedDueDate = today.plusDays(2).toString();
        var update=monthlyUpdate(Map.of("amount",45000,"dueDate",updatedDueDate));
        assertEquals(409,assertThrows(ApiException.class,()->service.updateMonthly(user,session,id,YearMonth.parse(month),"UTC",update)).status());
        assertEquals(40000L,jdbc.queryForObject("SELECT amount FROM bill_payments WHERE bill_item_id=? AND period_ym=?",Long.class,id,month));
        jdbc.update("UPDATE bill_payments SET paid_at=NULL WHERE bill_item_id=? AND period_ym=?",id,month);
        var edited=service.updateMonthly(user,session,id,YearMonth.parse(month),"UTC",update);
        assertEquals(45000L,edited.amount()); assertEquals(updatedDueDate,edited.dueDate()); assertFalse(edited.paid());
        assertEquals(30000L,jdbc.queryForObject("SELECT amount FROM bill_payments WHERE bill_item_id=? AND period_ym=?",Long.class,id,previous.toString()));
        assertEquals(45000L,jdbc.queryForObject("SELECT default_amount FROM bill_items WHERE id=?",Long.class,id));
        var separate=service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(input(50000)));
        assertNotEquals(created.id(),separate.id()); // category/name alone cannot identify a bill
    }

    @Test void photoBillsUseOnlyTheirRecordedMonthAndDoNotBecomeRecurringExpenses() throws Exception {
        var selected = YearMonth.parse(month);
        var previous = selected.minusMonths(1);
        var pastDue = previous.atEndOfMonth().toString();
        var oldBill = service.registerPhoto(user, session, previous.toString(), "UTC", "1".repeat(64), null,
            new PhotoRegistration("전기", "공과금", 28000, pastDue));
        assertTrue(oldBill.monthlyOnly());
        assertEquals(pastDue, oldBill.dueDate());
        mvc.perform(get("/api/bills/monthly").param("month", month).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token)).andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty());

        var newBill = service.registerPhoto(user, session, month, "UTC", "2".repeat(64), null,
            new PhotoRegistration("전기", "공과금", 43000, selected.atEndOfMonth().toString()));
        assertNotEquals(oldBill.id(), newBill.id());
        assertEquals(43000, newBill.amount());
        // Older imports could share the same item ID with an unpaid record in another month.
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount,due_date) VALUES (?,?,?,?)",
            Long.parseLong(oldBill.id()), month, 36000, java.sql.Date.valueOf(selected.atEndOfMonth()));
        var corrected = service.updateMonthly(user, session, Long.parseLong(oldBill.id()), previous, "UTC",
            monthlyUpdate(Map.of("amount", 29000, "dueDate", previous.atDay(20).toString())));
        assertEquals(29000, corrected.amount());
        assertEquals(previous.atDay(20).toString(), corrected.dueDate());
        mvc.perform(post("/api/bills/monthly/" + oldBill.id() + "/termination")
            .param("timeZone", "UTC").header("Authorization", "Bearer " + token).contentType("application/json")
            .content("{\"effectiveDate\":\"" + selected.atEndOfMonth() + "\"}")).andExpect(status().isConflict());
        service.deleteMonthly(user, session, Long.parseLong(oldBill.id()), previous.toString(), "UTC");

        assertTrue(service.monthly(user, previous, "UTC").items().isEmpty());
        assertEquals(List.of(36000L, 43000L), service.monthly(user, selected, "UTC").items().stream()
            .map(bill -> bill.amount()).toList());
        var manual = service.registerMonthly(user, session, previous, "UTC",
            monthlyCreate(Map.of("name", "전기", "tag", "공과금", "amount", 16000, "dueDate", selected.atEndOfMonth().toString())));
        assertFalse(manual.monthlyOnly());
        assertNotEquals(oldBill.id(), manual.id());
    }
    @Test void unregisteredMonthAndOtherUsersCannotBeEdited() {
        long id=Long.parseLong(service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(input(40000))).id());
        var previous=YearMonth.parse(month).minusMonths(1);
        var update=monthlyUpdate(Map.of("amount",100,"dueDate",manualDueDate));
        assertEquals(404,assertThrows(ApiException.class,()->service.updateMonthly(user,session,id,previous,"UTC",update)).status());
        String other=auth.socialLogin("GOOGLE","monthly-other","other@example.com","다른회원").accessToken();
        var jwt=decoder.decode(other);
        assertEquals(404,assertThrows(ApiException.class,()->service.updateMonthly(Long.parseLong(jwt.getSubject()),Long.parseLong(jwt.getClaimAsString("sid")),id,YearMonth.parse(month),"UTC",update)).status());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }
    @Test void existingEstimateCanBeRegisteredWithoutDuplicatingItem() {
        jdbc.update("INSERT INTO bill_items(user_id,name,tag,default_amount) VALUES (?,'전기','공과금',40000)",user);
        var created=service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(input(42000)));
        assertTrue(created.snapshot());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }
    @Test void invalidInputsAndFutureMonthsAreRejectedBeforeSaving() throws Exception {
        for (String payload: List.of("{\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":-1,\"dueDate\":\"2026-12-01\"}",
            "{\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":1,\"dueDate\":\"2026-02-30\"}",
            "{\"tag\":\"공과금\",\"amount\":\"1000\",\"dueDate\":\"2026-12-05\"}",
            "{\"tag\":\"공과금\",\"amount\":1.5,\"dueDate\":\"2026-12-05\"}",
            "{\"amount\":1000,\"dueDate\":\"2026-12-05\"}",
            "{\"tag\":\"공과금\",\"amount\":null,\"dueDate\":\"2026-12-05\"}",
            "{\"tag\":\"공과금\",\"name\":null,\"amount\":1000,\"dueDate\":\"2026-12-05\"}",
            "{\"tag\":\"공과금\",\"amount\":1000,\"dueDate\":\"2026-12-05\",\"unknown\":true}",
            "{\"tag\":\"공과금\",\"amount\":1000,\"dueDate\":\"2026-12-05\",\"memo\":null}",
            "{\"tag\":\"공과금\",\"amount\":1000,\"dueDate\":\"2026-12-05\",\"memoId\":null}")) {
            mvc.perform(post("/api/bills/monthly").param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token).contentType("application/json").content(payload)).andExpect(status().isBadRequest());
        }
        mvc.perform(post("/api/bills/monthly").param("month",YearMonth.parse(month).plusMonths(1).toString()).param("timeZone","UTC")
                .header("Authorization","Bearer "+token).contentType("application/json")
                .content("{\"tag\":\"공과금\",\"amount\":40000,\"dueDate\":\"2026-12-05\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("미래 월에는 등록할 수 없어요."));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
    }
    @Test void monthlyEndpointsPreserveRequiredNullsAndOmitInapplicableFields() throws Exception {
        String dueDate = manualDueDate;
        mvc.perform(post("/api/bills/monthly").param("month",month).param("timeZone","UTC")
                .header("Authorization","Bearer "+token).contentType("application/json")
                .content("{\"tag\":\"공과금\",\"amount\":1000.0,\"dueDate\":\"" + dueDate + "\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").isString())
            .andExpect(jsonPath("$.name").value("공과금")).andExpect(jsonPath("$.amount").value(1000))
            .andExpect(jsonPath("$.paidAt").hasJsonPath()).andExpect(jsonPath("$.paidAt").isEmpty())
            .andExpect(jsonPath("$.terminationDate").hasJsonPath())
            .andExpect(jsonPath("$.homeManaged").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.memoId").doesNotHaveJsonPath());
        long id = jdbc.queryForObject("SELECT id FROM bill_items WHERE user_id=?", Long.class, user);
        String update = "{\"amount\":2000,\"dueDate\":\"" + dueDate + "\",\"memo\":\"고지서\"}";
        mvc.perform(patch("/api/bills/monthly/{id}", id).param("month",month).param("timeZone","UTC")
                .header("Authorization","Bearer "+token).contentType("application/json")
                .content(update.replace("{", "{\"tag\":\"통신\",")))
            .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/bills/monthly/{id}", id).param("month",month).param("timeZone","UTC")
                .header("Authorization","Bearer "+token).contentType("application/json").content(update))
            .andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(2000))
            .andExpect(jsonPath("$.memoId").isString()).andExpect(jsonPath("$.memo").value("고지서"));
        mvc.perform(get("/api/bills/monthly").param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.contractKind").hasJsonPath())
            .andExpect(jsonPath("$.contractPeriod.from").hasJsonPath()).andExpect(jsonPath("$.housingItems").isEmpty())
            .andExpect(jsonPath("$.items[0].homeManaged").value(false)).andExpect(jsonPath("$.items[0].snapshot").value(true))
            .andExpect(jsonPath("$.items[0].paidAt").hasJsonPath()).andExpect(jsonPath("$.items[0].paidAt").isEmpty());
    }

    @Test void monthlyUpdateDistinguishesOmittedNullAndEmptyMemo() throws Exception {
        var selected = YearMonth.parse(month);
        String dueDate = selected.atEndOfMonth().toString();
        var bill = service.registerMonthly(user, session, selected, "UTC", monthlyCreate(Map.of(
            "tag", "공과금", "amount", 1000, "dueDate", dueDate, "memo", "기존 메모")));
        String update = "{\"amount\":2000,\"dueDate\":\"" + dueDate + "\"";
        for (var invalid : Map.of(
            ",\"name\":null}", "금액과 납부 기한을 입력해 주세요.",
            ",\"memo\":null}", "메모는 200자 이내로 입력해 주세요.",
            ",\"memoId\":null}", "고정 지출 ID를 확인해 주세요.").entrySet()) {
            patchMonthly(bill.id(), update + invalid.getKey()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(invalid.getValue()));
        }
        assertEquals(1000L, jdbc.queryForObject("SELECT amount FROM bill_payments WHERE bill_item_id=?", Long.class, bill.id()));
        patchMonthly(bill.id(), update + "}").andExpect(status().isOk())
            .andExpect(jsonPath("$.memo").value("기존 메모"));
        patchMonthly(bill.id(), update + ",\"memoId\":" + bill.memoId() + "}").andExpect(status().isOk())
            .andExpect(jsonPath("$.memoId").value(bill.memoId()));
        patchMonthly(bill.id(), update + ",\"memo\":\"\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.memo").value(""));
    }

    private org.springframework.test.web.servlet.ResultActions patchMonthly(String id, String body) throws Exception {
        return mvc.perform(patch("/api/bills/monthly/{id}", id).param("month", month).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token).contentType("application/json").content(body));
    }

    MockMultipartFile photo() { return new MockMultipartFile("photo","bill.png","image/png",new byte[]{(byte)137,80,78,71,13,10,26,10,0}); }

    private MockMultipartHttpServletRequestBuilder billPhotoRequest() {
        return multipart("/api/ai/conversations/{id}/bill-photo", conversationId)
            .file(photo()).header("Authorization", "Bearer " + token);
    }

    private static MockPart formField(String name, String value) {
        return new MockPart(name, value.getBytes(StandardCharsets.UTF_8));
    }

    @Test void billPhotoSendsQrTextButNotUrlOnlyQr() throws Exception {
        String reply = """
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"2026-12-05"}
            """;
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn(reply);
        when(gemini.billImage(any(), anyString(), anyString(), anyString(), anyString())).thenReturn(reply);
        for (String text : List.of("https://example.invalid/bill?id=1", "amount=42000;dueDate=2026-12-05")) {
            mvc.perform(multipart("/api/ai/conversations/{id}/bill-photo", conversationId)
                    .file(new MockMultipartFile("photo", "bill.png", "image/png", BillQrReaderTests.qr(text)))
                    .header("Authorization", "Bearer " + token).queryParam("month", month).queryParam("timeZone", "UTC"))
                .andExpect(status().isOk());
        }
        verify(gemini).billImage(any(), eq("image/png"), eq(month), eq("UTC"));
        verify(gemini).billImage(any(), eq("image/png"), eq(month), eq("UTC"), eq("amount=42000;dueDate=2026-12-05"));
    }

    @Test void billPhotoAcceptsQueryAndMultipartTextFields() throws Exception {
        String olderMonth = YearMonth.parse(month).minusMonths(1).toString();
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"2026-12-05"}
            """);
        mvc.perform(billPhotoRequest().queryParam("month", month).queryParam("timeZone", "UTC")
                .part(formField("question", "Check this bill.")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.draftId").isString())
            .andExpect(jsonPath("$.preview.amount").value(42000));
        mvc.perform(billPhotoRequest().part(formField("month", olderMonth), formField("timeZone", "Asia/Seoul"),
                formField("question", "Read the previous bill.")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.draftId").isString())
            .andExpect(jsonPath("$.preview.amount").value(42000));

        verify(gemini).billImage(any(), eq("image/png"), eq(month), eq("UTC"));
        verify(gemini).billImage(any(), eq("image/png"), eq(olderMonth), eq("Asia/Seoul"));
        assertEquals(List.of("Check this bill.", "Read the previous bill."), jdbc.queryForList(
            "SELECT content FROM ai_messages WHERE conversation_id=? AND role='USER' ORDER BY id", String.class, conversationId));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_drafts WHERE state='PENDING'", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }

    @Test void billPhotoKeepsDefaultQuestionForOmittedOrEmptyInputs() throws Exception {
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"2026-12-05"}
            """);
        mvc.perform(billPhotoRequest().queryParam("month", month).part(formField("timeZone", "UTC")))
            .andExpect(status().isOk());
        mvc.perform(billPhotoRequest().queryParam("question", "").part(formField("month", month), formField("timeZone", "UTC")))
            .andExpect(status().isOk());

        String defaultQuestion = "고지서의 금액과 납부 기한을 읽어 주세요.";
        assertEquals(List.of(defaultQuestion, defaultQuestion), jdbc.queryForList(
            "SELECT content FROM ai_messages WHERE conversation_id=? AND role='USER' ORDER BY id", String.class, conversationId));
    }

    @Test void malformedBillPhotoInputDoesNotCreateDraftOrCallGemini() throws Exception {
        for (String question : List.of("   ", "가".repeat(2001))) {
            mvc.perform(billPhotoRequest().queryParam("month", month).queryParam("timeZone", "UTC")
                    .part(formField("question", question)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("질문은 1~2000자로 입력해 주세요."));
        }
        mvc.perform(billPhotoRequest().part(formField("month", "2026-13"), formField("timeZone", "UTC")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("month는 YYYY-MM 형식이어야 해요."));
        mvc.perform(billPhotoRequest().part(formField("month", month), formField("timeZone", "Invalid/Zone")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("올바른 지역 시간대를 보내 주세요."));
        mvc.perform(billPhotoRequest().queryParam("month", YearMonth.parse(month).plusMonths(1).toString())
                .queryParam("timeZone", "UTC"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("미래 월에는 등록할 수 없어요."));
        mvc.perform(billPhotoRequest().part(formField("month", month)))
            .andExpect(status().isBadRequest());
        mvc.perform(billPhotoRequest().queryParam("timeZone", "UTC"))
            .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/ai/conversations/{id}/bill-photo", conversationId)
                .queryParam("month", month).queryParam("timeZone", "UTC").header("Authorization", "Bearer " + token))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(gemini);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_drafts", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?", Integer.class, conversationId));
    }

    String analyze(MockMultipartFile file) throws Exception {
        return analyze(file, 42000, "2026-12-05");
    }
    String analyze(MockMultipartFile file, long amount, String dueDate) throws Exception {
        String response=mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(file).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$", aMapWithSize(3)))
            .andExpect(jsonPath("$.draftId").isString()).andExpect(jsonPath("$.preview", aMapWithSize(4)))
            .andExpect(jsonPath("$.preview.name").isString()).andExpect(jsonPath("$.preview.tag").value("공과금"))
            .andExpect(jsonPath("$.preview.amount").value(amount)).andExpect(jsonPath("$.preview.dueDate").value(dueDate))
            .andExpect(jsonPath("$.reply.id").isString()).andExpect(jsonPath("$.reply.role").value("ASSISTANT"))
            .andExpect(jsonPath("$.reply.text").isString()).andExpect(jsonPath("$.reply.createdAt").isString())
            .andExpect(jsonPath("$.reply.card").doesNotHaveJsonPath())
            .andReturn().getResponse().getContentAsString();
        return tools.jackson.databind.json.JsonMapper.builder().build().readTree(response).path("draftId").asString();
    }
    org.springframework.test.web.servlet.ResultActions decide(String id,boolean register) throws Exception {
        return decideWithBody(id, "{\"register\":" + register + "}");
    }
    private org.springframework.test.web.servlet.ResultActions decideWithBody(String id, String body) throws Exception {
        return mvc.perform(post("/api/ai/conversations/"+conversationId+"/bill-photo/"+id+"/decision")
            .header("Authorization", "Bearer " + token).contentType("application/json").content(body));
    }
    @Test void invalidPhotoDecisionKeepsTheDraftAvailableForValidRetry() throws Exception {
        String due = YearMonth.parse(month).atEndOfMonth().toString();
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"%s"}
            """.formatted(due));
        String draft = analyze(photo(), 42000, due);
        String savedInput = jdbc.queryForObject("SELECT input_json FROM bill_photo_drafts WHERE id=?", String.class, draft);

        for (String body : List.of("{}", "{\"register\":null}", "{\"register\":\"false\"}", "{\"register\":\"true\"}",
            "{\"register\":0}", "{\"register\":1}", "{\"register\":[]}", "{\"register\":{}}")) {
            decideWithBody(draft, body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("등록 여부 register에 true 또는 false를 보내 주세요."));
        }
        for (String body : List.of("", "null", "false", "[]", "{\"register\":")) {
            decideWithBody(draft, body).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
        }

        assertEquals("PENDING", jdbc.queryForObject("SELECT state FROM bill_photo_drafts WHERE id=?", String.class, draft));
        assertEquals(savedInput, jdbc.queryForObject("SELECT input_json FROM bill_photo_drafts WHERE id=?", String.class, draft));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?", Integer.class, conversationId));

        decide(draft, true).andExpect(status().isOk()).andExpect(jsonPath("$.registered").value(true));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }
    @Test void photoRequiresConsentAndRetryDoesNotDuplicate() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn("{\"readable\":true,\"name\":\"사진전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\"}");
        var id=analyze(photo());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        assertEquals("PENDING",jdbc.queryForObject("SELECT state FROM bill_photo_drafts WHERE id=?",String.class,id));
        String registered = decide(id,true).andExpect(status().isOk()).andExpect(jsonPath("$", aMapWithSize(2)))
            .andExpect(jsonPath("$.registered").value(true)).andExpect(jsonPath("$.reply.role").value("ASSISTANT"))
            .andExpect(jsonPath("$.reply.card.type").value("LINK"))
            .andExpect(jsonPath("$.reply.card.data.to").value("/my/budget/expense"))
            .andExpect(jsonPath("$.reply.card.data.bill.id").isString())
            .andExpect(jsonPath("$.reply.card.data.bill.amount").value(42000))
            .andExpect(jsonPath("$.reply.card.data.bill.paidAt").hasJsonPath())
            .andExpect(jsonPath("$.reply.card.data.bill.paidAt").isEmpty()).andReturn().getResponse().getContentAsString();
        jdbc.update("UPDATE bill_photo_drafts SET expires_at=? WHERE id=?", java.sql.Timestamp.from(Instant.now().minusSeconds(1)), id);
        decide(id,true).andExpect(status().isOk()).andExpect(content().json(registered));
        var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
        var reply = mapper.readTree(registered).path("reply");
        var storedReply = ai.reply(user, conversationId, reply.path("id").asLong());
        org.junit.jupiter.api.Assertions.assertInstanceOf(com.zip.backend.ai.AiCardData.RegisteredBillLink.class, storedReply.card().data());
        var messages = mvc.perform(get("/api/ai/conversations/"+conversationId+"/messages/page").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertEquals(reply, mapper.readTree(messages).path("messages").get(3));
        decide(id,false).andExpect(status().isConflict());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?",Integer.class,conversationId));
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isConflict());
        verify(gemini,times(1)).billImage(any(),anyString(),anyString(),anyString());
    }
    @Test void failedAiDecisionRollsBackBillHashesAndMessagesBeforeRetry() throws Exception {
        String due = YearMonth.parse(month).atEndOfMonth().toString();
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"%s",
             "issuer":"가상전력","billingMonth":"%s","billReference":"SAMPLE-RETRY"}
            """.formatted(due, month));
        String draft = analyze(photo(), 42000, due);
        String savedInput = jdbc.queryForObject("SELECT input_json FROM bill_photo_drafts WHERE id=?", String.class, draft);
        jdbc.execute("ALTER TABLE bill_photo_drafts ADD CONSTRAINT test_ai_decision_guard CHECK (state = 'PENDING')");
        try {
            decide(draft, false).andExpect(status().isConflict());
            decide(draft, true).andExpect(status().isConflict());
            assertEquals("PENDING", jdbc.queryForObject("SELECT state FROM bill_photo_drafts WHERE id=?", String.class, draft));
            assertEquals(savedInput, jdbc.queryForObject("SELECT input_json FROM bill_photo_drafts WHERE id=?", String.class, draft));
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports", Integer.class));
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM bill_document_keys", Integer.class));
            assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?", Integer.class, conversationId));
        } finally {
            jdbc.execute("ALTER TABLE bill_photo_drafts DROP CONSTRAINT test_ai_decision_guard");
        }
        decide(draft, true).andExpect(status().isOk()).andExpect(jsonPath("$.registered").value(true));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_document_keys", Integer.class));
    }
    @Test void draftsSavedInTheEarlierJsonShapeCanBeCancelledRegisteredAndRetried() throws Exception {
        String due = YearMonth.parse(month).atEndOfMonth().toString();
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"사진전기","tag":"공과금","amount":42000,"dueDate":"%s"}
            """.formatted(due));
        var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
        String select = "SELECT input_json FROM bill_photo_drafts WHERE id=?";
        String update = "UPDATE bill_photo_drafts SET input_json=? WHERE id=?";
        // 취소를 먼저: 등록한 사진은 다시 올릴 수 없음
        for (boolean register : List.of(false, true)) {
            String draft = analyze(photo(), 42000, due);
            var pending = mapper.readTree(jdbc.queryForObject(select, String.class, draft));
            assertEquals(4, pending.size());
            assertEquals("사진전기", pending.path("name").asString());
            assertEquals(42000, pending.path("amount").asLong());

            String earlier = "{\"dueDate\":\"%s\",\"amount\":42000,\"tag\":\"공과금\",\"name\":\"이전 형식 전기\"}".formatted(due);
            jdbc.update(update, earlier, draft);
            String first = decide(draft, register).andExpect(status().isOk())
                .andExpect(jsonPath("$.registered").value(register)).andReturn().getResponse().getContentAsString();
            long replyId = Long.parseLong(mapper.readTree(first).path("reply").path("id").asString());
            var decided = mapper.readTree(jdbc.queryForObject(select, String.class, draft));
            assertEquals(5, decided.size());
            assertEquals(replyId, decided.path("decisionReplyId").asLong());

            // 이미 처리된 초안의 이전 저장 문자열 그대로 같은 결정을 다시 보냄
            jdbc.update(update, earlier.replace("}", ",\"decisionReplyId\":" + replyId + "}"), draft);
            decide(draft, register).andExpect(status().isOk()).andExpect(content().json(first));
            decide(draft, !register).andExpect(status().isConflict());
        }
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_items WHERE name='이전 형식 전기'", Integer.class));
        // 사진 인식 2건 + 결정 2건을 두 번. 재시도는 메시지를 더하지 않음
        assertEquals(8, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?", Integer.class, conversationId));
    }

    @Test void aiConfirmationCannotRegisterExistingManagementForTheSameMonth() throws Exception {
        var selected = YearMonth.parse(month);
        var due = selected.atEndOfMonth().toString();
        service.registerMonthly(user, session, selected, "UTC",
            monthlyCreate(Map.of("name", "단지 청구서", "tag", "관리비", "amount", 50000, "dueDate", due)));
        when(gemini.billImage(any(), anyString(), anyString(), anyString())).thenReturn("""
            {"readable":true,"name":"아파트 관리비","tag":"공과금","amount":51000,"dueDate":"%s"}
            """.formatted(due));
        String draft = analyze(photo(), 51000, due);
        decide(draft, true).andExpect(status().isConflict());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
        assertEquals("PENDING", jdbc.queryForObject("SELECT state FROM bill_photo_drafts WHERE id=?", String.class, draft));
    }

    @Test void cancellationExpiryAndWrongTopicDoNotRegister() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn("{\"readable\":true,\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\"}");
        var cancelled=analyze(photo());
        String cancellation = decideWithBody(cancelled, "{\"register\":false,\"clientContext\":\"test\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$", aMapWithSize(2)))
            .andExpect(jsonPath("$.registered").value(false)).andExpect(jsonPath("$.reply.role").value("ASSISTANT"))
            .andExpect(jsonPath("$.reply.card").doesNotHaveJsonPath()).andReturn().getResponse().getContentAsString();
        decide(cancelled,false).andExpect(status().isOk()).andExpect(content().json(cancellation));
        assertEquals(4, jdbc.queryForObject("SELECT COUNT(*) FROM ai_messages WHERE conversation_id=?", Integer.class, conversationId));
        decide(cancelled,true).andExpect(status().isConflict());
        var expired=analyze(photo());
        jdbc.update("UPDATE bill_photo_drafts SET expires_at=? WHERE id=?",java.sql.Timestamp.from(Instant.now().minusSeconds(1)),expired);
        decide(expired,true).andExpect(status().isGone());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        conversationId=Long.parseLong(ai.create(user,"AI_PAGE","qna").id());
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isForbidden());
    }
    @Test void anotherOwnerCannotConfirmDraft() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn("{\"readable\":true,\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\"}");
        var id=analyze(photo());
        String other=auth.socialLogin("GOOGLE","draft-other","draft-other@example.com","다른회원").accessToken();
        mvc.perform(post("/api/ai/conversations/"+conversationId+"/bill-photo/"+id+"/decision").header("Authorization","Bearer "+other)
            .contentType("application/json").content("{\"register\":true}")).andExpect(status().isNotFound());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }
    @Test void unreadablePhotoAndAiFailureDoNotSaveOrConsumeQuota() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn("{\"readable\":false}").thenThrow(new IllegalStateException("provider failure"));
        for (int code:List.of(422,502)) mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().is(code));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id=?",Integer.class,user));
    }
    @Test void providerTimeoutLeavesNoDraftOrBillAndAllowsRetry() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString()))
            .thenThrow(new org.springframework.web.client.ResourceAccessException("synthetic provider timeout"))
            .thenReturn("{\"readable\":true,\"name\":\"합성전기요금\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\"}");
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token))
            .andExpect(status().isBadGateway());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_drafts",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id=?",Integer.class,user));
        decide(analyze(photo()),true).andExpect(status().isOk());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }
    @Test void disabledAiInvalidPhotoAndAnonymousRequestsAreRejected() throws Exception {
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC")).andExpect(status().isUnauthorized());
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(new MockMultipartFile("photo","fake.png","image/png",new byte[]{1,2,3})).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isBadRequest());
        when(gemini.enabled()).thenReturn(false);
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isServiceUnavailable());
        verify(gemini,never()).billImage(any(),anyString(),anyString(),anyString());
    }
    @Test void invalidAiDateDoesNotPersistAnything() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn("{\"readable\":true,\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-02-30\"}");
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isBadRequest());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports",Integer.class));
    }
    @Test void photoQuotaIsSharedWithChat() throws Exception {
        jdbc.update("INSERT INTO ai_usage_daily(user_id,usage_date,question_count) VALUES (?,?,2)",user,LocalDate.now(ZoneId.of("Asia/Seoul")));
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isTooManyRequests());
        verify(gemini,never()).billImage(any(),anyString(),anyString(),anyString());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
    }
    @Test void photosRequireOwnedConversationAndMemoPersists() throws Exception {
        String other=auth.socialLogin("GOOGLE","photo-other","photo-other@example.com","다른회원").accessToken();
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+other)).andExpect(status().isNotFound());
        verify(gemini,never()).billImage(any(),anyString(),anyString(),anyString());
        var body=new HashMap<String,Object>(input(40000)); body.put("memo","이번 달 전기요금");
        var saved=service.registerMonthly(user,session,YearMonth.parse(month),"UTC",monthlyCreate(body));
        assertEquals("이번 달 전기요금",saved.memo());
        long id=Long.parseLong(saved.id());
        service.updateMonthly(user,session,id,YearMonth.parse(month),"UTC",monthlyUpdate(Map.of("amount",45000,"dueDate",manualDueDate,"memo","수정 메모")));
        assertEquals("수정 메모",jdbc.queryForObject("SELECT memo FROM bill_payments WHERE bill_item_id=?",String.class,id));
    }
    @Test void chatSaveFailureRollsBackBillAndPhotoImport() throws Exception {
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenAnswer(call -> {
            jdbc.update("DELETE FROM ai_conversations WHERE id=?",conversationId);
            return "{\"readable\":true,\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\"}";
        });
        mvc.perform(multipart("/api/ai/conversations/"+conversationId+"/bill-photo").file(photo()).param("month",month).param("timeZone","UTC").header("Authorization","Bearer "+token)).andExpect(status().isNotFound());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_items",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_photo_imports",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id=?",Integer.class,user));
    }
    @Test void sameRecognizedDocumentFromAnotherPhotoIsBlockedButDifferentBillIsAllowed() throws Exception {
        String document="{\"readable\":true,\"name\":\"전기\",\"tag\":\"공과금\",\"amount\":42000,\"dueDate\":\"2026-12-05\",\"issuer\":\"한국전력\",\"billReference\":\"INV-123\",\"billingMonth\":\"2026-11\"}";
        jdbc.update("UPDATE ai_usage_daily SET question_count=0 WHERE user_id=?",user);
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn(document);
        decide(analyze(photo()),true).andExpect(status().isOk());
        var otherPhoto=new MockMultipartFile("photo","retaken.png","image/png",new byte[]{(byte)137,80,78,71,13,10,26,10,1});
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn(document.replace("INV-123","ＩＮＶ １２３").replace("한국전력","한국 전력"));
        decide(analyze(otherPhoto),true).andExpect(status().isConflict());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        jdbc.update("UPDATE ai_usage_daily SET question_count=0 WHERE user_id=?",user);
        when(gemini.billImage(any(),anyString(),anyString(),anyString())).thenReturn(document.replace("INV-123","INV-999"));
        decide(analyze(otherPhoto),true).andExpect(status().isOk());
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM bill_document_keys",Integer.class));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }
    @Test void pastDeadlineIsBlockedAndTodayIsAcceptedInSelectedTimeZone() {
        jdbc.update("UPDATE auth_sessions SET expires_at=? WHERE id=?",java.sql.Timestamp.from(Instant.parse("2026-11-19T00:30:00Z")),session);
        var fixed=new BillService(new com.zip.backend.bills.BillRepository(jdbc),new com.zip.backend.auth.AuthRepository(jdbc),Clock.fixed(Instant.parse("2026-11-18T00:30:00Z"),ZoneOffset.UTC));
        var body=Map.<String,Object>of("tag","공과금","amount",40000,"dueDate","2026-11-17");
        assertEquals(400,assertThrows(ApiException.class,()->fixed.registerMonthly(user,session,YearMonth.of(2026,11),"UTC",monthlyCreate(body))).status());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        var saved=fixed.registerMonthly(user,session,YearMonth.of(2026,11),"America/Los_Angeles",monthlyCreate(body));
        assertEquals("2026-11-17",saved.dueDate());
    }

    @Test void monthlyWritesUseSavedContractTimeZoneAndCheckBothMonths() {
        var boundary = Instant.parse("2026-12-01T00:30:00Z");
        var fixed = new BillService(new com.zip.backend.bills.BillRepository(jdbc),
            new com.zip.backend.auth.AuthRepository(jdbc), Clock.fixed(boundary, ZoneOffset.UTC));
        jdbc.update("UPDATE auth_sessions SET expires_at=? WHERE id=?", java.sql.Timestamp.from(boundary.plusSeconds(3600)), session);
        jdbc.update("INSERT INTO user_settings(user_id,move_in_ym,contract_end_ym) VALUES (?,'2026-10','2026-11')", user);
        jdbc.update("INSERT INTO home_contracts(user_id,contract_kind) VALUES (?,'monthly')", user);

        var november = YearMonth.of(2026, 11);
        String requestZone = "America/Los_Angeles";
        var create = monthlyCreate(Map.of("name", "전기", "tag", "공과금", "amount", 1000, "dueDate", "2026-11-30"));
        var ended = assertThrows(ApiException.class, () -> fixed.registerMonthly(user, session, november, requestZone, create));
        assertEquals(400, ended.status());
        assertEquals("계약 종료 월을 확인해 주세요. 현재 날짜가 계약 기간 밖이므로 저장할 수 없어요.", ended.getMessage());

        jdbc.update("UPDATE home_contracts SET billing_time_zone=? WHERE user_id=?", requestZone, user);
        var beforeMoveIn = assertThrows(ApiException.class,
            () -> fixed.registerMonthly(user, session, november.minusMonths(2), requestZone, create));
        assertEquals(400, beforeMoveIn.status());
        assertEquals("입주 월을 확인해 주세요. 입주 월 이전에는 고정 지출을 저장할 수 없어요.", beforeMoveIn.getMessage());
        var saved = fixed.registerMonthly(user, session, november, requestZone, create);
        long id = Long.parseLong(saved.id());
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount,due_date) VALUES (?,'2026-10',1000,'2026-11-30'),(?,'2026-12',1000,'2026-12-31')", id, id);

        var outside = monthlyUpdate(Map.of("amount", 2000, "dueDate", "2026-12-01"));
        var invalidDue = assertThrows(ApiException.class, () -> fixed.updateMonthly(user, session, id, november, requestZone, outside));
        assertEquals(400, invalidDue.status());
        assertEquals("계약 기간 밖에는 고정 지출을 저장할 수 없어요. 내 집 정보의 계약 기간을 확인해 주세요.", invalidDue.getMessage());
        assertEquals(List.of(1000L, 1000L, 1000L), jdbc.queryForList(
            "SELECT amount FROM bill_payments WHERE bill_item_id=? ORDER BY period_ym", Long.class, id));

        var memoOnly = monthlyUpdate(Map.of("amount", 1000, "dueDate", "2026-11-30", "memo", "월말 고지서"));
        assertEquals("월말 고지서", fixed.updateMonthly(user, session, id, november, "UTC", memoOnly).memo());
        var within = monthlyUpdate(Map.of("amount", 2000, "dueDate", "2026-11-30"));
        var edited = fixed.updateMonthly(user, session, id, november, requestZone, within);
        assertEquals(2000L, edited.amount());
        assertEquals(List.of(2000L, 2000L, 1000L), jdbc.queryForList(
            "SELECT amount FROM bill_payments WHERE bill_item_id=? ORDER BY period_ym", Long.class, id));
    }

    @Test void categoryAmountAndDeadlineWithoutPrintedIdentityAreNotConsideredTheSameBill() {
        var json=tools.jackson.databind.json.JsonMapper.builder().build();
        assertNull(com.zip.backend.bills.BillDocumentIdentity.from(json.readTree("{\"tag\":\"공과금\",\"amount\":40000,\"dueDate\":\"2026-12-05\"}")));
        assertNull(com.zip.backend.bills.BillDocumentIdentity.from(json.readTree("{\"issuer\":\"한국전력\",\"billReference\":\"\",\"billingMonth\":\"2026-11\"}")));
    }
}
