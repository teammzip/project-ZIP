package com.zip.backend.calendar;

import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 일정 · 카테고리 · 항목 버튼: 기본값 만들기, 일정 만들기 · 고치기 · 완료 · 지우기, 카테고리 이름 바꾸기 · 지우기(미분류로), 내 것만 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class CalendarIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    String me, other;

    @Test void onlyBirthdayAnniversariesCanSetLunarDatesAndTheirKindSurvivesEdits() throws Exception {
        String id = create(me, """
            {"title":"양력 생일","date":"2000-04-04","anniv":true,"birthday":true,"yearly":true}
            """);
        call(me, get("/api/events"), null).andExpect(jsonPath("$[0].birthday").value(true));
        call(me, patch("/api/events/" + id), "{\"title\":\"생일 수정\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.birthday").value(true));
        call(me, patch("/api/events/" + id), """
            {"calendarType":"lunar","originalDate":"2000-02-30"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.date").value("2000-04-04"));
        call(me, patch("/api/events/" + id), "{\"birthday\":false}").andExpect(status().isBadRequest());
        call(me, patch("/api/events/" + id), """
            {"birthday":false,"calendarType":"solar","date":"2026-12-11"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.birthday").doesNotExist())
            .andExpect(jsonPath("$.calendarType").doesNotExist()).andExpect(jsonPath("$.originalDate").doesNotExist());
        call(me, post("/api/events"), """
            {"title":"입주 기념일","date":"2000-04-04","anniv":true,"birthday":false,
             "calendarType":"lunar","originalDate":"2000-02-30"}
            """).andExpect(status().isBadRequest());
        call(me, post("/api/events"), """
            {"title":"일반 일정","date":"2026-12-11","birthday":true}
            """).andExpect(status().isBadRequest());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM events WHERE is_birthday=TRUE", Integer.class));
    }

    @Test void v19LunarAnniversaryKeepsItsDateAndKindUntilExplicitlyClassified() throws Exception {
        jdbc.update("""
            INSERT INTO events(id,user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date,leap_month,calendar_fallback)
            VALUES (501,1,'음력 입주 기념일','2023-03-22',TRUE,TRUE,'lunar','2023-02-01',TRUE,'solar')
            """);
        call(me, get("/api/events"), null).andExpect(jsonPath("$[0].birthday").doesNotExist())
            .andExpect(jsonPath("$[0].originalDate").value("2023-02-01"));
        call(me, patch("/api/events/501"), """
            {"title":"이사 기념일","date":"2023-03-22","anniv":true,"birthday":false,"yearly":true,
             "calendarType":"lunar","originalDate":"2023-02-01","leapMonth":true,"calendarFallback":"solar"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("이사 기념일"))
            .andExpect(jsonPath("$.birthday").doesNotExist()).andExpect(jsonPath("$.calendarType").value("lunar"))
            .andExpect(jsonPath("$.originalDate").value("2023-02-01")).andExpect(jsonPath("$.leapMonth").value(true))
            .andExpect(jsonPath("$.calendarFallback").value("solar")).andExpect(jsonPath("$.yearly").value(true));
        call(me, patch("/api/events/501"), "{\"originalDate\":\"2023-02-02\"}").andExpect(status().isBadRequest());
        call(me, patch("/api/events/501"), "{\"date\":\"2023-03-23\"}").andExpect(status().isBadRequest());
        call(me, patch("/api/events/501"), "{\"calendarFallback\":\"lastDay\"}").andExpect(status().isBadRequest());
        call(other, patch("/api/events/501"), "{\"birthday\":true}").andExpect(status().isNotFound());
        call(me, patch("/api/events/501"), "{\"birthday\":true}").andExpect(status().isOk())
            .andExpect(jsonPath("$.birthday").value(true)).andExpect(jsonPath("$.date").value("2023-03-22"));
    }

    @Test void lunarAnniversaryRoundTripsAndPartialEditsPreserveOriginal() throws Exception {
        var response = call(me, post("/api/events"), """
            {"title":"음력 생일","date":"2000-04-04","anniv":true,"birthday":true,"yearly":true,
             "calendarType":"lunar","originalDate":"2000-02-30","leapMonth":false,"calendarFallback":"lastDay"}
            """).andExpect(status().isCreated()).andExpect(jsonPath("$.originalDate").value("2000-02-30"))
            .andExpect(jsonPath("$.date").value("2000-04-04")).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(response, "$.id");
        call(me, patch("/api/events/" + id), "{\"title\":\"수정한 생일\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.calendarType").value("lunar"))
            .andExpect(jsonPath("$.originalDate").value("2000-02-30"));
        call(me, get("/api/events").param("from", "2026-04-01").param("to", "2026-04-30"), null)
            .andExpect(jsonPath("$[0].calendarFallback").value("lastDay"));
        assertEquals(java.sql.Date.valueOf("2000-04-04"), jdbc.queryForObject("SELECT event_date FROM events WHERE id=?", java.sql.Date.class, id));
        call(other, patch("/api/events/" + id), "{\"title\":\"다른 회원\"}").andExpect(status().isNotFound());
        call(me, patch("/api/events/" + id), "{\"leapMonth\":true}").andExpect(status().isBadRequest());
        call(me, patch("/api/events/" + id), "{\"anniv\":false,\"yearly\":false}").andExpect(status().isBadRequest());
        call(me, patch("/api/events/" + id), "{\"calendarType\":\"solar\",\"leapMonth\":false,\"date\":\"2000-01-01\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.calendarType").doesNotExist());
        assertEquals(null, jdbc.queryForObject("SELECT original_date FROM events WHERE id=?", String.class, id));
    }

    @BeforeEach void seed() throws Exception {
        String hash = passwords.encode("abcd123!");
        jdbc.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (1, 'mapo01', ?, '마포주민'), (2, 'yongsan1', ?, '용산주민')", hash, hash);
        me = login("mapo01");
        other = login("yongsan1");
    }

    private String login(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private String create(String token, String body) throws Exception {
        return JsonPath.read(call(token, post("/api/events"), body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    @Test void defaultsAreCreatedOnceWithUncategorizedLast() throws Exception {
        call(me, get("/api/event-categories"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(6))
            .andExpect(jsonPath("$[0]", aMapWithSize(6))).andExpect(jsonPath("$[0].id").isString()).andExpect(jsonPath("$[0].color").value(nullValue()))
            .andExpect(jsonPath("$[0].name").value("집 관리")).andExpect(jsonPath("$[0].ico").value("🏠"))
            .andExpect(jsonPath("$[0].system").value(false))
            .andExpect(jsonPath("$[0].items.length()").value(6)).andExpect(jsonPath("$[0].items[0]").value("에어컨 필터 청소"))
            .andExpect(jsonPath("$[5].name").value("미분류")).andExpect(jsonPath("$[5].system").value(true)).andExpect(jsonPath("$[5].items.length()").value(0));
        call(me, get("/api/event-categories"), null).andExpect(jsonPath("$.length()").value(6));
        assertEquals(30, jdbc.queryForObject("SELECT COUNT(*) FROM event_presets WHERE user_id = 1 AND is_custom = FALSE", Integer.class));
        call(me, get("/api/event-presets"), null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test void categoryAndPresetListsKeepTheirOwnItemsInStoredOrder() throws Exception {
        call(me, post("/api/event-presets"), "{\"title\":\"먼저 만든 항목\",\"category\":\"청소·빨래\"}").andExpect(status().isCreated());
        call(me, post("/api/event-presets"), "{\"title\":\"환기하기\",\"category\":\"집 관리\"}").andExpect(status().isCreated());
        call(me, post("/api/event-presets"), "{\"title\":\"창문 닦기\",\"category\":\"집 관리\"}").andExpect(status().isCreated());
        call(other, post("/api/event-presets"), "{\"title\":\"다른 회원의 항목\",\"category\":\"집 관리\"}").andExpect(status().isCreated());
        jdbc.update("UPDATE event_presets SET sort_order = 2 WHERE user_id = 1 AND title = '에어컨 필터 청소'");
        jdbc.update("UPDATE event_presets SET sort_order = 0 WHERE user_id = 1 AND title = '창문 닦기'");

        var existingDefault = jdbc.queryForObject("SELECT id FROM event_presets WHERE user_id = 1 AND title = '배수구 청소'", Long.class);
        call(me, post("/api/event-presets"), "{\"title\":\"배수구 청소\",\"category\":\"집 관리\"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(existingDefault.toString()));

        call(me, get("/api/event-categories"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].items", contains("배수구 청소", "에어컨 필터 청소", "전구 교체", "소모품 재고 확인", "생필품 주문", "곰팡이 점검")))
            .andExpect(jsonPath("$[1].items.length()").value(6))
            .andExpect(jsonPath("$[-1].items.length()").value(0));
        call(me, get("/api/event-presets"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[*].title", contains("창문 닦기", "환기하기", "먼저 만든 항목")));
        call(other, get("/api/event-presets"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[*].title", contains("다른 회원의 항목")));
    }

    @Test void eventsCreateUpdateDoneAndDelete() throws Exception {
        String id = create(me, "{\"date\":\"2026-11-24\",\"time\":\"18:00\",\"title\":\"  택배 반품  \",\"category\":\"연락·행정\"}");
        call(me, get("/api/events"), null).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].title").value("택배 반품")).andExpect(jsonPath("$[0].time").value("18:00"))
            .andExpect(jsonPath("$[0].category").value("연락·행정")).andExpect(jsonPath("$[0].done").value(false))
            .andExpect(jsonPath("$[0].source").value("USER")).andExpect(jsonPath("$[0].anniv").value(false));

        // 보낸 칸만: 종일로 · 분류 없음으로
        call(me, patch("/api/events/{id}", id), "{\"time\":\"\",\"category\":\"\"}").andExpect(status().isOk())
            .andExpect(jsonPath("$.time").value("")).andExpect(jsonPath("$.category").isEmpty()).andExpect(jsonPath("$.title").value("택배 반품"));
        // 완료 표시는 화면이 쓰는 일반 수정으로 (예전 PATCH /api/events/{id}/done 은 2026-11-28 에 지움)
        call(me, patch("/api/events/{id}", id), "{\"done\":true}").andExpect(jsonPath("$.done").value(true)).andExpect(jsonPath("$.title").value("택배 반품"));
        assertNotNull(jdbc.queryForObject("SELECT done_at FROM events WHERE id = ?", java.sql.Timestamp.class, Long.parseLong(id)));
        call(me, patch("/api/events/{id}", id), "{\"done\":false}").andExpect(jsonPath("$.done").value(false));
        assertEquals(null, jdbc.queryForObject("SELECT done_at FROM events WHERE id = ?", java.sql.Timestamp.class, Long.parseLong(id)));

        // 기간 (다른 달 일정은 빠짐)
        create(me, "{\"date\":\"2026-12-30\",\"title\":\"연말 정리\"}");
        call(me, get("/api/events").param("from", "2026-11-01").param("to", "2026-11-30"), null).andExpect(jsonPath("$.length()").value(1));

        // 남의 일정
        call(other, get("/api/events"), null).andExpect(jsonPath("$.length()").value(0));
        call(other, patch("/api/events/{id}", id), "{\"title\":\"가로채기\"}").andExpect(status().isNotFound());
        call(other, delete("/api/events/{id}", id), null).andExpect(status().isNotFound());
        call(me, delete("/api/events/{id}", id), null).andExpect(status().isNoContent());
        call(me, delete("/api/events/{id}", id), null).andExpect(status().isNotFound());
        call(null, get("/api/events"), null).andExpect(status().isUnauthorized());
    }

    @Test void eventListRevalidatesPerMemberAndDateRange() throws Exception {
        String empty = eventListTag(null);
        call(other, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, empty), null)
            .andExpect(status().isOk()).andExpect(content().json("[]"));
        call(null, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, empty), null)
            .andExpect(status().isUnauthorized());
        call(me, get("/api/events").param("from", "2026-11-01").header(HttpHeaders.IF_NONE_MATCH, empty), null)
            .andExpect(status().isBadRequest());

        create(me, "{\"date\":\"2024-02-29\",\"title\":\"🎉 생일\",\"anniv\":true,\"yearly\":true}");
        String all = eventListTag(empty);
        var range = call(me, get("/api/events").param("from", "2026-11-01").param("to", "2026-11-30")
            .header(HttpHeaders.IF_NONE_MATCH, all), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].title").value("🎉 생일")).andReturn().getResponse();
        String scoped = range.getHeader(HttpHeaders.ETAG);
        assertNotNull(scoped);
        assertNotEquals(all, scoped);
        call(me, get("/api/events").param("from", "2026-11-01").param("to", "2026-11-30")
            .header(HttpHeaders.IF_NONE_MATCH, scoped), null).andExpect(status().isNotModified())
            .andExpect(header().string(HttpHeaders.ETAG, scoped)).andExpect(content().bytes(new byte[0]));
    }

    @Test void unchangedEventListHasNoBodyAndChangesCoverEventsAndCategories() throws Exception {
        String empty = eventListTag(null);
        String id = create(me, "{\"title\":\"택배 반품\",\"date\":\"2026-11-24\",\"category\":\"집 관리\"}");
        String created = eventListTag(empty);
        assertNotEquals(empty, created);
        call(me, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, "\"older\", " + created), null)
            .andExpect(status().isNotModified()).andExpect(content().bytes(new byte[0]))
            .andExpect(header().string(HttpHeaders.ETAG, created)).andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"));

        call(me, patch("/api/events/{id}", id), "{\"title\":\"택배 찾기\",\"done\":true}").andExpect(status().isOk());
        String updated = eventListTag(created);
        assertNotEquals(created, updated);
        long categoryId = jdbc.queryForObject("SELECT id FROM event_categories WHERE user_id=1 AND name='집 관리'", Long.class);
        call(me, patch("/api/event-categories/{id}", categoryId), "{\"name\":\"정리\"}").andExpect(status().isNoContent());
        String renamed = eventListTag(updated);
        assertNotEquals(updated, renamed);
        call(me, delete("/api/event-categories/{id}", categoryId), null).andExpect(status().isNoContent());
        String uncategorized = eventListTag(renamed);
        assertNotEquals(renamed, uncategorized);
        call(me, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, renamed), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].title").value("택배 찾기")).andExpect(jsonPath("$[0].done").value(true))
            .andExpect(jsonPath("$[0].category").value("미분류"));
        call(me, delete("/api/events/{id}", id), null).andExpect(status().isNoContent());
        // 본문은 빈 목록으로 같아도 변경 값이 새로 바뀌므로 태그는 옛 값과 다르다
        String restored = eventListTag(uncategorized);
        assertNotEquals(uncategorized, restored);
        assertNotEquals(created, restored);
    }

    private String eventListTag(String previous) throws Exception {
        var request = get("/api/events");
        if (previous != null) request.header(HttpHeaders.IF_NONE_MATCH, previous);
        var response = call(me, request, null).andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith("application/json"))
            .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
            .andReturn().getResponse();
        String tag = response.getHeader(HttpHeaders.ETAG);
        assertNotNull(tag);
        return tag;
    }

    @Test void anniversariesHaveNoTimeCategoryOrDone() throws Exception {
        String id = create(me, "{\"date\":\"2024-02-29\",\"time\":\"10:00\",\"title\":\"🎉 생일\",\"category\":\"집 관리\",\"anniv\":true,\"yearly\":true,\"done\":true}");
        call(me, get("/api/events").param("from", "2026-02-01").param("to", "2026-02-28"), null)
            .andExpect(jsonPath("$.length()").value(1)) // 매년 반복은 기간과 상관없이
            .andExpect(jsonPath("$[0].time").value("")).andExpect(jsonPath("$[0].category").isEmpty())
            .andExpect(jsonPath("$[0].done").value(false)).andExpect(jsonPath("$[0].yearly").value(true));
        call(me, patch("/api/events/{id}", id), "{\"anniv\":false}").andExpect(status().isBadRequest()); // 반복은 기념일만
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"반복\",\"yearly\":true}").andExpect(status().isBadRequest());
    }

    @Test void createUpdateAndListShareTheEventResponseContract() throws Exception {
        var created = call(me, post("/api/events"), """
            {"date":"2026-11-24","time":"08:05","title":"월세 납부일","category":"집 관리","done":true,"source":"RENT"}
            """).andExpect(status().isCreated());
        String id = JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.id");
        created.andExpect(content().json("""
            {"id":"%s","date":"2026-11-24","time":"08:05","title":"월세 납부일","category":"집 관리",
             "done":true,"source":"RENT","anniv":false,"yearly":false}
            """.formatted(id), JsonCompareMode.STRICT));

        String recurringEvent = """
            {"id":"%s","date":"2026-11-24","time":"","title":"월세 납부일","category":null,
             "done":false,"source":"RENT","anniv":true,"yearly":true}
            """.formatted(id);
        call(me, patch("/api/events/{id}", id), """
            {"anniv":true,"yearly":true}
            """).andExpect(status().isOk()).andExpect(content().json(recurringEvent, JsonCompareMode.STRICT));

        String expectedList = "[" + recurringEvent + "]";
        call(me, get("/api/events"), null).andExpect(status().isOk())
            .andExpect(content().json(expectedList, JsonCompareMode.STRICT));
    }

    @Test void inputIsChecked() throws Exception {
        call(me, post("/api/events"), "{\"title\":\"날짜 없음\"}").andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-02-30\",\"title\":\"없는 날\"}").andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"시간\",\"time\":\"25:00\"}").andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"" + "가".repeat(61) + "\"}").andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"없는 분류\",\"category\":\"우주\"}").andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"출처\",\"source\":\"AI\"}").andExpect(status().isBadRequest());
        call(me, get("/api/events").param("from", "2026-01-01").param("to", "2027-12-31"), null).andExpect(status().isBadRequest());
        call(me, post("/api/events"), "{\"date\":\"2026-11-24\",\"title\":\"월세 납부일\",\"source\":\"RENT\"}").andExpect(status().isCreated())
            .andExpect(jsonPath("$.source").value("RENT"));
    }

    @Test void createRequiresDateAndTitleWhileUpdateKeepsOmittedAndNullFields() throws Exception {
        for (String body : List.of("null", "{}", "{\"date\":null,\"title\":\"일정\"}", "{\"date\":\"2026-11-24\",\"title\":null}")) {
            call(me, post("/api/events"), body).andExpect(status().isBadRequest());
        }
        String id = create(me, """
            {"date":"2026-11-24","time":"08:05","title":"월세 납부일","category":"집 관리","done":true,"source":"RENT"}
            """);
        call(me, patch("/api/events/{id}", id), "null").andExpect(status().isBadRequest());
        call(me, patch("/api/events/{id}", id), "{}").andExpect(status().isOk());
        call(me, patch("/api/events/{id}", id), """
            {"date":null,"title":null,"time":null,"category":null,"done":null,"source":"USER"}
            """).andExpect(status().isOk()).andExpect(content().json("""
            {"id":"%s","date":"2026-11-24","time":"08:05","title":"월세 납부일","category":"집 관리",
             "done":true,"source":"RENT","anniv":false,"yearly":false}
            """.formatted(id), JsonCompareMode.STRICT));
        call(me, patch("/api/events/{id}", id), """
            {"time":"","category":"","done":false}
            """).andExpect(status().isOk()).andExpect(content().json("""
            {"id":"%s","date":"2026-11-24","time":"","title":"월세 납부일","category":null,
             "done":false,"source":"RENT","anniv":false,"yearly":false}
            """.formatted(id), JsonCompareMode.STRICT));
    }

    @Test void categoryColorIsStoredClearedAndValidated() throws Exception {
        String catId = JsonPath.read(call(me, post("/api/event-categories"), "{\"name\":\"반려동물\",\"color\":\"#2EC4B6\"}").andExpect(status().isCreated())
            .andExpect(jsonPath("$.color").value("#2ec4b6")).andReturn().getResponse().getContentAsString(), "$.id");
        call(me, get("/api/event-categories"), null).andExpect(jsonPath("$[5].color").value("#2ec4b6")).andExpect(jsonPath("$[0].color").value(nullValue()));

        // 색만 바꾸면 이름은 그대로, 미분류도 색은 바꿀 수 있음
        call(me, patch("/api/event-categories/{id}", catId), "{\"color\":\"#ff8a4c\"}").andExpect(status().isNoContent());
        long uncategorized = jdbc.queryForObject("SELECT id FROM event_categories WHERE user_id=1 AND system_key='UNCATEGORIZED'", Long.class);
        call(me, patch("/api/event-categories/{id}", uncategorized), "{\"color\":\"#7c6cf5\"}").andExpect(status().isNoContent());
        call(me, patch("/api/event-categories/{id}", uncategorized), "{\"name\":\"기타\",\"color\":\"#7c6cf5\"}").andExpect(status().isBadRequest());
        call(me, get("/api/event-categories"), null).andExpect(jsonPath("$[5].name").value("반려동물")).andExpect(jsonPath("$[5].color").value("#ff8a4c"))
            .andExpect(jsonPath("$[6].color").value("#7c6cf5"));

        // 이름과 색을 같이 바꾸고, 빈 문자열이면 자동 색(null)으로 되돌림
        call(me, patch("/api/event-categories/{id}", catId), "{\"name\":\"고양이\",\"color\":\"\"}").andExpect(status().isNoContent());
        call(me, get("/api/event-categories"), null).andExpect(jsonPath("$[5].name").value("고양이")).andExpect(jsonPath("$[5].color").value(nullValue()));

        // 형식이 틀리면 400, 다른 회원 카테고리는 404
        call(me, patch("/api/event-categories/{id}", catId), "{\"color\":\"red\"}").andExpect(status().isBadRequest());
        call(me, post("/api/event-categories"), "{\"name\":\"색 틀림\",\"color\":\"#12345\"}").andExpect(status().isBadRequest());
        call(me, patch("/api/event-categories/{id}", catId), "{}").andExpect(status().isBadRequest());
        call(other, patch("/api/event-categories/{id}", catId), "{\"color\":\"#ff8a4c\"}").andExpect(status().isNotFound());
    }

    @Test void renamingAndDeletingCategoriesMovesEventsAndPresets() throws Exception {
        String catId = JsonPath.read(call(me, post("/api/event-categories"), "{\"name\":\"반려동물\"}").andExpect(status().isCreated())
            .andExpect(jsonPath("$", aMapWithSize(6))).andExpect(jsonPath("$.id").isString()).andExpect(jsonPath("$.color").value(nullValue()))
            .andExpect(jsonPath("$.name").value("반려동물")).andExpect(jsonPath("$.ico").value("🏷️"))
            .andExpect(jsonPath("$.system").value(false)).andExpect(jsonPath("$.items").isArray())
            .andExpect(jsonPath("$.items").isEmpty()).andReturn().getResponse().getContentAsString(), "$.id");
        call(me, get("/api/event-categories"), null).andExpect(jsonPath("$[5].name").value("반려동물")).andExpect(jsonPath("$[6].name").value("미분류"));
        call(me, post("/api/event-categories"), "{\"name\":\"반려동물\"}").andExpect(status().isConflict());
        call(me, post("/api/event-categories"), "{\"name\":\"미분류\"}").andExpect(status().isConflict());

        String event = create(me, "{\"date\":\"2026-11-25\",\"title\":\"사료 주문\",\"category\":\"반려동물\"}");
        String preset = JsonPath.read(call(me, post("/api/event-presets"), "{\"title\":\"사료 주문\",\"category\":\"반려동물\"}").andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString(), "$.id");
        // 같은 이름은 새로 안 만들고 그것을 돌려줌
        call(me, post("/api/event-presets"), "{\"title\":\"사료 주문\",\"category\":\"반려동물\"}").andExpect(jsonPath("$.id").value(preset));
        // 미분류에 같은 이름이 이미 있는 항목 (지울 때 겹침)
        call(me, post("/api/event-presets"), "{\"title\":\"사료 주문\",\"category\":\"미분류\"}").andExpect(status().isCreated());

        // 이름 바꾸기: 일정 · 항목이 그대로 따라감
        call(me, patch("/api/event-categories/{id}", catId), "{\"name\":\"고양이\"}").andExpect(status().isNoContent());
        call(me, get("/api/events"), null).andExpect(jsonPath("$[0].category").value("고양이"));
        call(me, get("/api/event-presets"), null).andExpect(jsonPath("$[?(@.id == '" + preset + "')].category").value("고양이"));

        // 지우기: 일정은 미분류로, 겹치는 항목은 하나만 남음
        call(me, delete("/api/event-categories/{id}", catId), null).andExpect(status().isNoContent());
        call(me, get("/api/events"), null).andExpect(jsonPath("$[0].id").value(event)).andExpect(jsonPath("$[0].category").value("미분류"));
        List<String> titles = JsonPath.read(call(me, get("/api/event-presets"), null).andReturn().getResponse().getContentAsString(), "$[*].title");
        assertEquals(List.of("사료 주문"), titles);

        // 기본 카테고리를 지우면 기본 항목은 같이 없어짐
        String house = JsonPath.read(call(me, get("/api/event-categories"), null).andReturn().getResponse().getContentAsString(), "$[0].id");
        call(me, delete("/api/event-categories/{id}", house), null).andExpect(status().isNoContent());
        assertEquals(24, jdbc.queryForObject("SELECT COUNT(*) FROM event_presets WHERE user_id = 1 AND is_custom = FALSE", Integer.class));

        // 미분류는 못 바꾸고 못 지움, 남의 카테고리도
        String uncategorized = JsonPath.read(call(me, get("/api/event-categories"), null).andReturn().getResponse().getContentAsString(), "$[-1].id");
        call(me, patch("/api/event-categories/{id}", uncategorized), "{\"name\":\"기타\"}").andExpect(status().isBadRequest());
        call(me, delete("/api/event-categories/{id}", uncategorized), null).andExpect(status().isBadRequest());
        call(other, delete("/api/event-categories/{id}", house), null).andExpect(status().isNotFound());
    }

    // 쓰레기 배출표(내 배출표): 동네 · 장소 한 줄에 종류별 요일(0=일 ~ 6=토) · 시작 시각, 배출 없는 종류는 null. 다른 동네 것은 안 섞임
    @Test void trashSchedulesListKindsPerPlace() throws Exception {
        jdbc.update("UPDATE users SET address = '서울 마포구' WHERE id = 1");
        jdbc.update("UPDATE users SET address = '서울 용산구' WHERE id = 2");
        jdbc.update("""
            INSERT INTO trash_schedules (region_id, place, general_days, general_time, food_days, food_time, recycle_days, recycle_time) VALUES
              (2, '내 집 혹은 내 점포 앞', '일,월,수', '18:00:00', '일,월,수', '18:30:15', '목', '20:00:00'),
              (2, '마을 내 생활 폐기물 배출장', '월', '00:00:00', '', NULL, '', NULL),
              (3, '집 앞', '', NULL, '', NULL, '화', '19:00:00')""");
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                { "regionName": "서울특별시 마포구", "items": [
                    { "place": "내 집 혹은 내 점포 앞", "general": { "days": [0, 1, 3], "startTime": "18:00" },
                      "food": { "days": [0, 1, 3], "startTime": "18:30:15" },
                      "recycle": { "days": [4], "startTime": "20:00" } },
                    { "place": "마을 내 생활 폐기물 배출장", "general": { "days": [1], "startTime": "00:00" },
                      "food": null, "recycle": null }
                ] }
                """, JsonCompareMode.STRICT));
        call(other, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                { "regionName": "서울특별시 용산구", "items": [
                    { "place": "집 앞", "general": null, "food": null,
                      "recycle": { "days": [2], "startTime": "19:00" } }
                ] }
                """, JsonCompareMode.STRICT));
    }

    @Test void myTrashScheduleUsesHomeBeforeMemberAddressAndDoesNotSaveEvents() throws Exception {
        jdbc.update("UPDATE users SET address = '서울 마포구' WHERE id IN (1, 2)");
        jdbc.update("INSERT INTO user_settings (user_id, home_address, noti_on) VALUES (1, '서울 용산구 용산구', FALSE)");
        jdbc.update("""
            INSERT INTO trash_schedules (region_id, place, general_days, general_time) VALUES
              (2, '마포 배출장', '월,수', '18:00:00'), (3, '용산 배출장', '화', '20:00:00')
            """);

        call(null, get("/api/trash-schedules/me"), null).andExpect(status().isUnauthorized());
        call(me, get("/api/trash-schedules/me").param("regionId", "2"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.regionName").value("서울특별시 용산구"))
            .andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].place").value("용산 배출장"))
            .andExpect(jsonPath("$.items[0].general.days[0]").value(2))
            .andExpect(jsonPath("$.items[0].general.startTime").value("20:00"));
        call(other, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.regionName").value("서울특별시 마포구"))
            .andExpect(jsonPath("$.items[0].place").value("마포 배출장"));
        jdbc.update("UPDATE user_settings SET home_address = '  ' WHERE user_id = 1");
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.regionName").value("서울특별시 마포구"));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM events", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notifications", Integer.class));
    }

    @Test void myTrashScheduleDistinguishesMissingRegionFromMissingSchedule() throws Exception {
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                { "regionName": null, "items": [] }
                """, JsonCompareMode.STRICT));
        jdbc.update("UPDATE users SET address = '서울 마포구' WHERE id = 1");
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                { "regionName": "서울특별시 마포구", "items": [] }
                """, JsonCompareMode.STRICT));
    }

    @Test void myTrashScheduleFallsBackToMemberAddressWhenHomeAddressDoesNotMatch() throws Exception {
        // 내 집 주소에 시군구가 빠져 동네를 못 찾으면 회원 주소로 다시 찾음
        jdbc.update("INSERT INTO user_settings (user_id, home_address, noti_on) VALUES (1, '용산 한강대로 405', FALSE)");
        jdbc.update("UPDATE users SET address = '서울 마포구 합정동' WHERE id = 1");
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.regionName").value("서울특별시 마포구"));
        // 둘 다 못 찾으면 지역 없음
        jdbc.update("UPDATE users SET address = '어딘가' WHERE id = 1");
        call(me, get("/api/trash-schedules/me"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.regionName").isEmpty());
    }

    @Test void customPresetsUpdateAndDelete() throws Exception {
        call(me, get("/api/event-categories"), null);
        String id = JsonPath.read(call(me, post("/api/event-presets"), "{\"title\":\"화분 물 주기\",\"category\":\"집 관리\"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$", aMapWithSize(3)))
            .andExpect(jsonPath("$.id").isString()).andExpect(jsonPath("$.title").value("화분 물 주기"))
            .andExpect(jsonPath("$.category").value("집 관리")).andReturn().getResponse().getContentAsString(), "$.id");
        String updated = """
            {"id":"%s","title":"화분 분갈이","category":"건강·생활"}
            """.formatted(id);
        call(me, patch("/api/event-presets/{id}", id), "{\"title\":\"화분 분갈이\",\"category\":\"건강·생활\"}").andExpect(status().isOk())
            .andExpect(content().json(updated, JsonCompareMode.STRICT));
        call(me, get("/api/event-presets"), null).andExpect(status().isOk())
            .andExpect(content().json("[" + updated + "]", JsonCompareMode.STRICT));
        // 기본 항목과 같은 이름으로는 못 바꿈
        call(me, patch("/api/event-presets/{id}", id), "{\"title\":\"장보기\",\"category\":\"건강·생활\"}").andExpect(status().isConflict());
        call(other, delete("/api/event-presets/{id}", id), null).andExpect(status().isNotFound());
        call(me, delete("/api/event-presets/{id}", id), null).andExpect(status().isNoContent());
        call(me, get("/api/event-presets"), null).andExpect(jsonPath("$.length()").value(0));
    }
}
