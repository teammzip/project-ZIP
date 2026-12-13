package com.zip.backend.community;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Instant;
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

/** 관리자 커뮤니티 관리: 게시글 목록 · 삭제 · 운영자 댓글 · 홈 꿀팁 · 신고 처리 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/community-fixture.sql"})
class AdminCommunityIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    String member, reporter, admin;

    @BeforeEach void seed() throws Exception {
        String hash = passwords.encode("abcd123!");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, region_id, role, region_verified_at) VALUES
            (1, 'mapo01', ?, '마포주민', 2, 'USER', CURRENT_TIMESTAMP), (2, 'yongsan1', ?, '용산주민', 3, 'USER', CURRENT_TIMESTAMP), (9, 'admin01', ?, '운영자', NULL, 'ADMIN', NULL)
            """, hash, hash, hash);
        member = login("mapo01");
        reporter = login("yongsan1");
        admin = login("admin01");
    }

    private String login(String id) throws Exception {
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"" + id + "\",\"password\":\"abcd123!\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private String json(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }

    private String writePost(String title) throws Exception {
        return writePost(member, "FREE", title, "내용");
    }

    private String writePost(String token, String category, String title, String body) throws Exception {
        return json(call(token, post("/api/posts"), "{\"category\":\"" + category + "\",\"title\":\"" + title + "\",\"body\":\"" + body + "\"}")
            .andExpect(status().isCreated()), "$.id");
    }

    @Test void onlyAdminsCanUseAdminApi() throws Exception {
        String id = writePost("게시글");
        call(member, get("/api/admin/posts"), null).andExpect(status().isForbidden());
        call(member, get("/api/admin/posts/{id}", id), null).andExpect(status().isForbidden());
        call(member, get("/api/admin/reports"), null).andExpect(status().isForbidden());
        call(admin, get("/api/admin/posts"), null).andExpect(status().isOk());
    }

    @Test void reportListPreservesPostAndMissingCommentResponseShapes() throws Exception {
        String postId = writePost("현재 게시글 제목");
        Timestamp createdAt = Timestamp.from(Instant.parse("2026-11-29T00:00:00Z"));
        jdbc.update("""
            INSERT INTO reports (id, reporter_id, target_type, target_id, reason, detail, created_at,
                target_author_snapshot, target_text_snapshot) VALUES
            (101, 2, 'POST', ?, 'AD_ILLEGAL', '상세 사유', ?, '신고 당시 이름', '신고 당시 제목'),
            (102, 2, 'COMMENT', 404, 'ABUSE', NULL, ?, NULL, NULL)
            """, Long.parseLong(postId), createdAt, createdAt);

        call(admin, get("/api/admin/reports").param("status", "RECEIVED"), null)
            .andExpect(status().isOk())
            .andExpect(content().json("""
                {"hasNext": false, "items": [
                  {
                    "id": "102", "targetType": "COMMENT", "targetId": "404", "postId": null,
                    "target": { "text": "", "author": "", "deleted": true, "deleteReason": null },
                    "reason": "ABUSE", "detail": "", "reporter": { "id": "2", "nickname": "용산주민" },
                    "status": "RECEIVED", "createdAt": "2026-11-29T00:00:00Z"
                  },
                  {
                    "id": "101", "targetType": "POST", "targetId": "%1$s", "postId": "%1$s",
                    "target": { "title": "신고 당시 제목", "author": "신고 당시 이름", "deleted": false, "deleteReason": null },
                    "reason": "AD_ILLEGAL", "detail": "상세 사유", "reporter": { "id": "2", "nickname": "용산주민" },
                    "status": "RECEIVED", "createdAt": "2026-11-29T00:00:00Z"
                  }
                ]}
                """.formatted(postId), JsonCompareMode.STRICT));
        call(admin, get("/api/admin/reports").param("status", "DISMISSED"), null)
            .andExpect(status().isOk()).andExpect(content().json("{\"hasNext\": false, \"items\": []}", JsonCompareMode.STRICT));
        call(admin, get("/api/admin/reports").param("status", "INVALID"), null).andExpect(status().isBadRequest());
    }

    @Test void adminListOmitsDetailAndDetailPreservesAttachmentsAndStaffComment() throws Exception {
        jdbc.update("""
            INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes)
            VALUES (41, 1, 'a.png', '/api/files/content/a.png', 'image/png', 150)
            """);
        String id = json(call(member, post("/api/posts"), """
            {"category":"FREE","title":"질문 있어요","body":"질문 본문","attachmentIds":["41"]}
            """).andExpect(status().isCreated()), "$.id");
        String parent = json(call(reporter, post("/api/posts/{id}/comments", id), "{\"body\":\"저도 궁금해요\"}")
            .andExpect(status().isCreated()), "$.id");
        call(admin, post("/api/admin/posts/{id}/comments", id), "{\"body\":\"운영자 안내입니다\"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.staff").value(true));
        call(admin, get("/api/admin/posts"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].title").value("질문 있어요"))
            .andExpect(jsonPath("$.items[0].commentCount").value(2)).andExpect(jsonPath("$.items[0].reportCount").value(0))
            .andExpect(jsonPath("$.items[0].body").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].comments").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].attachments").doesNotHaveJsonPath());
        call(admin, get("/api/admin/posts/{id}", id), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.body").value("질문 본문")).andExpect(jsonPath("$.author.id").value("1"))
            .andExpect(jsonPath("$.attachments[0].name").value("a.png"))
            .andExpect(jsonPath("$.comments.length()").value(2)).andExpect(jsonPath("$.comments[1].staff").value(true))
            .andExpect(jsonPath("$.comments[1].author.id").value("9"))
            .andExpect(jsonPath("$.comments[1].parentId").value(org.hamcrest.Matchers.nullValue()));
        // 회원 화면에서도 운영자 표시
        call(member, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.comments[1].staff").value(true))
            .andExpect(jsonPath("$.comments[0].staff").value(false)).andExpect(jsonPath("$.commentCount").value(2))
            .andExpect(jsonPath("$.views").value(0));
        call(admin, post("/api/admin/posts/{id}/comments", id), """
            {"body":" 운영자 답글입니다 ","parentId":"%s"}
            """.formatted(parent)).andExpect(status().isCreated())
            .andExpect(jsonPath("$.body").value("운영자 답글입니다"))
            .andExpect(jsonPath("$.parentId").value(parent)).andExpect(jsonPath("$.staff").value(true));
        call(admin, delete("/api/admin/posts/{id}", id), null).andExpect(status().isNoContent());
        call(admin, get("/api/admin/posts/{id}", id), null).andExpect(status().isNotFound());
    }

    @Test void adminListFiltersBeforePagingAndSortsReportedPostsByReportCount() throws Exception {
        String oldId = writePost(member, "TIP", "이전 글", "특별한 본문");
        String commentId = json(call(member, post("/api/posts/{id}/comments", oldId), "{\"body\":\"댓글\"}"), "$.id");
        jdbc.update("UPDATE posts SET created_at = '2026-11-01 01:00:00' WHERE id = ?", Long.parseLong(oldId));
        for (int i = 0; i < 50; i++) {
            jdbc.update("INSERT INTO posts (id, user_id, region_id, category, title, body) VALUES (?, 2, 3, 'FREE', '최신 글', '내용')", 1000 + i);
        }
        jdbc.update("""
            INSERT INTO reports (reporter_id, target_type, target_id, reason, status) VALUES
            (2, 'COMMENT', ?, 'ABUSE', 'DISMISSED'), (2, 'POST', ?, 'ABUSE', 'RECEIVED'), (1, 'POST', 1049, 'ABUSE', 'RECEIVED')
            """, Long.parseLong(commentId), Long.parseLong(oldId));
        call(admin, get("/api/admin/posts"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(50)).andExpect(jsonPath("$.hasNext").value(true));
        call(admin, get("/api/admin/posts").param("page", "1"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].id").value(oldId)).andExpect(jsonPath("$.hasNext").value(false));
        for (String keyword : new String[]{"마포주민", "특별한 본문", "이전 글"}) {
            call(admin, get("/api/admin/posts").param("q", keyword).param("regionId", "2")
                .param("category", "TIP").param("reportedOnly", "true"), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value(oldId)).andExpect(jsonPath("$.hasNext").value(false));
        }
        call(admin, get("/api/admin/posts").param("q", "특별한 본문").param("regionId", "3"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty());
        call(admin, get("/api/admin/posts").param("reportedOnly", "true"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[*].id", contains(oldId, "1049")))
            .andExpect(jsonPath("$.items[*].reportCount", contains(2, 1)));
        call(admin, get("/api/admin/posts").param("q", "특별한 본문").param("regionId", "2")
            .param("category", "TIP").param("reportedOnly", "true").param("page", "1"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items").isEmpty()).andExpect(jsonPath("$.hasNext").value(false));
    }

    @Test void deletingPostOrCommentMarksTheirReportsHidden() throws Exception {
        String id = writePost("광고");
        String commentId = json(call(member, post("/api/posts/{id}/comments", id), "{\"body\":\"욕설\"}"), "$.id");
        String other = writePost("정상 글");
        String otherComment = json(call(member, post("/api/posts/{id}/comments", other), "{\"body\":\"나쁜 댓글\"}"), "$.id");
        call(reporter, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + id + "\",\"reason\":\"AD_ILLEGAL\"}").andExpect(status().isNoContent());
        call(reporter, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + commentId + "\",\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        call(reporter, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + otherComment + "\",\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());

        call(admin, get("/api/admin/reports").param("status", "RECEIVED"), null).andExpect(jsonPath("$.hasNext").value(false)).andExpect(jsonPath("$.items.length()").value(3))
            .andExpect(jsonPath("$.items[0].targetType").value("COMMENT")).andExpect(jsonPath("$.items[0].postId").value(other))
            .andExpect(jsonPath("$.items[0].target.text").value("나쁜 댓글")).andExpect(jsonPath("$.items[0].reporter.nickname").value("용산주민"))
            .andExpect(jsonPath("$.items[0].target.deleted").value(false));
        // 대상 묶음 2개씩: 첫 쪽은 다음 쪽이 있고, 둘째 쪽은 나머지 1개
        call(admin, get("/api/admin/reports").param("status", "RECEIVED").param("size", "2"), null).andExpect(jsonPath("$.hasNext").value(true)).andExpect(jsonPath("$.items.length()").value(2));
        call(admin, get("/api/admin/reports").param("status", "RECEIVED").param("size", "2").param("page", "1"), null).andExpect(jsonPath("$.hasNext").value(false)).andExpect(jsonPath("$.items.length()").value(1));
        call(admin, get("/api/admin/reports/counts"), null).andExpect(jsonPath("$.pending").value(3)).andExpect(jsonPath("$.done").value(0));
        call(admin, get("/api/admin/reports").param("size", "0"), null).andExpect(status().isBadRequest());

        call(admin, delete("/api/admin/posts/{id}", id).param("reason", "광고"), null).andExpect(status().isNoContent());
        // 지운 운영자 · 사유가 남음
        assertEquals("9|광고", jdbc.queryForObject("SELECT CONCAT(deleted_by, '|', delete_reason) FROM posts WHERE id = ?", String.class, Long.parseLong(id)));
        call(admin, delete("/api/admin/comments/{id}", commentId).param("reason", "가".repeat(201)), null).andExpect(status().isBadRequest());
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM reports WHERE status = 'HIDDEN' AND handled_by = 9", Integer.class));
        call(member, get("/api/posts/{id}", id), null).andExpect(status().isNotFound());

        call(admin, delete("/api/admin/comments/{id}", otherComment), null).andExpect(status().isNoContent());
        call(member, get("/api/posts/{id}", other), null).andExpect(jsonPath("$.commentCount").value(0));
        call(admin, get("/api/admin/reports").param("status", "RECEIVED"), null).andExpect(jsonPath("$.items.length()").value(0));
        call(admin, get("/api/admin/reports/counts"), null).andExpect(jsonPath("$.pending").value(0)).andExpect(jsonPath("$.done").value(3));
        call(admin, get("/api/admin/reports").param("status", "DONE"), null).andExpect(jsonPath("$.items.length()").value(3))
            .andExpect(jsonPath("$.items[2].target.deleted").value(true))
            .andExpect(jsonPath("$.items[2].target.title").value("광고"))
            .andExpect(jsonPath("$.items[2].target.deleteReason").value("광고"));
        call(admin, get("/api/admin/reports"), null).andExpect(jsonPath("$.items.length()").value(3));
    }

    @Test void reportListByPostIncludesItsCommentReportsInEveryStatus() throws Exception {
        call(admin, get("/api/admin/reports/counts"), null).andExpect(jsonPath("$.pending").value(0)).andExpect(jsonPath("$.done").value(0));
        String id = writePost("신고된 글");
        String commentId = json(call(member, post("/api/posts/{id}/comments", id), "{\"body\":\"욕설\"}"), "$.id");
        String other = writePost("다른 글");
        String otherComment = json(call(member, post("/api/posts/{id}/comments", other), "{\"body\":\"나쁜 댓글\"}"), "$.id");
        call(reporter, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + id + "\",\"reason\":\"AD_ILLEGAL\"}").andExpect(status().isNoContent());
        call(reporter, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + commentId + "\",\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        call(reporter, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + otherComment + "\",\"reason\":\"ABUSE\"}").andExpect(status().isNoContent());
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", id), "{\"status\":\"DISMISSED\"}").andExpect(status().isNoContent());

        // 처리한 글 신고와 대기 중인 댓글 신고가 함께, 다른 글의 신고는 빠짐
        call(admin, get("/api/admin/reports").param("postId", id), null).andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[*].targetId", org.hamcrest.Matchers.containsInAnyOrder(id, commentId)))
            .andExpect(jsonPath("$.hasNext").value(false));
        call(admin, get("/api/admin/reports").param("postId", id).param("size", "1"), null).andExpect(jsonPath("$.hasNext").value(true));
        call(admin, get("/api/admin/reports").param("postId", "0"), null).andExpect(status().isBadRequest());
    }

    @Test void resolvingReportsDismissesOrHidesTheTarget() throws Exception {
        String keep = writePost("문제없는 글");
        String hide = writePost("숨길 글");
        call(reporter, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + keep + "\",\"reason\":\"FALSE_INFO\"}");
        call(reporter, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + hide + "\",\"reason\":\"ABUSE\"}");
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", keep), "{\"status\":\"DISMISSED\"}").andExpect(status().isNoContent());
        call(member, get("/api/posts/{id}", keep), null).andExpect(status().isOk());
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", hide), "{\"status\":\"RECEIVED\"}").andExpect(status().isBadRequest());
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", hide), "{\"status\":\"HIDDEN\"}").andExpect(status().isNoContent());
        call(member, get("/api/posts/{id}", hide), null).andExpect(status().isNotFound());
        assertEquals("HIDDEN", jdbc.queryForObject("SELECT status FROM posts WHERE id = ?", String.class, Long.parseLong(hide)));
    }

    @Test void postSearchUsesNewestFirstAndExcludesHiddenDeletedAndOutOfScopePosts() throws Exception {
        jdbc.update("INSERT INTO regions (id, parent_id, name, level) VALUES (20, 1, '강남구', 2)");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, region_id, region_verified_at)
            VALUES (20, 'gangnam20', ?, '강남주민', 20, CURRENT_TIMESTAMP)
            """, passwords.encode("abcd123!"));

        String guide = writePost("곰팡이 제거 방법");
        String incidental = writePost(member, "FREE", "이사 후기", "곰팡이 제거 업체를 불렀어요");
        jdbc.update("UPDATE posts SET created_at = '2026-01-01 00:00:00' WHERE id = ?", Long.parseLong(guide));
        String neighbor = writePost(reporter, "FREE", "곰팡이 제거 후기", "용산구 글입니다");
        String distant = writePost(login("gangnam20"), "FREE", "곰팡이 제거 질문", "강남구 글입니다");
        String hidden = writePost("곰팡이 제거 숨김 대상");
        String deleted = writePost("곰팡이 제거 삭제 대상");
        writePost(member, "TIP", "곰팡이 제거 팁", "다른 카테고리입니다");

        String query = "곰팡이 제거";
        call(member, get("/api/posts").param("scope", "here").param("category", "FREE").param("q", query), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", containsInAnyOrder(guide, incidental, hidden, deleted)));

        call(reporter, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + hidden + "\",\"reason\":\"ABUSE\"}")
            .andExpect(status().isNoContent());
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", hidden), "{\"status\":\"HIDDEN\"}")
            .andExpect(status().isNoContent());
        call(member, delete("/api/posts/{id}", deleted), null).andExpect(status().isNoContent());

        call(member, get("/api/posts").param("scope", "here").param("category", "FREE").param("q", query).param("sort", "latest"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[0].id").value(incidental)).andExpect(jsonPath("$.items[1].id").value(guide));
        for (String sort : new String[] {"latest", "views", "popular", "relevance"}) {
            call(member, get("/api/posts").param("scope", "here").param("category", "FREE").param("q", query).param("sort", sort), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", containsInAnyOrder(guide, incidental)));
            call(member, get("/api/posts").param("scope", "near").param("category", "FREE").param("q", query).param("sort", sort), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", containsInAnyOrder(guide, incidental, neighbor)));
            call(member, get("/api/posts").param("scope", "all").param("category", "FREE").param("q", query).param("sort", sort), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", containsInAnyOrder(guide, incidental, neighbor, distant)));
        }
    }

    /** 다른 동네 둘러보기: regionId 를 주면 내 동네 대신 그 동네(here) · 그 동네 + 주변(near) 글. 내 동네 기준 목록은 그대로 */
    @Test void browsingAnotherRegionListsThatRegionsPostsWithoutChangingMine() throws Exception {
        jdbc.update("INSERT INTO regions (id, parent_id, name, level) VALUES (20, 1, '강남구', 2), (21, 1, '서초구', 2)");
        jdbc.update("INSERT INTO region_neighbors VALUES (20, 21), (21, 20)");
        jdbc.update("""
            INSERT INTO users (id, login_id, password_hash, nickname, region_id, region_verified_at)
            VALUES (20, 'gangnam20', ?, '강남주민', 20, CURRENT_TIMESTAMP), (21, 'seocho21', ?, '서초주민', 21, CURRENT_TIMESTAMP)
            """, passwords.encode("abcd123!"), passwords.encode("abcd123!"));
        String mine = writePost("마포구 글");
        String gangnam = writePost(login("gangnam20"), "FREE", "강남구 글", "내용");
        String seocho = writePost(login("seocho21"), "FREE", "서초구 글", "내용");

        call(member, get("/api/posts").param("regionId", "20"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(gangnam)));
        call(member, get("/api/posts").param("scope", "near").param("regionId", "20"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", containsInAnyOrder(gangnam, seocho)));
        call(member, get("/api/posts").param("scope", "here"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(mine)));

        call(member, get("/api/posts").param("scope", "all").param("regionId", "20"), null).andExpect(status().isBadRequest());
        call(member, get("/api/posts").param("regionId", "999"), null).andExpect(status().isNotFound());
        call(member, get("/api/posts").param("regionId", "abc"), null).andExpect(status().isNotFound());
        // 글 쓰기 동네는 둘러보기와 상관없이 내 동네
        call(member, get("/api/posts/{id}", mine), null).andExpect(jsonPath("$.region.id").value("2"));
    }

    @Test void searchOrdersTheSameMatchesByLatestViewsPopularityOrRelevance() throws Exception {
        String guide = writePost(member, "FREE", "곰팡이 제거 방법", "곰팡이를 제거할 때는 먼저 환기하세요.");
        String viewed = writePost(member, "FREE", "이사 기록", "곰팡이 제거 업체에 갔어요.");
        String discussed = writePost(member, "FREE", "곰팡이 업체 이야기", "다음 달에 벽지를 제거할 예정이에요.");
        String latest = writePost(member, "FREE", "청소 기록", "곰팡이 제거 얘기를 들었어요.");
        jdbc.update("UPDATE posts SET created_at = '2026-01-01 00:00:00' WHERE id = ?", Long.parseLong(guide));
        jdbc.update("UPDATE posts SET view_count = 100 WHERE id = ?", Long.parseLong(viewed));
        jdbc.update("UPDATE posts SET like_count = 1, comment_count = 4 WHERE id = ?", Long.parseLong(discussed));
        jdbc.update("UPDATE posts SET like_count = 6 WHERE id = ?", Long.parseLong(viewed));

        String query = "곰팡이 제거";
        var match = get("/api/posts").param("scope", "here").param("q", query);
        call(member, match, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[*].id", contains(guide, latest, viewed, discussed)));
        call(member, get("/api/posts").param("scope", "here").param("q", query).param("sort", "latest"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(latest, discussed, viewed, guide)));
        call(member, get("/api/posts").param("scope", "here").param("q", query).param("sort", "views"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(viewed, latest, discussed, guide)));
        call(member, get("/api/posts").param("scope", "here").param("q", query).param("sort", "popular"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(discussed, viewed, latest, guide)));
        call(member, get("/api/posts").param("scope", "here").param("sort", "relevance"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(latest, discussed, viewed, guide)));
        call(member, get("/api/posts").param("sort", "invalid"), null).andExpect(status().isBadRequest());

        String compact = writePost(member, "TIP", "분리수거 요령 50%_!", "요일마다 품목을 확인하세요.");
        writePost(member, "TIP", "분리수거 대조 글 50AX!", "와일드카드 대조 사례입니다.");
        call(member, get("/api/posts").param("scope", "here").param("q", "분리 수거 50%_!"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(compact)));
    }

    @Test void compactKoreanSearchFindsSpacedTitlesAndBodiesWithinTheSelectedScope() throws Exception {
        String guide = writePost(member, "TIP", "층간 소음 상담 안내", "관리실에 먼저 중재를 요청하세요.");
        String incidental = writePost(member, "TIP", "소설 설정", "층간소음 때문에 이사하는 인물입니다.");
        String neighbor = writePost(reporter, "TIP", "층간 소음 대응", "이웃 동네 상담 후기입니다.");
        String deleted = writePost(member, "TIP", "층간 소음 지난 공지", "삭제할 글입니다.");
        writePost(member, "FREE", "층간 소음 이야기", "다른 카테고리입니다.");
        call(member, delete("/api/posts/{id}", deleted), null).andExpect(status().isNoContent());

        var search = get("/api/posts").param("scope", "here").param("category", "TIP").param("q", "층간소음");
        call(member, search, null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[*].id", contains(guide, incidental)));
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", "층간소음").param("sort", "latest"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(neighbor, incidental, guide)));

        String bodyMatch = writePost(member, "TIP", "투명 페트병 배출", "플라스틱은 재활용 품목에 해당합니다.");
        call(member, get("/api/posts").param("scope", "here").param("q", "재활용품"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(bodyMatch)));
        call(admin, get("/api/admin/posts").param("q", "층간소음"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(incidental)));
    }

    @Test void multiwordSearchFindsSpacedCompoundsWithoutDroppingOtherTermsOrFilters() throws Exception {
        String query = "무인택배함 비밀번호";
        String exact = writePost(member, "TIP", query + " 문자 안내", "기사님이 문자를 보냅니다.");
        String spaced = writePost(member, "TIP", "무인 택배함 비밀번호 재발급", "관리실에 문의하세요.");
        String neighbor = writePost(reporter, "TIP", "비밀번호 확인", "이웃 단지 무인 택배함을 이용하는 방법입니다.");
        String hidden = writePost(member, "TIP", "무인 택배함 비밀번호 안내", "숨김 상태의 게시글입니다.");
        jdbc.update("UPDATE posts SET status = 'HIDDEN' WHERE id = ?", Long.parseLong(hidden));
        writePost(member, "FREE", "무인 택배함 비밀번호 공지", "다른 카테고리입니다.");
        writePost(member, "TIP", "무인 택배함 위치", "공용 현관 옆에 있습니다.");
        writePost(member, "TIP", "무인 - 택배함 비밀번호", "문장부호 대조 사례입니다.");
        writePost(member, "TIP", "무인", "택배함 비밀번호 안내입니다.");

        call(member, get("/api/posts").param("scope", "here").param("category", "TIP").param("q", query), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(exact, spaced)))
            .andExpect(jsonPath("$.suggestedQuery").doesNotExist());
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", query).param("sort", "latest"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(neighbor, spaced, exact)));
        call(admin, get("/api/admin/posts").param("q", query), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(exact)));
    }

    @Test void emptySearchSuggestsOnlyCorrectionsThatMatchVisiblePostsInTheSameScope() throws Exception {
        writePost(member, "FREE", "방충망 교체 후기", "우리 동네 자유 글입니다.");
        String guide = writePost(reporter, "TIP", "방충망 교체 안내", "이웃 동네 꿀팁입니다.");

        call(member, get("/api/posts").param("scope", "here").param("category", "TIP").param("q", "방충망 교채"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0))
            .andExpect(jsonPath("$.suggestedQuery").doesNotExist());
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", "방충망 교채"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0))
            .andExpect(jsonPath("$.suggestedQuery").value("방충망 교체"));
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", "방충망 교체"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[*].id", contains(guide)))
            .andExpect(jsonPath("$.suggestedQuery").doesNotExist());
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", "방충망 교채").param("page", "1"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.suggestedQuery").doesNotExist());
        call(admin, get("/api/admin/posts").param("q", "방충망 교채"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.suggestedQuery").doesNotExist());

        call(member, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + guide + "\",\"reason\":\"ABUSE\"}")
            .andExpect(status().isNoContent());
        call(admin, patch("/api/admin/reports").param("targetType", "POST").param("targetId", guide), "{\"status\":\"HIDDEN\"}")
            .andExpect(status().isNoContent());
        call(member, get("/api/posts").param("scope", "near").param("category", "TIP").param("q", "방충망 교채"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.suggestedQuery").doesNotExist());
    }
}
