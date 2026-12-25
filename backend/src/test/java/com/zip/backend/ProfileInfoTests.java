package com.zip.backend;

import com.zip.backend.auth.AuthService;
import com.zip.backend.calendar.CalendarEventRequest;
import com.zip.backend.calendar.CalendarService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/profile-info-fixture.sql"})
class ProfileInfoTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired CalendarService calendar;

    @Test void profileBirthdayProjectsOnceAndPreservesOtherAndLinkedAnniversaries() throws Exception {
        String token = auth.socialLogin("GOOGLE", "display-birthday", "birth@example.com", "내별명").accessToken();
        long id = jdbc.queryForObject("SELECT id FROM users WHERE email='birth@example.com'", Long.class);
        var named = anniversary(id, "🎉 내별명 생일");
        var linked = anniversary(id, "내가 쓰던 이름");
        var friend = anniversary(id, "친구 생일");
        save(token, """
            {"nickname":"내별명","birth":"2000-04-04","birthdayDisplay":"lunar","birthdayEventId":"%s"}
            """.formatted(linked)).andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-04-04"))
            .andExpect(jsonPath("$.birthdayDisplay").value("lunar")).andExpect(jsonPath("$.birthdayEventId").value(linked));
        mvc.perform(get("/api/events").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].id").value(friend)).andExpect(jsonPath("$[1].source").value("PROFILE_BIRTHDAY"))
            .andExpect(jsonPath("$[1].originalDate").value("2000-02-30"));
        mvc.perform(delete("/api/events/0").header("Authorization", "Bearer " + token)).andExpect(status().is4xxClientError());
        save(token, """
            {"nickname":"내별명","birth":"2000-04-04","birthdayDisplay":"off"}
            """).andExpect(status().isOk());
        var restored = calendar.events(id, null, null).stream().map(event -> event.id()).toList();
        org.junit.jupiter.api.Assertions.assertTrue(restored.size() == 3 && restored.containsAll(java.util.List.of(named, linked, friend)));
        save(token, """
            {"nickname":"내별명","birth":"1899-01-01","birthdayDisplay":"lunar"}
            """).andExpect(status().isBadRequest());
        auth.socialLogin("GOOGLE", "other-birthday", "other@example.com", "다른사람");
        var other = anniversary(jdbc.queryForObject("SELECT id FROM users WHERE email='other@example.com'", Long.class), "다른 사람 기록");
        save(token, """
            {"nickname":"내별명","birth":"2000-04-04","birthdayDisplay":"solar","birthdayEventId":"%s"}
            """.formatted(other)).andExpect(status().isBadRequest());
    }

    private String anniversary(long userId, String title) {
        return calendar.createEvent(userId, new CalendarEventRequest.Create("2000-04-04", "", title, "", true, true, false, null,
            null, null, null, null, null)).id();
    }

    @Test void lunarBirthKeepsOriginalButDatabaseDateAndAgeBasisAreSolar() throws Exception {
        String token = auth.socialLogin("GOOGLE", "lunar-birth", "lunar-birth@example.test", "음력회원").accessToken();
        save(token, """
            {"nickname":"음력회원","birth":"2000-02-30","birthCalendar":"lunar","birthLeapMonth":false}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-30"))
            .andExpect(jsonPath("$.birthCalendar").value("lunar"));
        org.junit.jupiter.api.Assertions.assertEquals(java.sql.Date.valueOf("2000-04-04"),
            jdbc.queryForObject("SELECT birth_date FROM user_personal_info", java.sql.Date.class));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.birth").value("2000-02-30")).andExpect(jsonPath("$.birthCalendar").value("lunar"));
        save(token, """
            {"nickname":"음력회원","birth":"2026-12-01","birthCalendar":"lunar","birthLeapMonth":false}
            """).andExpect(status().isBadRequest());
        save(token, """
            {"nickname":"음력회원","birth":"2000-01-01","birthCalendar":"lunar","birthLeapMonth":true}
            """).andExpect(status().isBadRequest());
        save(token, "{\"nickname\":\"음력회원\",\"birth\":\"2000-01-01\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.birthCalendar").doesNotExist());
        org.junit.jupiter.api.Assertions.assertNull(jdbc.queryForObject("SELECT birth_original FROM user_personal_info", String.class));
    }

    @Test void readsOnlyCurrentUsersDatabaseInfo() throws Exception {
        String first = auth.socialLogin("GOOGLE", "profile-a", "first@example.com", "회원하나").accessToken();
        String second = auth.socialLogin("GOOGLE", "profile-b", "second@example.com", "회원둘").accessToken();
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE email = 'first@example.com'", Long.class);
        jdbc.update("UPDATE users SET address = ? WHERE id = ?", "검증용 등록 주소", id);
        jdbc.update("INSERT INTO housing_surveys(user_id, birth_date) VALUES (?, ?)", id, java.sql.Date.valueOf("2000-02-29"));
        mvc.perform(get("/api/me/profile-info").header("Authorization", "Bearer " + first))
            .andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-29"))
            .andExpect(jsonPath("$.nickname").value("회원하나"))
            .andExpect(jsonPath("$.address").doesNotExist())
            .andExpect(jsonPath("$.rent").doesNotExist())
            .andExpect(jsonPath("$.contractEnd").doesNotExist())
            .andExpect(jsonPath("$.email").value("first@example.com"));
        mvc.perform(get("/api/me/profile-info").param("userId", id.toString()).header("Authorization", "Bearer " + second))
            .andExpect(status().isOk()).andExpect(jsonPath("$.birth").isEmpty())
            .andExpect(jsonPath("$.email").value("second@example.com"));
    }

    @Test void unauthenticatedRequestIsRejected() throws Exception {
        mvc.perform(get("/api/me/profile-info")).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/me/profile-info").contentType("application/json").content("{}"))
            .andExpect(status().isUnauthorized());
    }

    @Test void socialProfileKeepsNullAccountFieldsInReadAndUpdateResponses() throws Exception {
        String token = auth.socialLogin("KAKAO", "profile-no-email", null, "기존이름").accessToken();
        mvc.perform(get("/api/me/profile-info").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(content().json("""
                {"username":null,"email":null,"nickname":"기존이름","birth":null}
                """, JsonCompareMode.STRICT));
        save(token, "{\"nickname\":\"새이름\",\"birth\":\"\"}")
            .andExpect(status().isOk()).andExpect(content().json("""
                {"username":null,"email":null,"nickname":"새이름","birth":null}
                """, JsonCompareMode.STRICT));
    }

    /** 닉네임 · 생일 설정이 바뀌면 일정 목록 태그도 바뀌어 옛 태그는 200, 바뀌지 않으면 304 */
    @Test void profileChangesRevalidateTheEventListTag() throws Exception {
        String token = auth.socialLogin("GOOGLE", "list-tag", "list-tag@example.com", "목록회원").accessToken();
        String before = eventTag(token, null);
        mvc.perform(patch("/api/auth/me").header("Authorization", "Bearer " + token).contentType("application/json").content("{\"nickname\":\"목록새닉\"}"))
            .andExpect(status().isOk());
        String afterNickname = eventTag(token, before);
        org.junit.jupiter.api.Assertions.assertNotEquals(before, afterNickname);
        save(token, "{\"nickname\":\"목록새닉\",\"birth\":\"1990-05-01\",\"birthCalendar\":\"solar\",\"birthdayDisplay\":\"solar\"}")
            .andExpect(status().isOk());
        String afterBirthday = eventTag(token, afterNickname);
        org.junit.jupiter.api.Assertions.assertNotEquals(afterNickname, afterBirthday);
        mvc.perform(get("/api/events").header("Authorization", "Bearer " + token).header("If-None-Match", afterBirthday))
            .andExpect(status().isNotModified());
    }

    /** 옛 태그를 보내 200 을 받고 새 태그를 돌려받는다 */
    private String eventTag(String token, String previous) throws Exception {
        var request = get("/api/events").header("Authorization", "Bearer " + token);
        if (previous != null) request.header("If-None-Match", previous);
        return mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getHeader("ETag");
    }

    private org.springframework.test.web.servlet.ResultActions save(String token, String body) throws Exception {
        return mvc.perform(patch("/api/me/profile-info").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(body));
    }

    @Test void editsPersonalInfoAndClearsBirthWithoutChangingHousingOrEmail() throws Exception {
        String token = auth.socialLogin("GOOGLE", "edit-a", "edit@example.com", "기존이름").accessToken();
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE email='edit@example.com'", Long.class);
        jdbc.update("INSERT INTO housing_surveys(user_id,birth_date) VALUES (?,?)", id, java.sql.Date.valueOf("1990-01-01"));
        save(token, "{\"nickname\":\"새이름\",\"birth\":\"2000-02-29\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-29"))
            .andExpect(jsonPath("$.nickname").value("새이름")).andExpect(jsonPath("$.email").value("edit@example.com"));
        org.junit.jupiter.api.Assertions.assertEquals(java.sql.Date.valueOf("1990-01-01"), jdbc.queryForObject("SELECT birth_date FROM housing_surveys WHERE user_id=?", java.sql.Date.class, id));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(jsonPath("$.birth").value("2000-02-29"));
        save(token, "{\"nickname\":\"새이름\",\"birth\":\"\"}").andExpect(status().isOk()).andExpect(content().json("""
            {"username":null,"email":"edit@example.com","nickname":"새이름","birth":null}
            """, JsonCompareMode.STRICT));
        mvc.perform(get("/api/me/profile-info").header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.birth").hasJsonPath()).andExpect(jsonPath("$.birth").isEmpty());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.birth").hasJsonPath()).andExpect(jsonPath("$.birth").isEmpty());
        org.junit.jupiter.api.Assertions.assertEquals(java.sql.Date.valueOf("1990-01-01"), jdbc.queryForObject("SELECT birth_date FROM housing_surveys WHERE user_id=?", java.sql.Date.class, id));
    }

    @Test void requestDistinguishesMissingNullAndEmptyFieldsWithoutPartialUpdates() throws Exception {
        String token = auth.socialLogin("GOOGLE", "profile-contract", "profile-contract@example.test", "기존이름").accessToken();
        save(token, "{\"nickname\":\"  😀😀  \",\"birth\":\"2000-02-29\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("😀😀"));
        for (String body : new String[] {"{\"nickname\":\"새이름\"}", "{\"birth\":\"\"}", "{}"}) {
            save(token, body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("이름과 생년월일만 수정할 수 있어요."));
        }
        for (String body : new String[] {
            "{\"nickname\":\"새이름\",\"birth\":null}", "{\"nickname\":null,\"birth\":\"\"}",
            "{\"nickname\":12,\"birth\":\"\"}", "{\"nickname\":\"새이름\",\"birth\":20000229}",
            "{\"nickname\":true,\"birth\":\"\"}", "{\"nickname\":\"새이름\",\"birth\":[2000,2,29]}"
        }) {
            save(token, body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("이름과 생년월일을 확인해 주세요."));
        }
        for (String body : new String[] {"[]", "null", "\"nickname\""}) {
            save(token, body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
        }
        save(token, "{\"nickname\":\"새이름\",\"birth\":\" \"}").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("생년월일은 미래가 아닌 올바른 날짜로 입력해 주세요."));
        mvc.perform(get("/api/me/profile-info").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("😀😀"))
            .andExpect(jsonPath("$.birth").value("2000-02-29"));
    }

    @Test void rejectsIdentityFieldsAndInvalidBirthWithoutChangingName() throws Exception {
        String token = auth.socialLogin("GOOGLE", "invalid-a", "invalid@example.com", "기존이름").accessToken();
        for (String body : new String[] {
            "{\"nickname\":\"새이름\",\"birth\":\"2001-02-29\"}",
            "{\"nickname\":\"새이름\",\"birth\":\"9999-01-01\"}",
            "{\"nickname\":\"가\",\"birth\":\"\"}",
            "{\"nickname\":\"새이름\",\"birth\":\"\",\"email\":\"changed@example.com\"}",
            "{\"nickname\":\"새이름\",\"birth\":\"\",\"username\":\"changed\"}",
            "{\"nickname\":\"새이름\",\"birth\":\"\",\"userId\":\"2\"}"
        }) save(token, body).andExpect(status().isBadRequest());
        mvc.perform(get("/api/me/profile-info").header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.nickname").value("기존이름")).andExpect(jsonPath("$.email").value("invalid@example.com"));
    }
}
