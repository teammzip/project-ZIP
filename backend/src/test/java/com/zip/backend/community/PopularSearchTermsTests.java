package com.zip.backend.community;

import static com.zip.backend.common.Zones.KOREA;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.sql.Date;
import java.time.LocalDate;
import java.util.List;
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
import org.springframework.test.web.servlet.ResultActions;

/** 인기 검색어 (GET · POST /api/posts/search-terms): 많이 검색한 순 · 같은 회원 하루 한 번 · 공개 글로 검색되는 말만 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/community-fixture.sql"})
class PopularSearchTermsTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired PopularSearchTerms terms;

    @BeforeEach void seed() {
        terms.reset();
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, region_id, region_verified_at) VALUES
            (1, 'mapo01', ?, '마포주민', 2, CURRENT_TIMESTAMP), (2, 'yongsan1', ?, '용산주민', 3, CURRENT_TIMESTAMP), (3, 'nowhere1', ?, '동네없음', NULL, NULL)
            """, hash, hash, hash);
    }

    private String login(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private ResultActions search(String token, String term) throws Exception {
        return record(token, "{\"term\":\"" + term + "\"}");
    }

    private ResultActions record(String token, String json) throws Exception {
        return mvc.perform(post("/api/posts/search-terms").header("Authorization", "Bearer " + token)
            .contentType("application/json").content(json));
    }

    private void write(String token, String title) throws Exception {
        mvc.perform(post("/api/posts").header("Authorization", "Bearer " + token).contentType("application/json")
            .content("{\"category\":\"TIP\",\"title\":\"" + title + "\",\"body\":\"내용\"}")).andExpect(status().isCreated());
    }

    private List<String> top(String token) throws Exception {
        terms.reset(); // 5분 기억을 비우고 새로 집계
        String body = mvc.perform(get("/api/posts/search-terms").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.terms");
    }

    @Test void ranksByHowManyPeopleSearchedAndOnlyShowsTermsThatFindVisiblePosts() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1"), nowhere = login("nowhere1");
        write(mapo, "곰팡이 제거 방법");
        write(mapo, "세탁방 추천");
        write(yongsan, "분리배출 요일");

        // 곰팡이: 3명, 세탁방: 2명, 분리배출: 1명. 같은 회원이 여러 번 보내도 하루 한 번만 셈
        for (String token : List.of(mapo, yongsan, nowhere)) search(token, "곰팡이").andExpect(status().isNoContent());
        for (int i = 0; i < 5; i++) search(mapo, "분리배출").andExpect(status().isNoContent());
        search(mapo, "  세탁방 ").andExpect(status().isNoContent());
        search(yongsan, "세탁방").andExpect(status().isNoContent());
        // 공개 글로 검색되지 않는 말은 많이 검색해도 보이지 않음
        for (String token : List.of(mapo, yongsan, nowhere)) search(token, "우주망원경").andExpect(status().isNoContent());

        assertEquals(List.of("곰팡이", "세탁방", "분리배출"), top(mapo));
        assertEquals(3, jdbc.queryForObject("SELECT search_count FROM post_search_terms WHERE term = '곰팡이'", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT search_count FROM post_search_terms WHERE term = '분리배출'", Integer.class));
    }

    @Test void normalizesTermsAndRejectsEmptyOrTooLong() throws Exception {
        String mapo = login("mapo01");
        write(mapo, "wifi 공유기 설정"); // 테스트 DB(H2)는 대소문자를 구분해서 글은 소문자로 (운영 MySQL 정렬 규칙은 구분 안 함)
        search(mapo, "  WIFI   공유기 ").andExpect(status().isNoContent());
        assertEquals(List.of("wifi 공유기"), top(mapo));
        search(mapo, "   ").andExpect(status().isBadRequest());
        search(mapo, "가".repeat(41)).andExpect(status().isBadRequest());
        mvc.perform(post("/api/posts/search-terms").contentType("application/json").content("{\"term\":\"곰팡이\"}"))
            .andExpect(status().isUnauthorized());
    }

    @Test void preservesSearchTermJsonCompatibility() throws Exception {
        String token = login("mapo01");
        record(token, "{\"term\":123,\"extra\":true}").andExpect(status().isNoContent()).andExpect(content().string(""));
        record(token, "{\"term\":true,\"extra\":null}").andExpect(status().isNoContent());
        record(token, "{\"term\":\"123\"}").andExpect(status().isNoContent());
        record(token, "{\"term\":\"  " + "가".repeat(40) + "  \"}").andExpect(status().isNoContent());

        for (String json : List.of("", "null", "{}", "{\"term\":null}", "{\"term\":\"ab\\u0000cd\"}")) {
            record(token, json).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("검색어는 1~40자로 보내 주세요."));
        }
        for (String json : List.of("[]", "\"곰팡이\"", "{\"term\":[]}", "{\"term\":{}}", "{\"term\":\"세탁방\",\"extra\":{}}")) {
            record(token, json).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("요청 JSON 형식을 확인해 주세요."));
        }

        assertEquals(List.of("123", "true", "가".repeat(40)), jdbc.queryForList(
            "SELECT term FROM post_search_terms WHERE search_count = 1 ORDER BY term", String.class));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM post_search_terms", Integer.class));
        assertEquals(List.of(), top(token));
    }

    @Test void hidesTermsOnceTheirOnlyPostIsDeleted() throws Exception {
        String mapo = login("mapo01");
        write(mapo, "보일러 누수");
        search(mapo, "보일러").andExpect(status().isNoContent());
        assertEquals(List.of("보일러"), top(mapo));
        jdbc.update("UPDATE posts SET status = 'DELETED'");
        assertEquals(List.of(), top(mapo));
    }

    /** 본문의 사진 · 문단 모양 표시 줄로만 검색되는 말은 공개 글이 있어도 보이지 않음 */
    @Test void markerWordsAloneDoNotCountAsVisiblePosts() throws Exception {
        String mapo = login("mapo01");
        jdbc.update("INSERT INTO posts (user_id, region_id, category, title, body) VALUES (1, 2, 'TIP', '방 정리', ?)",
            "[사진 1]\n[가운데 · 크게]\n정리 끝\n[/가운데 · 크게]");
        search(mapo, "사진").andExpect(status().isNoContent());
        search(mapo, "크게").andExpect(status().isNoContent());
        search(mapo, "정리").andExpect(status().isNoContent());
        assertEquals(List.of("정리"), top(mapo));
    }

    @Test void keepsOnlyMatchingTermsInRankOrderUpToEight() throws Exception {
        String mapo = login("mapo01");
        jdbc.update("""
            INSERT INTO posts (user_id, region_id, category, title, body, status) VALUES
            (2, 3, 'FREE', '음식물 카드', '분실 안내', 'VISIBLE'),
            (2, 3, 'FREE', '할인 a_7%! 쿠폰', '사용 방법', 'VISIBLE'),
            (2, 3, 'FREE', '야간 이용 공지', '시립도서관', 'VISIBLE'),
            (2, 3, 'FREE', '대형 폐기물', '버리는 방법', 'VISIBLE'),
            (2, 3, 'FREE', '자전거 거치대', '정리 공지', 'VISIBLE'),
            (2, 3, 'FREE', '전기 점검', '불편을 드려 죄송합니다.', 'VISIBLE'),
            (2, 3, 'FREE', '공원 안내', '야간 출입', 'VISIBLE'),
            (2, 3, 'FREE', '무료 주차', '주말 행사', 'VISIBLE'),
            (2, 3, 'FREE', '벼룩시장', '다음 주', 'VISIBLE'),
            (2, 3, 'FREE', '도색 작업', '시간 안내', 'HIDDEN'),
            (2, 3, 'FREE', '소독 안내', '날짜 변경', 'DELETED')
            """);
        var ranked = List.of("도색", "소독", "전기 폐기물", "a%7", "음식물카드 분실", "a_7%!",
            "시립 도서관", "폐기물", "거치대", "전기 점검", "공원 안내", "무료 주차", "벼룩시장");
        var today = Date.valueOf(LocalDate.now(KOREA));
        for (int index = 0; index < ranked.size(); index++) {
            jdbc.update("INSERT INTO post_search_terms (term, searched_on, search_count) VALUES (?, ?, ?)",
                ranked.get(index), today, ranked.size() - index);
        }

        assertEquals(List.of("음식물카드 분실", "a_7%!", "시립 도서관", "폐기물", "거치대",
            "전기 점검", "공원 안내", "무료 주차"), top(mapo));
    }
}
