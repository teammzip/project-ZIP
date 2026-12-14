package com.zip.backend;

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
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** 알림 받기 설정(PATCH /api/me/settings/notifications)과 내 집 정보의 설정 읽기 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/home-info-fixture.sql"})
class SettingsIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired ObjectMapper json;

    @BeforeEach void seed() {
        String hash = passwords.encode("abcd123!");
        jdbc.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (1, 'tester01', ?, '회원하나'), (2, 'tester02', ?, '회원둘')", hash, hash);
    }

    private String login(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content(json.writeValueAsString(Map.of("loginId", id, "password", "abcd123!"))))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(response, "$.accessToken");
    }

    private org.springframework.test.web.servlet.ResultActions homeInfo(String token) throws Exception {
        return mvc.perform(get("/api/me/home-info").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    }

    private org.springframework.test.web.servlet.ResultActions patchNotifications(String token, String body) throws Exception {
        return mvc.perform(patch("/api/me/settings/notifications").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(body));
    }

    @Test void defaultsAreReadThroughHomeInfo() throws Exception {
        homeInfo(login("tester01"))
            .andExpect(jsonPath("$.settings.rent").value(0)).andExpect(jsonPath("$.settings.rentDay").value(15))
            .andExpect(jsonPath("$.settings.notiOn").value(true)).andExpect(jsonPath("$.settings.homeAddress").value(""))
            .andExpect(jsonPath("$.settings.notiTypes.moderation").value(true));
    }

    /** KAN-503: 화면에서 쓰지 않던 범용 GET·PUT /api/me/settings는 2026-12-14에 없앴어요 */
    @Test void removedGenericSettingsEndpointsDoNotReadOrWrite() throws Exception {
        String token = login("tester01");
        int read = mvc.perform(get("/api/me/settings").header("Authorization", "Bearer " + token))
            .andReturn().getResponse().getStatus();
        int write = mvc.perform(put("/api/me/settings").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("{\"rent\":55,\"rentDay\":15,\"moveIn\":\"\",\"contractEnd\":\"\",\"notiOn\":false}"))
            .andReturn().getResponse().getStatus();
        assertTrue(read >= 400 && read < 500, "GET status " + read);
        assertTrue(write >= 400 && write < 500, "PUT status " + write);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_settings", Integer.class));
    }

    @Test void notificationPreferenceCreatesDefaultSettingsAndIsIsolatedByMember() throws Exception {
        String token = login("tester01");
        patchNotifications(token, "{\"notiOn\":false}").andExpect(status().isOk())
            .andExpect(content().json("{\"notiOn\":false,\"notiTypes\":{\"event\":true,\"rent\":true,\"comment\":true,\"notice\":true,\"support\":true,\"moderation\":true}}", org.springframework.test.json.JsonCompareMode.STRICT));
        homeInfo(token).andExpect(jsonPath("$.settings.notiOn").value(false))
            .andExpect(jsonPath("$.settings.rent").value(0)).andExpect(jsonPath("$.settings.rentDay").value(15));
        homeInfo(login("tester02")).andExpect(jsonPath("$.settings.notiOn").value(true));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM user_settings", Integer.class));
    }

    @Test void notificationPreferenceUpdatesOnlyItsOwnColumn() throws Exception {
        String token = login("tester01");
        jdbc.update("""
            INSERT INTO user_settings (user_id, rent_amount, rent_day, move_in_ym, contract_end_ym, noti_on, home_address,
                region_name, region_source, region_lat, region_lon, home_memo_ids, map_keywords, ledger_category_settings)
            VALUES (1, 55.0001, 21, '2026-01', '2027-01', FALSE, '상세주소', '서울 마포구', 'VERIFIED', 37.5, 126.9,
                '["1"]', '["카페"]', '{"custom":[]}')
            """);
        jdbc.update("UPDATE users SET region_id = 2, region_verified_at = CURRENT_TIMESTAMP WHERE id = 1");
        var before = jdbc.queryForMap("SELECT * FROM user_settings WHERE user_id = 1");
        var verification = jdbc.queryForMap("SELECT region_id, region_verified_at FROM users WHERE id = 1");

        for (int attempt = 0; attempt < 2; attempt++) {
            patchNotifications(token, "{\"notiOn\":true}").andExpect(status().isOk())
                .andExpect(jsonPath("$.notiOn").value(true));
        }

        before.put("noti_on", true);
        assertEquals(before, jdbc.queryForMap("SELECT * FROM user_settings WHERE user_id = 1"));
        assertEquals(verification, jdbc.queryForMap("SELECT region_id, region_verified_at FROM users WHERE id = 1"));
    }

    /** 알림 종류별 받기 (V12): 보낸 종류만 바꾸고, 전체 스위치와 따로 저장돼요 */
    @Test void notificationTypesSaveOnlyTheGivenKinds() throws Exception {
        String token = login("tester01");
        homeInfo(token).andExpect(jsonPath("$.settings.notiTypes.event").value(true))
            .andExpect(jsonPath("$.settings.notiTypes.moderation").value(true));
        patchNotifications(token, "{\"notiTypes\":{\"comment\":false,\"notice\":false}}").andExpect(status().isOk())
            .andExpect(jsonPath("$.notiOn").value(true))
            .andExpect(jsonPath("$.notiTypes.comment").value(false)).andExpect(jsonPath("$.notiTypes.notice").value(false))
            .andExpect(jsonPath("$.notiTypes.event").value(true)).andExpect(jsonPath("$.notiTypes.rent").value(true));
        patchNotifications(token, "{\"notiOn\":false,\"notiTypes\":{\"comment\":true}}").andExpect(status().isOk())
            .andExpect(jsonPath("$.notiOn").value(false)).andExpect(jsonPath("$.notiTypes.comment").value(true))
            .andExpect(jsonPath("$.notiTypes.notice").value(false));
        homeInfo(token).andExpect(jsonPath("$.settings.notiOn").value(false))
            .andExpect(jsonPath("$.settings.notiTypes.notice").value(false));
        // 다른 회원은 그대로 모두 켜짐
        homeInfo(login("tester02")).andExpect(jsonPath("$.settings.notiTypes.notice").value(true));
        for (String input : java.util.List.of("{\"notiTypes\":{}}", "{\"notiTypes\":{\"trash\":false}}", "{\"notiTypes\":{\"event\":\"false\"}}",
                "{\"notiTypes\":{\"event\":null}}", "{\"notiTypes\":[]}", "{\"notiTypes\":true}")) {
            patchNotifications(token, input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
        }
    }

    @Test void invalidNotificationsPayloadAndInactiveSessionsDoNotSave() throws Exception {
        String token = login("tester01");
        for (String input : java.util.List.of("{}", "{\"notiOn\":null}", "{\"notiOn\":\"false\"}", "{\"notiOn\":0}",
                "{\"notiOn\":false,\"rent\":0}", "{\"notiOn\":false,\"userId\":2}", "[]")) {
            patchNotifications(token, input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").isString());
        }
        mvc.perform(patch("/api/me/settings/notifications").contentType("application/json").content("{\"notiOn\":false}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        patchNotifications(token, "{\"notiOn\":false}").andExpect(status().isUnauthorized());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM user_settings", Integer.class));
    }

    @Test void invalidCombinedNotificationPatchPreservesBothSettings() throws Exception {
        String token = login("tester01");
        patchNotifications(token, """
            {"notiOn":true,"notiTypes":{"comment":false}}
            """).andExpect(status().isOk());
        var before = jdbc.queryForMap("SELECT * FROM user_settings WHERE user_id = 1");

        patchNotifications(token, """
            {"notiOn":false,"notiTypes":{"notice":false,"comment":null}}
            """).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("알림 종류마다 true 또는 false만 보내 주세요."));
        patchNotifications(token, "{\"notiOn\":false,\"notiTypes\":null}")
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("notiTypes에 바꿀 알림 종류를 보내 주세요."));
        patchNotifications(token, "null").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));

        assertEquals(before, jdbc.queryForMap("SELECT * FROM user_settings WHERE user_id = 1"));
    }
}
