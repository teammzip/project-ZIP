package com.zip.backend;

import com.zip.backend.ai.GeminiClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.json.JsonMapper;
import com.zip.backend.auth.AuthService;
import java.time.Clock;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/profile-info-fixture.sql", "/home-info-fixture.sql", "/ledger-fixture.sql", "/document-import-fixture.sql"})
class HousingOnboardingTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired Clock clock;
    @Autowired JsonMapper json;
    @MockitoBean GeminiClient gemini;
    private String token;

    @Test void surveyPreservesLunarBirthAndRejectsImpossibleLeapMonth() throws Exception {
        submit("{\"action\":\"save\",\"birth\":\"2000-02-30\",\"birthCalendar\":\"lunar\",\"birthLeapMonth\":true}")
            .andExpect(status().isBadRequest());
        submit("{\"action\":\"save\",\"birth\":\"2000-02-30\",\"birthCalendar\":\"lunar\",\"birthLeapMonth\":false}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-30"))
            .andExpect(jsonPath("$.birthCalendar").value("lunar")).andExpect(jsonPath("$.birthLeapMonth").value(false));
        read("/api/me/profile-info").andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-30"));
        assertEquals(java.sql.Date.valueOf("2000-04-04"), jdbc.queryForObject("SELECT birth_date FROM user_personal_info", java.sql.Date.class));
    }

    @BeforeEach void account() {
        token = auth.socialLogin("GOOGLE", "survey", "survey@example.com", "검증회원").accessToken();
        jdbc.update("""
            INSERT INTO user_term_agreements(user_id,terms_id,agreed_at)
            SELECT u.id,t.id,CURRENT_TIMESTAMP FROM users u CROSS JOIN terms_documents t WHERE u.email='survey@example.com'
            """);
    }

    private ResultActions submit(String body) throws Exception {
        return mvc.perform(put("/api/me/housing-onboarding").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(body));
    }

    private ResultActions read(String path) throws Exception {
        return mvc.perform(get(path).header("Authorization", "Bearer " + token));
    }

    private ResultActions saveHome(String body) throws Exception {
        return mvc.perform(put("/api/me/home-info").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(body));
    }

    @Test void manualSurveyModeCreatesNoSalaryAndCanLaterSwitchToAutomatic() throws Exception {
        submit("""
            {"action":"save","salary":{"autoRegister":false},"timeZone":"Asia/Seoul"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/salary").andExpect(jsonPath("$.autoRegister").value(false));
        read("/api/ledger/income-summary?timeZone=Asia/Seoul").andExpect(status().isOk());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
        mvc.perform(put("/api/me/salary").param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token).contentType("application/json").content("""
                {"autoRegister":true,"amount":24000000,"incomePeriod":"annual","paymentDay":1}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.autoRegister").value(true))
            .andExpect(jsonPath("$.monthlyAmount").value(2000000));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
        submit("{\"action\":\"save\",\"salary\":{\"autoRegister\":false}}").andExpect(status().isOk());
        read("/api/me/salary").andExpect(jsonPath("$.autoRegister").value(true));
    }

    @Test void manualSurveyDocumentRecordsOneMonthAndRollsBackTheModeWithInvalidAnswers() throws Exception {
        when(gemini.enabled()).thenReturn(true);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2700000,"receivedDate":"2026-01-22"}
            """);
        var image = new MockMultipartFile("file", "salary.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10});
        var response = mvc.perform(multipart("/api/documents/incomes/preview").file(image)
            .param("timeZone", "Asia/Seoul").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String fields = """
            "salaryDocument":{"draftId":"%s","amount":2700000,"receivedDate":"2026-01-22","autoRegister":false}
            """.formatted(json.readTree(response).path("draftId").asString()).strip();
        submit("{\"action\":\"save\"," + fields + ",\"home\":{\"kind\":\"monthly\",\"rent\":-1}}")
            .andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
        submit("{\"action\":\"save\"," + fields + "}").andExpect(status().isOk());
        read("/api/me/salary").andExpect(jsonPath("$.autoRegister").value(false));
        read("/api/ledger/income-summary?timeZone=Asia/Seoul").andExpect(status().isOk());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports", Integer.class));
    }

    @Test void surveyModeRejectsWrongTypesAndMixedManualSettings() throws Exception {
        for (String salary : List.of("{\"autoRegister\":\"false\"}", "{\"autoRegister\":null}",
                "{\"autoRegister\":true}", "{\"autoRegister\":false,\"amount\":2000000}")) {
            submit("{\"action\":\"save\",\"salary\":" + salary + "}").andExpect(status().isBadRequest());
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings", Integer.class));
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{\"amount\":2500000,\"incomePeriod\":\"monthly\"}",
        "{\"amount\":2500000,\"incomePeriod\":\"monthly\",\"paymentDay\":1}",
        "{\"autoRegister\":false}"
    })
    void invalidContractRollsBackEarlierWritesForEachSalaryMode(String salary) throws Exception {
        submit("""
            {"action":"save","address":"서울 마포구","birth":"1995-06-01","timeZone":"Asia/Seoul",
             "salary":%s,"home":{"kind":"monthly","rent":-1}}
            """.formatted(salary)).andExpect(status().isBadRequest());
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true)).andExpect(jsonPath("$.address").value(""));
        read("/api/me/salary").andExpect(status().isOk()).andExpect(jsonPath("$.draft").doesNotHaveJsonPath());
        for (String table : new String[]{"user_personal_info", "salary_settings", "salary_records", "incomes", "home_contracts"}) {
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class), table);
        }
    }

    @Test void documentSalaryRollsBackWithInvalidSurveyAndCanBeSavedOnRetry() throws Exception {
        when(gemini.enabled()).thenReturn(true);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2700000,"receivedDate":"2026-01-22"}
            """);
        var image = new MockMultipartFile("file", "salary.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10});
        var response = mvc.perform(multipart("/api/documents/incomes/preview").file(image)
            .param("timeZone", "Asia/Seoul").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String salary = """
            "salaryDocument":{"draftId":"%s","amount":2800000,"receivedDate":"2026-01-22"}
            """.formatted(json.readTree(response).path("draftId").asString()).strip();
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
        submit("{\"action\":\"save\"," + salary + ",\"home\":{\"kind\":\"monthly\",\"rent\":-1}}").andExpect(status().isBadRequest());
        for (String table : new String[]{"salary_settings", "salary_records", "incomes", "income_document_imports"}) {
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class), table);
        }
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true));
        submit("{\"action\":\"save\"," + salary + "}").andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        submit("{\"action\":\"save\"," + salary + "}").andExpect(status().isOk());
        read("/api/me/salary").andExpect(jsonPath("$.monthlyAmount").value(2800000)).andExpect(jsonPath("$.paymentDay").value(22));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE income_date='2026-01-22' AND amount=2800000", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports", Integer.class));
    }

    @Test void surveyRejectsADocumentAlreadyConfirmedInTheLedger() throws Exception {
        when(gemini.enabled()).thenReturn(true);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2700000,"receivedDate":"2026-01-22"}
            """);
        var image = new MockMultipartFile("file", "salary.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10});
        var response = mvc.perform(multipart("/api/documents/incomes/preview").file(image)
            .param("timeZone", "Asia/Seoul").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String draft = json.readTree(response).path("draftId").asString();
        mvc.perform(post("/api/documents/incomes/{id}/register", draft).header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"cat\":\"월급\",\"amount\":2700000,\"receivedDate\":\"2026-01-22\"}"))
            .andExpect(status().isOk());
        submit("""
            {"action":"save","salaryDocument":{"draftId":"%s","amount":2700000,"receivedDate":"2026-01-22"}}
            """.formatted(draft)).andExpect(status().isConflict());
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
    }

    @Test void partialAnswersPersistAndReplayDoesNotOverwrite() throws Exception {
        submit("""
            {"action":"save","birth":"1995-06-01",
             "salary":{"amount":2500000,"incomePeriod":"monthly"},
             "home":{"kind":"jeonse","loan":{"principal":120000000}}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/home-info").andExpect(jsonPath("$.contract.kind").value("jeonse"))
            .andExpect(jsonPath("$.loan").hasJsonPath()).andExpect(jsonPath("$.loan").isEmpty())
            .andExpect(jsonPath("$.loanDraft.principal").value(120000000))
            .andExpect(jsonPath("$.loanDraft.annualRate").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.loanDraft.paymentDay").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.loanDraft.startDate").doesNotHaveJsonPath());
        read("/api/me/salary").andExpect(jsonPath("$.startMonth").value(""))
            .andExpect(jsonPath("$.draft.amount").value(2500000));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records", Integer.class));
        submit("{\"action\":\"save\",\"birth\":\"1990-01-01\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.birth").value("1995-06-01"));
    }

    @Test void addressOnlyDoesNotCreateAContract() throws Exception {
        submit("{\"action\":\"save\",\"address\":\"서울 마포구\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.region.id").value("2")).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/home-info").andExpect(jsonPath("$.contract").isEmpty())
            .andExpect(jsonPath("$.settings.homeAddress").value("서울 마포구"));
    }

    @Test void incomeSettingsSaveSurveyDraftAndReturnTheSameValuesOnReread() throws Exception {
        submit("""
            {"action":"save","salary":{"amount":2500000,"incomePeriod":"monthly"}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/salary").andExpect(status().isOk()).andExpect(content().json("""
            {"amount":0,"incomePeriod":"monthly","monthlyAmount":0,"paymentDay":25,"startMonth":"","autoRegister":true,
             "draft":{"amount":2500000,"incomePeriod":"monthly"}}
            """, JsonCompareMode.STRICT));

        var saved = mvc.perform(put("/api/me/salary").param("timeZone", "Asia/Seoul")
                .header("Authorization", "Bearer " + token).contentType("application/json")
                .content("""
                    {"amount":30000001,"incomePeriod":"annual","paymentDay":25}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.amount").value(30000001))
            .andExpect(jsonPath("$.incomePeriod").value("annual"))
            .andExpect(jsonPath("$.monthlyAmount").value(2500000))
            .andExpect(jsonPath("$.paymentDay").value(25))
            .andExpect(jsonPath("$.autoRegister").value(true))
            .andExpect(jsonPath("$.startMonth").isNotEmpty())
            .andExpect(jsonPath("$.draft").doesNotHaveJsonPath())
            .andReturn().getResponse().getContentAsString();

        submit("""
            {"action":"save","salary":{"amount":1000000,"incomePeriod":"monthly","paymentDay":1}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/salary").andExpect(status().isOk()).andExpect(content().json(saved, JsonCompareMode.STRICT));
        assertEquals(30000001L, jdbc.queryForObject("SELECT amount FROM salary_settings", Long.class));
    }

    @Test void completeSurveySalaryIsAvailableInIncomeSettingsWithoutDraft() throws Exception {
        submit("""
            {"action":"save","timeZone":"Asia/Seoul",
             "salary":{"amount":2500000,"incomePeriod":"monthly","paymentDay":1,"autoRegister":true}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/salary").andExpect(status().isOk())
            .andExpect(jsonPath("$.amount").value(2500000))
            .andExpect(jsonPath("$.incomePeriod").value("monthly"))
            .andExpect(jsonPath("$.monthlyAmount").value(2500000))
            .andExpect(jsonPath("$.paymentDay").value(1))
            .andExpect(jsonPath("$.autoRegister").value(true))
            .andExpect(jsonPath("$.startMonth").isNotEmpty())
            .andExpect(jsonPath("$.draft").doesNotHaveJsonPath());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM salary_records", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE amount=2500000", Integer.class));
    }

    @Test void skipAcceptsOnlyTheActionAndCompletedSurveyIgnoresReplay() throws Exception {
        for (String body : List.of("{\"action\":\"skip\",\"address\":null}", "{\"action\":\"save\",\"unknown\":1}",
            "{\"action\":\"save\",\"home\":{\"kind\":\"jeonse\",\"loan\":null}}")) {
            submit(body).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("설문 항목을 확인해 주세요."));
        }
        submit("null").andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
        submit("{\"action\":\"save\",\"address\":null}").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("집 주소는 문자열이어야 해요."));
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true));

        submit("{\"action\":\"skip\"}").andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        assertEquals("SKIPPED", jdbc.queryForObject("SELECT housing_survey_status FROM users", String.class));
        submit("{\"action\":\"invalid\",\"address\":\"서울 마포구\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.address").value(""));
    }

    @Test void sameContractKeepsItsLoanWhenSurveyLeavesItOut() throws Exception {
        saveHome("""
            {"kind":"jeonse","deposit":0,"rent":0,"rentDay":18,"mgmtIncluded":false,"mgmtFee":0,
             "contractFee":120000000,"loan":{"principal":90000000,"annualRate":3.25,"paymentDay":20,"startDate":"2026-01-01"}}
            """)
            .andExpect(status().isOk()).andExpect(jsonPath("$.loan.active").value(true));
        submit("{\"action\":\"save\",\"home\":{\"kind\":\"jeonse\"}}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        read("/api/me/home-info").andExpect(jsonPath("$.contract.contractFee").value(120000000))
            .andExpect(jsonPath("$.settings.rentDay").value(18))
            .andExpect(jsonPath("$.loan.active").value(true)).andExpect(jsonPath("$.loan.principal").value(90000000))
            .andExpect(jsonPath("$.loan.annualRate").value(3.25)).andExpect(jsonPath("$.loan.paymentDay").value(20))
            .andExpect(jsonPath("$.loan.startDate").value("2026-01-01"));
    }

    @Test void salaryDraftIsAcceptedOnlyByTheSurvey() throws Exception {
        String draft = "{\"amount\":2500000,\"incomePeriod\":\"monthly\"}";
        mvc.perform(put("/api/me/salary").param("timeZone", "Asia/Seoul").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(draft)).andExpect(status().isBadRequest());
        submit("{\"action\":\"save\",\"salary\":" + draft + "}").andExpect(status().isOk());
        read("/api/me/salary").andExpect(jsonPath("$.draft.amount").value(2500000))
            .andExpect(jsonPath("$.draft.incomePeriod").value("monthly"));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM salary_settings", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM incomes", Integer.class));
    }

    @Test void sameMonthlyContractKeepsUnansweredFieldsAndExactRent() throws Exception {
        var month = YearMonth.now(clock.withZone(ZoneId.of("Asia/Seoul")));
        var before = saveHome("""
            {"kind":"monthly","deposit":5000000,"rent":651234,"rentDay":18,"mgmtIncluded":false,"mgmtFee":73000,
             "contractFee":0,"moveIn":"%s","contractEnd":"%s","homeAddress":"검증용 집 주소"}
            """.formatted(month, month.plusMonths(12))).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        submit("""
            {"action":"save","home":{"kind":"monthly"}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        var after = read("/api/me/home-info").andExpect(status().isOk())
            .andExpect(jsonPath("$.settings.rent").value(65.1234))
            .andReturn().getResponse().getContentAsString();
        var saved = json.readTree(before);
        var current = json.readTree(after);
        assertEquals(saved.get("contract"), current.get("contract"));
        assertEquals(saved.get("settings"), current.get("settings"));
    }

    @Test void partialLoanDraftKeepsAnActiveLoanAndRejectsInvalidAnswers() throws Exception {
        var before = saveHome("""
            {"kind":"jeonse","deposit":0,"rent":0,"rentDay":18,"mgmtIncluded":false,"mgmtFee":45000,
             "contractFee":120000000,"loan":{"principal":90000000,"annualRate":3.25,"paymentDay":20,"startDate":"2026-01-01"}}
            """).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        for (String loan : List.of("""
            {"annualRate":"4.5"}
            """, """
            {"paymentDay":null}
            """, """
            {"startDate":"2026-02-30"}
            """)) {
            submit("""
                {"action":"save","home":{"kind":"jeonse","loan":%s}}
                """.formatted(loan)).andExpect(status().isBadRequest());
        }
        read("/api/auth/me").andExpect(jsonPath("$.firstLogin").value(true));

        submit("""
            {"action":"save","home":{"kind":"jeonse","loan":{"annualRate":4.5,"paymentDay":12}}}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.firstLogin").value(false));
        var after = read("/api/me/home-info").andExpect(status().isOk())
            .andExpect(jsonPath("$.loanDraft.annualRate").value(4.5))
            .andExpect(jsonPath("$.loanDraft.paymentDay").value(12))
            .andExpect(jsonPath("$.loanDraft.principal").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.loanDraft.startDate").doesNotHaveJsonPath())
            .andReturn().getResponse().getContentAsString();
        var saved = json.readTree(before);
        var current = json.readTree(after);
        assertEquals(saved.get("contract"), current.get("contract"));
        assertEquals(saved.get("loan"), current.get("loan"));
    }
}
