package com.zip.backend.moderation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰 (GET /api/me/moderated-content, 내 정보의 받은 경고 · 정지 내역 창) */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/map-favorites-fixture.sql"})
class ModeratedContentIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;

    @BeforeEach void seed() {
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, role) VALUES
            (1, 'member01', ?, '청소고수', 'USER'), (2, 'member02', ?, '요리왕', 'USER'), (9, 'admin01', ?, '운영자', 'ADMIN')
            """, hash, hash, hash);
    }

    private String token(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
                .content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private long newPost(long userId, String title) {
        jdbc.update("INSERT INTO posts (user_id, region_id, category, title, body) VALUES (?, 2, 'FREE', ?, '본문')", userId, title);
        return jdbc.queryForObject("SELECT MAX(id) FROM posts", Long.class);
    }

    private long newComment(long postId, long userId, String body) {
        jdbc.update("INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)", postId, userId, body);
        jdbc.update("UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?", postId);
        return jdbc.queryForObject("SELECT MAX(id) FROM comments", Long.class);
    }

    private static java.sql.Timestamp at(String instant) { return java.sql.Timestamp.from(java.time.Instant.parse(instant)); }

    private void report(long reporterId, String type, long targetId) {
        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, ?, ?, 'ABUSE')", reporterId, type, targetId);
    }

    @Test void requiresLogin() throws Exception {
        mvc.perform(get("/api/me/moderated-content")).andExpect(status().isUnauthorized());
    }

    @Test void emptyWhenNothingWasModerated() throws Exception {
        long mine = newPost(1, "그냥 글");
        newComment(mine, 1, "그냥 댓글");
        call(token("member01"), get("/api/me/moderated-content"), null).andExpect(status().isOk())
            .andExpect(content().json("[]", JsonCompareMode.STRICT));
    }

    @Test void listsMyAdminHiddenAndDeletedItemsNewestFirst() throws Exception {
        String admin = token("admin01"), one = token("member01"), two = token("member02");

        // 내 글: 신고 → 운영자 숨김 (deleted_at 없음 → 신고 처리 시각)
        long hiddenPost = newPost(1, "신고로 숨겨진 글");
        report(2, "POST", hiddenPost);
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", Long.toString(hiddenPost)), "{\"status\":\"HIDDEN\"}")
            .andExpect(status().isNoContent());
        // 남의 글에 단 내 댓글: 운영자가 사유와 함께 삭제
        long otherPost = newPost(2, "남의 글");
        long deletedComment = newComment(otherPost, 1, "운영자가 지운 댓글");
        call(admin, delete("/api/admin/comments/{id}", deletedComment).param("reason", "도배"), null).andExpect(status().isNoContent());
        // 내 카카오 장소 리뷰: 신고 → 운영자 삭제
        call(one, post("/api/places/kakao:777/reviews"), "{\"rating\":2,\"body\":\"불친절해요\",\"name\":\"카페\"}").andExpect(status().isNoContent());
        // 별점만 남긴 DB 장소 리뷰: 신고 → 운영자 삭제
        call(one, post("/api/places/10/reviews"), "{\"rating\":4}").andExpect(status().isNoContent());
        long kakaoReview = jdbc.queryForObject("SELECT id FROM kakao_place_reviews WHERE user_id = 1", Long.class);
        long placeReview = jdbc.queryForObject("SELECT id FROM place_reviews WHERE user_id = 1", Long.class);
        call(two, post("/api/places/{id}/reviews/{r}/reports", "kakao:777", kakaoReview), "{\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        call(admin, post("/api/places/{id}/reviews/{r}/reports", "kakao:777", kakaoReview), "{\"reason\":\"FALSE_INFO\"}").andExpect(status().isNoContent());
        call(two, post("/api/places/{id}/reviews/{r}/reports", "10", placeReview), "{\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM place_review_reports WHERE target_user_id = 1", Integer.class));
        long kakaoReport = jdbc.queryForObject("SELECT MIN(id) FROM place_review_reports WHERE review_kind = 'KAKAO'", Long.class);
        long placeReport = jdbc.queryForObject("SELECT id FROM place_review_reports WHERE review_kind = 'PLACE'", Long.class);
        call(admin, patch("/api/admin/place-review-reports/{id}", kakaoReport), "{\"status\":\"HIDDEN\"}").andExpect(status().isNoContent());
        call(admin, patch("/api/admin/place-review-reports/{id}", placeReport), "{\"status\":\"HIDDEN\"}").andExpect(status().isNoContent());

        // 나오지 않아야 하는 것: 내가 지운 글, 기각된 신고, 남의 숨김 글, 기각된 리뷰 신고
        long selfDeleted = newPost(1, "내가 지운 글");
        jdbc.update("UPDATE posts SET status = 'DELETED', deleted_at = CURRENT_TIMESTAMP, deleted_by = 1 WHERE id = ?", selfDeleted);
        long dismissed = newPost(1, "기각된 글");
        report(2, "POST", dismissed);
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", Long.toString(dismissed)), "{\"status\":\"DISMISSED\"}")
            .andExpect(status().isNoContent());
        long othersHidden = newPost(2, "남의 숨김 글");
        report(1, "POST", othersHidden);
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", Long.toString(othersHidden)), "{\"status\":\"HIDDEN\"}")
            .andExpect(status().isNoContent());
        call(one, post("/api/places/kakao:888/reviews"), "{\"rating\":5,\"name\":\"빵집\"}").andExpect(status().isNoContent());
        long keptReview = jdbc.queryForObject("SELECT id FROM kakao_place_reviews WHERE user_id = 1", Long.class);
        call(two, post("/api/places/{id}/reviews/{r}/reports", "kakao:888", keptReview), "{\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        long keptReport = jdbc.queryForObject("SELECT id FROM place_review_reports WHERE review_id = ? AND review_kind = 'KAKAO'", Long.class, keptReview);
        call(admin, patch("/api/admin/place-review-reports/{id}", keptReport), "{\"status\":\"DISMISSED\"}").andExpect(status().isNoContent());

        // 시각을 서로 다르게: 리뷰(11/4) > 숨긴 글(11/3, 수정 시각은 더 이전) > 별점 리뷰(11/2 12시) > 지운 댓글(11/2)
        jdbc.update("UPDATE reports SET handled_at = ? WHERE target_type = 'POST' AND target_id = ?", at("2026-11-03T01:00:00Z"), hiddenPost);
        jdbc.update("UPDATE posts SET updated_at = ? WHERE id = ?", at("2026-10-01T01:00:00Z"), hiddenPost);
        jdbc.update("UPDATE comments SET deleted_at = ? WHERE id = ?", at("2026-11-02T01:00:00Z"), deletedComment);
        jdbc.update("UPDATE place_review_reports SET handled_at = ? WHERE review_kind = 'KAKAO' AND review_id = ?", at("2026-11-04T01:00:00Z"), kakaoReview);
        jdbc.update("UPDATE place_review_reports SET handled_at = ? WHERE review_kind = 'PLACE'", at("2026-11-02T03:00:00Z"));

        call(one, get("/api/me/moderated-content"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                [{"type":"REVIEW","action":"DELETED","text":"불친절해요","placeName":"카페","postId":null,"postVisible":false,"reason":null,
                  "at":"2026-11-04T01:00:00Z"},
                 {"type":"POST","action":"HIDDEN","text":"신고로 숨겨진 글","placeName":null,"postId":"%d","postVisible":false,
                  "reason":"신고 처리로 숨김","at":"2026-11-03T01:00:00Z"},
                 {"type":"REVIEW","action":"DELETED","text":"별점 4점만 남긴 리뷰","placeName":"편의점 A (예시)","postId":null,"postVisible":false,
                  "reason":null,"at":"2026-11-02T03:00:00Z"},
                 {"type":"COMMENT","action":"DELETED","text":"운영자가 지운 댓글","placeName":null,"postId":"%d","postVisible":true,
                  "reason":"도배","at":"2026-11-02T01:00:00Z"}]
                """.formatted(hiddenPost, otherPost), JsonCompareMode.STRICT));

        // 상대 회원에게는 남의 숨김 글만
        call(two, get("/api/me/moderated-content"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].text").value("남의 숨김 글"));
    }

    @Test void reviewDeletedByAuthorBeforeHandlingIsNotListed() throws Exception {
        String admin = token("admin01"), one = token("member01"), two = token("member02");
        call(one, post("/api/places/kakao:777/reviews"), "{\"rating\":2,\"body\":\"먼저 지울 리뷰\",\"name\":\"카페\"}").andExpect(status().isNoContent());
        long review = jdbc.queryForObject("SELECT id FROM kakao_place_reviews WHERE user_id = 1", Long.class);
        call(two, post("/api/places/{id}/reviews/{r}/reports", "kakao:777", review), "{\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        call(one, delete("/api/places/kakao:777/reviews/mine"), null).andExpect(status().isNoContent());
        long reportId = jdbc.queryForObject("SELECT id FROM place_review_reports", Long.class);
        call(admin, patch("/api/admin/place-review-reports/{id}", reportId), "{\"status\":\"HIDDEN\"}").andExpect(status().isNoContent());
        assertNull(jdbc.queryForObject("SELECT target_user_id FROM place_review_reports", Long.class));
        call(one, get("/api/me/moderated-content"), null).andExpect(status().isOk()).andExpect(content().json("[]", JsonCompareMode.STRICT));
    }
}
