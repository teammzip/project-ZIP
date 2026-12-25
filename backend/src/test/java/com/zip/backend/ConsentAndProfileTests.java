package com.zip.backend;

import com.zip.backend.auth.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** PATCH /api/auth/me: a social user's first consent, and plain nickname changes. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class ConsentAndProfileTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;

    private static final String CONSENT = """
        {"address":"서울 마포구 합정동","agreeTerms":true,"agreePrivacy":true,"agreePolicy":true,"ageOver14":true,"termsVersion":"%s"}""";

    private String socialToken() { return auth.socialLogin("GOOGLE", "sub-1", "a@gmail.com", "김지기").accessToken(); }

    private org.springframework.test.web.servlet.ResultActions updateMe(String token, String body) throws Exception {
        return mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/auth/me").header("Authorization", "Bearer " + token).contentType("application/json").content(body));
    }

    @Test void socialMemberWithoutLoginIdKeepsOptionalFieldsAndDefaults() throws Exception {
        String token = auth.socialLogin("KAKAO", "no-email", null, "김지기").accessToken();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk())
            .andExpect(jsonPath("$.username").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.email").value("")).andExpect(jsonPath("$.address").value(""))
            .andExpect(jsonPath("$.provider").value("kakao"))
            .andExpect(jsonPath("$.agreedAt").value(org.hamcrest.Matchers.nullValue()))
            .andExpect(jsonPath("$.region").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test void firstConsentSavesAddressAgreementsAndAge() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk())
            .andExpect(jsonPath("$.agreedAt").isString()).andExpect(jsonPath("$.address").value("서울 마포구 합정동"));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
        assertNotNull(jdbc.queryForObject("SELECT age_confirmed_at FROM users", java.sql.Timestamp.class));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.agreedAt").isString());
    }

    @Test void consentCanOnlyBeGivenOnce() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk());
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isBadRequest());
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
    }

    @Test void outdatedFutureOrMissingVersionIsRejectedAndNothingIsSaved() throws Exception {
        String token = socialToken();
        for (String version : new String[] {"2020-01-01", "2099-01-01", ""}) {
            updateMe(token, CONSENT.formatted(version)).andExpect(status().isBadRequest());
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
        assertNull(jdbc.queryForObject("SELECT address FROM users", String.class));
    }

    @Test void everyAgreementIsRequired() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18").replace("\"agreePolicy\":true", "\"agreePolicy\":false")).andExpect(status().isBadRequest());
        updateMe(token, CONSENT.formatted("2026-10-18").replace("\"ageOver14\":true", "\"ageOver14\":null")).andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
    }

    /** 주소는 가입 뒤 주거 설문에서 받으므로 첫 동의에서는 없어도 돼요 (동네는 비어 있음) */
    @Test void firstConsentWithoutAddress() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18").replace("\"address\":\"서울 마포구 합정동\",", "")).andExpect(status().isOk())
            .andExpect(jsonPath("$.agreedAt").isString()).andExpect(jsonPath("$.address").value(""));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
        assertEquals(null, jdbc.queryForObject("SELECT region_id FROM users", Long.class));
    }

    @Test void nicknameChangeNeedsNoConsentAndIsValidated() throws Exception {
        String token = socialToken();
        updateMe(token, "{\"nickname\":\"새닉네임\"}").andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("새닉네임"));
        updateMe(token, "{\"nickname\":\"가\"}").andExpect(status().isBadRequest());
        updateMe(token, "{\"nickname\":\"열두글자를넘기는아주긴닉네임\"}").andExpect(status().isBadRequest());
        updateMe(token, "{}").andExpect(status().isBadRequest());
        assertEquals("새닉네임", jdbc.queryForObject("SELECT nickname FROM users", String.class));
    }

    /** 로그인 방식과 상관없이 프로필 편집(PATCH /api/auth/me)으로 닉네임을 바꿀 수 있어요. 이모지는 한 글자로 셈 */
    @Test void everyLoginProviderCanChangeNicknameWithEmojiCountedAsOneCharacter() throws Exception {
        String[][] providers = {{"KAKAO", "kakao-1"}, {"NAVER", "naver-1"}, {"GOOGLE", "google-1"}};
        for (String[] p : providers) {
            String token = auth.socialLogin(p[0], p[1], p[1] + "@example.test", "소셜사용자").accessToken();
            updateMe(token, "{\"nickname\":\"" + p[0].toLowerCase() + "닉\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.nickname").value(p[0].toLowerCase() + "닉"));
        }
        String token = socialToken();
        // 이모지 하나는 예전 검사(String.length)로는 2자라 통과했지만 실제로는 1자 → 이제 막힘. 두 개면 2자라 됨
        // (12자 경계는 테스트 DB(H2)가 VARCHAR 를 UTF-16 단위로 세서 여기서는 확인 못 함 — 운영 MySQL 은 글자 단위)
        updateMe(token, "{\"nickname\":\"🏠\"}").andExpect(status().isBadRequest());
        updateMe(token, "{\"nickname\":\"🏠🏠\"}").andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("🏠🏠"));
    }

    @Test void requiresLogin() throws Exception {
        mvc.perform(patch("/api/auth/me").contentType("application/json").content("{\"nickname\":\"새닉네임\"}"))
            .andExpect(status().isUnauthorized());
    }

    @Test void malformedConsentCannotPartiallySave() throws Exception {
        String token = socialToken();
        String valid = CONSENT.formatted("2026-10-18");
        for (String body : java.util.List.of(
            valid.replace("\"agreeTerms\":true", "\"agreeTerms\":\"true\""),
            valid.replace("서울 마포구 합정동", "가".repeat(201)),
            valid.replace("\"address\":", "\"role\":\"ADMIN\",\"address\":"),
            valid.replace("\"address\":", "\"bio\":\"소개\",\"address\":"))) {
            updateMe(token, body).andExpect(status().isBadRequest());
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
        assertNull(jdbc.queryForObject("SELECT address FROM users", String.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_profiles", Integer.class));
    }

    @Test void consentAndProfileUpdatesWorkSequentiallyAndRevokedSessionIsRejected() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk());
        updateMe(token, "{\"bio\":\"소개\",\"avatarEmoji\":\"🐻\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.bio").value("소개"))
            .andExpect(jsonPath("$.agreedAt").isString());
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
            .andExpect(status().isNoContent());
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isUnauthorized());
    }

    @Test void consentedUserCanChangeAddressAlone() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk());
        // e.g. after neighborhood verification: only the address is sent
        updateMe(token, "{\"address\":\"서울시 용산구 이태원동\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.address").value("서울시 용산구 이태원동")).andExpect(jsonPath("$.agreedAt").isString());
        assertEquals("서울시 용산구 이태원동", jdbc.queryForObject("SELECT address FROM users", String.class));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
    }

    @Test void addressAloneIsRejectedBeforeConsentOrWhenInvalid() throws Exception {
        String token = socialToken();
        updateMe(token, "{\"address\":\"서울 마포구\"}").andExpect(status().isBadRequest());
        assertNull(jdbc.queryForObject("SELECT address FROM users", String.class));
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk());
        updateMe(token, "{\"address\":\"  \"}").andExpect(status().isBadRequest());
        updateMe(token, "{\"address\":\"" + "가".repeat(201) + "\"}").andExpect(status().isBadRequest());
        assertEquals("서울 마포구 합정동", jdbc.queryForObject("SELECT address FROM users", String.class));
    }

    @Test void addressAndNicknameCanChangeTogether() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk());
        updateMe(token, "{\"address\":\"서울 서대문구\",\"nickname\":\"새닉네임\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.address").value("서울 서대문구")).andExpect(jsonPath("$.nickname").value("새닉네임"));
    }

    @Test void firstConsentAcceptsNicknameAndNullAddressAndLaterNullsPreserveAddress() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18").replace(
            "\"address\":\"서울 마포구 합정동\"", "\"address\":null,\"nickname\":\"처음별명\""))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("처음별명"))
            .andExpect(jsonPath("$.address").value(""));
        updateMe(token, "{\"address\":\"서울 마포구 합정동\",\"termsVersion\":null}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.address").value("서울 마포구 합정동"));
        updateMe(token, "{\"nickname\":\"바꾼별명\",\"address\":null,\"agreeTerms\":null}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("바꾼별명"))
            .andExpect(jsonPath("$.address").value("서울 마포구 합정동"));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
    }

    @Test void wrongJsonShapeOrMixedFieldsReturnsTheExistingErrors() throws Exception {
        String token = socialToken();
        for (String body : java.util.List.of("null", "[]", "\"문자열\"", "{")) {
            updateMe(token, body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
        }
        updateMe(token, "{\"address\":\"서울 마포구\",\"bio\":null}").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("알 수 없는 항목이 있어요."));
        updateMe(token, "{\"agreeTerms\":\"true\"}").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("agreeTerms는 true/false여야 해요."));
        updateMe(token, "{\"bio\":12}").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("bio는 문자열이어야 해요."));
        assertNull(jdbc.queryForObject("SELECT address FROM users", String.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_term_agreements", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_profiles", Integer.class));
    }

    @Test void addressSetsRegionFromItsDistrictAndResetsVerificationWhenItChanges() throws Exception {
        String token = socialToken();
        updateMe(token, CONSENT.formatted("2026-10-18")).andExpect(status().isOk())
            .andExpect(jsonPath("$.region.id").value("2")).andExpect(jsonPath("$.region.name").value("마포구"));
        jdbc.update("UPDATE users SET region_verified_at = CURRENT_TIMESTAMP");
        // same district, different street: verification is kept
        updateMe(token, "{\"address\":\"서울특별시 마포구 망원동\"}").andExpect(status().isOk()).andExpect(jsonPath("$.region.id").value("2"));
        assertNotNull(jdbc.queryForObject("SELECT region_verified_at FROM users", java.sql.Timestamp.class));
        updateMe(token, "{\"address\":\"서울시 용산구 이태원동\"}").andExpect(status().isOk()).andExpect(jsonPath("$.region.id").value("3"));
        assertNull(jdbc.queryForObject("SELECT region_verified_at FROM users", java.sql.Timestamp.class));
        // no known district → no region
        updateMe(token, "{\"address\":\"서울 서대문구\"}").andExpect(status().isOk()).andExpect(jsonPath("$.region").isEmpty());
        assertNull(jdbc.queryForObject("SELECT region_id FROM users", Long.class));
    }
}
