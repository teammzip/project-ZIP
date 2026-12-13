package com.zip.backend.community;

import static com.zip.backend.common.Zones.KOREA;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 커뮤니티 API (frontend/API.md 7장): 글 · 범위 · 댓글 · 공감 · 신고 · 첨부 · 홈 꿀팁 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/community-fixture.sql"})
class CommunityIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;

    /** 1 = 마포구(2), 2 = 용산구(3, 마포구 이웃), 3 = 동네 없음 */
    @BeforeEach void seed() {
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

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private String write(String token, String category, String title, String body) throws Exception {
        String response = call(token, post("/api/posts"), "{\"category\":\"" + category + "\",\"title\":\"" + title + "\",\"body\":\"" + body + "\"}")
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.id");
    }

    @Test void trendingUsesTheWholeCurrentMonthAndTheFeedFilters() throws Exception {
        var month = YearMonth.now(KOREA);
        var start = month.atDay(1).atStartOfDay(KOREA).toInstant();
        var end = month.plusMonths(1).atDay(1).atStartOfDay(KOREA).toInstant();
        monthlyPost(100, 1, 2, "FREE", "전월 최다 공감", "VISIBLE", 100, 0, start.minusSeconds(1));
        monthlyPost(101, 1, 2, "FREE", "이번 달 최다 반응", "VISIBLE", 2, 8, start);
        monthlyPost(102, 1, 2, "FREE", "다음 달 글", "VISIBLE", 100, 0, end);
        monthlyPost(103, 1, 2, "FREE", "숨김 글", "HIDDEN", 100, 0, start.plusSeconds(1));
        monthlyPost(104, 1, 2, "FREE", "삭제 글", "DELETED", 100, 0, start.plusSeconds(1));
        monthlyPost(105, 2, 3, "FREE", "이웃 동네 소식", "VISIBLE", 30, 0, start.plusSeconds(1));
        monthlyPost(106, 1, 2, "TIP", "이번 달 꿀팁", "VISIBLE", 25, 0, start.plusSeconds(1));
        for (int i = 0; i < 22; i++) {
            monthlyPost(110 + i, 1, 2, "FREE", "최근 소식 " + i, "VISIBLE", 1, 0, start.plusSeconds(2 + i));
        }

        String path = "/api/posts/trending";
        String token = login("mapo01");
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        call(token, get(path).param("scope", "here").param("category", "FREE"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5))
            .andExpect(jsonPath("$[0].id").value("101")).andExpect(jsonPath("$[1].id").value("131"));
        call(token, get(path).param("scope", "near"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value("105")).andExpect(jsonPath("$[1].id").value("106"));
        call(token, get(path).param("scope", "all").param("q", "꿀팁"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value("106"));
        call(token, get(path).param("regionId", "3"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value("105"));
        call(token, get(path).param("scope", "all").param("regionId", "3"), null).andExpect(status().isBadRequest());
        call(token, get(path).param("regionId", "999999"), null).andExpect(status().isNotFound());
        call(login("nowhere1"), get(path).param("scope", "here"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
    }

    private void monthlyPost(long id, long owner, long region, String category, String title, String status,
        int likes, int comments, Instant createdAt) {
        jdbc.update("""
            INSERT INTO posts (id, user_id, region_id, category, title, body, status, like_count, comment_count, created_at)
            VALUES (?, ?, ?, ?, ?, '검증 본문', ?, ?, ?, ?)
            """, id, owner, region, category, title, status, likes, comments, Timestamp.from(createdAt));
    }

    @Test void myPostCountUsesTheSignedInAccountAcrossLogins() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String visible = write(mapo, "FREE", "첫 번째 글", "내용");
        String hidden = write(mapo, "TIP", "숨김 글", "내용");
        String deleted = write(mapo, "FREE", "삭제한 글", "내용");
        write(mapo, "TOWN", "두 번째 글", "내용");
        write(yongsan, "TIP", "다른 회원 글", "내용");
        jdbc.update("UPDATE posts SET status = 'HIDDEN' WHERE id = ?", Long.parseLong(hidden));
        call(mapo, delete("/api/posts/{id}", deleted), null).andExpect(status().isNoContent());
        call(yongsan, post("/api/posts/{id}/comments", visible), "{\"body\":\"댓글이에요\"}").andExpect(status().isCreated());

        String path = "/api/posts/my-count";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        call(mapo, get(path).param("userId", "2"), null).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(2));
        call(yongsan, get(path), null).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(1));
        String secondMapoLogin = login("mapo01");
        call(secondMapoLogin, get(path), null).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(2));
        call(login("nowhere1"), get(path), null).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(0));

        call(secondMapoLogin, delete("/api/posts/{id}", visible), null).andExpect(status().isNoContent());
        call(secondMapoLogin, get(path), null).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(1));
    }

    /** 내가 쓴 글 목록: 내 공개 글만 최신순, 개수와 같은 범위, 20개씩 */
    @Test void myPostsListOnlyMyVisiblePostsNewestFirstWithPaging() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String first = write(mapo, "FREE", "마포 첫 글", "내용");
        String second = write(mapo, "TIP", "마포 둘째 글", "내용");
        write(yongsan, "FREE", "용산 글", "내용");
        mvc.perform(get("/api/posts/mine")).andExpect(status().isUnauthorized());
        call(mapo, get("/api/posts/mine"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[0].id").value(second)).andExpect(jsonPath("$.items[1].id").value(first))
            .andExpect(jsonPath("$.items[0].mine").value(true)).andExpect(jsonPath("$.hasNext").value(false));
        call(mapo, delete("/api/posts/{id}", first), null).andExpect(status().isNoContent());
        call(mapo, get("/api/posts/mine"), null).andExpect(jsonPath("$.items.length()").value(1));
        call(login("nowhere1"), get("/api/posts/mine"), null).andExpect(jsonPath("$.items.length()").value(0));
        for (int i = 0; i < 20; i++) write(yongsan, "FREE", "용산 글 " + i, "내용");
        call(yongsan, get("/api/posts/mine"), null).andExpect(jsonPath("$.items.length()").value(20)).andExpect(jsonPath("$.hasNext").value(true));
        call(yongsan, get("/api/posts/mine").param("page", "1"), null).andExpect(jsonPath("$.items.length()").value(1));
        call(yongsan, get("/api/posts/mine").param("page", "-1"), null).andExpect(status().isBadRequest());
    }

    /** 닉네임은 글 · 댓글에 따로 저장하지 않고 회원 표에서 읽어요 → 바꾸면 예전 글 · 댓글 · 목록에도 새 닉네임 */
    @Test void nicknameChangeShowsOnEarlierPostsAndComments() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String id = write(mapo, "FREE", "닉네임 바꾸기 전 글", "내용");
        call(mapo, post("/api/posts/{id}/comments", id), "{\"body\":\"바꾸기 전 댓글\"}").andExpect(status().isCreated());
        call(mapo, patch("/api/auth/me"), "{\"nickname\":\"새마포\"}").andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("새마포"));

        call(yongsan, get("/api/posts/{id}", id), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.author.nickname").value("새마포"))
            .andExpect(jsonPath("$.comments[0].author.nickname").value("새마포"));
        call(yongsan, get("/api/posts").param("scope", "near"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[?(@.id == '" + id + "')].author.nickname").value("새마포"));
        call(mapo, get("/api/posts/mine"), null).andExpect(jsonPath("$.items[0].author.nickname").value("새마포"));
    }

    @Test void neighborsShowMyRegionAndNeighborNames() throws Exception {
        // 마포구(2) 이웃: 용산구(3, community-fixture) + 다른 시 · 도의 고양시 → 같은 시 · 도 먼저
        jdbc.update("INSERT INTO regions (id, parent_id, name, level) VALUES (20, NULL, '경기도', 1), (21, 20, '고양시', 2)");
        jdbc.update("INSERT INTO region_neighbors VALUES (2, 21), (21, 2)");
        call(login("mapo01"), get("/api/posts/neighbors"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                {"region":{"id":"2","name":"마포구","sido":"서울특별시"},
                 "neighbors":[{"id":"3","name":"용산구","sido":"서울특별시"},{"id":"21","name":"고양시","sido":"경기도"}]}
                """, JsonCompareMode.STRICT));
        // 동네가 없으면 region 은 null, 이웃도 없음
        call(login("nowhere1"), get("/api/posts/neighbors"), null).andExpect(status().isOk())
            .andExpect(content().json("{\"region\":null,\"neighbors\":[]}", JsonCompareMode.STRICT));
        jdbc.update("UPDATE users SET region_id = 1 WHERE id = 3");
        call(login("nowhere1"), get("/api/posts/neighbors"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                {"region":{"id":"1","name":"서울특별시","sido":null},"neighbors":[]}
                """, JsonCompareMode.STRICT));
        mvc.perform(get("/api/posts/neighbors")).andExpect(status().isUnauthorized());
    }

    @Test void writeReadAndScopes() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1"), nowhere = login("nowhere1");
        String id = write(mapo, "TIP", "  곰팡이 제거 꿀팁 ", "락스 희석해서 닦아요");
        write(yongsan, "FREE", "용산 이야기", "안녕하세요");

        call(mapo, get("/api/posts/{id}", id), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("곰팡이 제거 꿀팁")).andExpect(jsonPath("$.category").value("TIP"))
            .andExpect(jsonPath("$.region.name").value("서울특별시 마포구")).andExpect(jsonPath("$.author.nickname").value("마포주민"))
            .andExpect(jsonPath("$.mine").value(true)).andExpect(jsonPath("$.comments.length()").value(0))
            .andExpect(jsonPath("$.attachments.length()").value(0));
        call(yongsan, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.mine").value(false));

        call(mapo, get("/api/posts").param("scope", "here"), null).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].title").value("곰팡이 제거 꿀팁")).andExpect(jsonPath("$.hasNext").value(false));
        call(mapo, get("/api/posts").param("scope", "near"), null).andExpect(jsonPath("$.items.length()").value(2));
        call(mapo, get("/api/posts").param("scope", "all").param("category", "FREE"), null).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].title").value("용산 이야기"));
        call(mapo, get("/api/posts").param("q", "락스"), null).andExpect(jsonPath("$.items.length()").value(1));
        // 동네가 없으면 우리 동네 글은 비어 있고, 글쓰기는 막힘
        call(nowhere, get("/api/posts").param("scope", "here"), null).andExpect(jsonPath("$.items.length()").value(0))
            .andExpect(jsonPath("$.hasNext").value(false));
        call(nowhere, get("/api/posts").param("scope", "all"), null).andExpect(jsonPath("$.items.length()").value(2));
        call(nowhere, post("/api/posts"), "{\"category\":\"FREE\",\"title\":\"제목\",\"body\":\"내용\"}")
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("REGION_REQUIRED"));
    }

    @Test void searchPagePreservesSortedRowsAndOmitsDetailFields() throws Exception {
        String mapo = login("mapo01");
        for (int id = 1; id <= 21; id++) {
            jdbc.update("""
                INSERT INTO posts (id,user_id,region_id,category,title,body,view_count)
                VALUES (?,1,2,'TIP','곰팡이 제거','청소 방법',?)
                """, id, 22 - id);
        }

        call(mapo, get("/api/posts").param("scope", "here").param("category", "TIP")
            .param("q", "곰팡이 청소").param("sort", "views"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.hasNext").value(true))
            .andExpect(jsonPath("$.items.length()").value(20))
            .andExpect(jsonPath("$.items[0].id").value("1")).andExpect(jsonPath("$.items[0].views").value(21))
            .andExpect(jsonPath("$.items[0].comments").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].attachments").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[19].id").value("20"));
        call(mapo, get("/api/posts").param("scope", "here").param("category", "TIP")
            .param("q", "곰팡이 청소").param("sort", "views").param("page", "1"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.hasNext").value(false))
            .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].id").value("21"));
    }

    /** 블로그형 본문의 표시 줄("[사진 N]", "[가운데 · 크게]" …)은 검색되지 않고, 줄 중간의 괄호 글자와 표시 안의 글은 검색됨 */
    @Test void searchIgnoresEditorMarkerLines() throws Exception {
        String mapo = login("mapo01");
        jdbc.update("""
            INSERT INTO posts (id,user_id,region_id,category,title,body) VALUES
            (1,1,2,'TIP','꾸민 글',?), (2,1,2,'FREE','괄호 글',?), (3,1,2,'FREE','모르는 괄호',?)
            """, "[사진 1]\n[가운데 · 크게 · 인용]\n곰팡이 없애는 법\n[/가운데 · 크게 · 인용]\r\n  [제목]  \n세탁조\n[/제목]\n[사진 2]",
            "본문에 [가운데] 정렬 질문 · 사진 크게 보기", "[사진 한 장]");
        for (String q : new String[] {"사진", "가운데", "크게", "인용", "제목"}) {
            for (String sort : new String[] {"latest", "relevance"}) {
                var result = call(mapo, get("/api/posts").param("q", q).param("sort", sort), null).andExpect(status().isOk());
                if (q.equals("인용") || q.equals("제목")) result.andExpect(jsonPath("$.items.length()").value(0));
                else result.andExpect(jsonPath("$.items[?(@.id == '1')]").isEmpty());
            }
        }
        call(mapo, get("/api/posts").param("q", "사진"), null).andExpect(jsonPath("$.items.length()").value(2));
        call(mapo, get("/api/posts").param("q", "곰팡이 세탁조").param("sort", "relevance"), null)
            .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].id").value("1"));
        call(mapo, get("/api/posts").param("q", "없애는법"), null)
            .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].id").value("1"));
        // 본문은 그대로 저장 · 응답
        call(mapo, get("/api/posts/{id}", "1"), null).andExpect(jsonPath("$.body").value(org.hamcrest.Matchers.startsWith("[사진 1]\n")));
    }

    @Test void listShowsPreviewWithoutDisplayLinesAndDetailKeepsFullBody() throws Exception {
        String mapo = login("mapo01");
        String long200 = "가".repeat(200);
        jdbc.update("INSERT INTO posts (id,user_id,region_id,category,title,body) VALUES (4,1,2,'TIP','긴 글',?)",
            "[사진 1]\n[가운데]\n" + long200 + "\n[/가운데]");
        call(mapo, get("/api/posts").param("scope", "all"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.items[?(@.id == '4')].preview").value(org.hamcrest.Matchers.hasItem("가".repeat(120))))
            .andExpect(jsonPath("$.items[?(@.id == '4')].body").doesNotHaveJsonPath());
        call(mapo, get("/api/posts/{id}", "4"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.body").value(org.hamcrest.Matchers.startsWith("[사진 1]\n[가운데]\n")));
    }

    @Test void invalidInputIsRejected() throws Exception {
        String mapo = login("mapo01");
        for (String body : new String[] {"{}", "{\"category\":\"NEWS\",\"title\":\"t\",\"body\":\"b\"}",
            "{\"category\":\"FREE\",\"title\":\"   \",\"body\":\"b\"}", "{\"category\":\"FREE\",\"title\":\"" + "가".repeat(101) + "\",\"body\":\"b\"}",
            "{\"category\":\"FREE\",\"title\":\"t\",\"body\":\"" + "가".repeat(2001) + "\"}", "{\"category\":\"FREE\",\"title\":\"a\\nb\",\"body\":\"b\"}"}) {
            call(mapo, post("/api/posts"), body).andExpect(status().isBadRequest());
        }
        call(mapo, get("/api/posts").param("scope", "city"), null).andExpect(status().isBadRequest());
        call(mapo, get("/api/posts/{id}", "abc"), null).andExpect(status().isNotFound());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM posts", Integer.class));
    }

    @Test void onlyAuthorCanEditOrDeleteAndDeletedPostsDisappear() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String id = write(mapo, "FREE", "원래 제목", "내용");
        call(yongsan, patch("/api/posts/{id}", id), "{\"category\":\"FREE\",\"title\":\"바꿈\",\"body\":\"x\"}").andExpect(status().isForbidden());
        call(yongsan, delete("/api/posts/{id}", id), null).andExpect(status().isForbidden());
        call(mapo, patch("/api/posts/{id}", id), "{\"category\":\"QUESTION\",\"title\":\"고친 제목\",\"body\":\"고친 내용\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("고친 제목")).andExpect(jsonPath("$.category").value("QUESTION"));
        call(mapo, delete("/api/posts/{id}", id), null).andExpect(status().isNoContent());
        // 본인 삭제: 지운 사람 = 본인, 사유 없음
        assertEquals(1L, jdbc.queryForObject("SELECT deleted_by FROM posts", Long.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM posts WHERE delete_reason IS NOT NULL", Integer.class));
        call(mapo, get("/api/posts/{id}", id), null).andExpect(status().isNotFound());
        call(mapo, get("/api/posts"), null).andExpect(jsonPath("$.items.length()").value(0));
        assertEquals("DELETED", jdbc.queryForObject("SELECT status FROM posts", String.class));
    }

    @Test void likesAndCommentsKeepCounts() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String id = write(mapo, "FREE", "공감 테스트", "내용");
        call(yongsan, put("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":true,\"likes\":1}", JsonCompareMode.STRICT));
        call(yongsan, put("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":true,\"likes\":1}", JsonCompareMode.STRICT));
        call(mapo, put("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":true,\"likes\":2}", JsonCompareMode.STRICT));
        call(yongsan, delete("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":false,\"likes\":1}", JsonCompareMode.STRICT));
        call(mapo, delete("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":false,\"likes\":0}", JsonCompareMode.STRICT));
        call(mapo, delete("/api/posts/{id}/like", id), null).andExpect(status().isOk())
            .andExpect(content().json("{\"liked\":false,\"likes\":0}", JsonCompareMode.STRICT));
        call(yongsan, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.liked").value(false))
            .andExpect(jsonPath("$.likes").value(0));

        String response = call(yongsan, post("/api/posts/{id}/comments", id), "{\"body\":\" 감사해요! \"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.body").value("감사해요!")).andExpect(jsonPath("$.mine").value(true))
            .andExpect(jsonPath("$.parentId").value(org.hamcrest.Matchers.nullValue()))
            .andReturn().getResponse().getContentAsString();
        String commentId = JsonPath.read(response, "$.id");
        call(mapo, post("/api/posts/{id}/comments", id), "{\"body\":\"고마워요\"}").andExpect(status().isCreated());
        call(mapo, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.commentCount").value(2))
            .andExpect(jsonPath("$.comments[0].body").value("감사해요!")).andExpect(jsonPath("$.comments[0].mine").value(false));
        call(mapo, patch("/api/comments/{id}", commentId), "{\"body\":\"남의 댓글\"}").andExpect(status().isForbidden());
        call(yongsan, patch("/api/comments/{id}", commentId), "{\"body\":\"고친 댓글\"}").andExpect(jsonPath("$.body").value("고친 댓글"));
        call(yongsan, post("/api/posts/{id}/comments", id), "{\"body\":\"" + "가".repeat(201) + "\"}").andExpect(status().isBadRequest());
        call(yongsan, delete("/api/comments/{id}", commentId), null).andExpect(status().isNoContent());
        call(mapo, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.commentCount").value(1)).andExpect(jsonPath("$.comments.length()").value(1));
    }

    @Test void reportsCopyTargetAndBlockDuplicatesAndOwnTargets() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String id = write(mapo, "FREE", "광고 글", "사세요");
        call(yongsan, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + id + "\",\"reason\":\"AD_ILLEGAL\",\"detail\":\"\"}")
            .andExpect(status().isNoContent());
        assertEquals("광고 글", jdbc.queryForObject("SELECT target_text_snapshot FROM reports", String.class));
        assertEquals("마포주민", jdbc.queryForObject("SELECT target_author_snapshot FROM reports", String.class));
        call(yongsan, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.reported").value(true));
        call(yongsan, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + id + "\",\"reason\":\"ABUSE\"}").andExpect(status().isConflict());
        call(mapo, post("/api/reports"), "{\"targetType\":\"POST\",\"targetId\":\"" + id + "\",\"reason\":\"ABUSE\"}").andExpect(status().isBadRequest());
        call(yongsan, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"999\",\"reason\":\"ABUSE\"}").andExpect(status().isNotFound());
        String commentId = JsonPath.read(call(mapo, post("/api/posts/{id}/comments", id), "{\"body\":\"욕설\"}").andReturn().getResponse().getContentAsString(), "$.id");
        call(yongsan, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + commentId + "\",\"reason\":\"OTHER\"}").andExpect(status().isBadRequest());
        call(yongsan, post("/api/reports"), "{\"targetType\":\"COMMENT\",\"targetId\":\"" + commentId + "\",\"reason\":\"OTHER\",\"detail\":\"불쾌해요\"}")
            .andExpect(status().isNoContent());
        call(yongsan, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.comments[0].reported").value(true));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM reports", Integer.class));
    }

    @Test void attachmentsMustBeMyImagesAndRemovedOnesAreDeleted() throws Exception {
        String mapo = login("mapo01");
        jdbc.update("""
            INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes) VALUES
            (40, 1, 'a.png', '/api/files/content/a', 'image/png', 1000), (41, 1, 'b.jpg', '/api/files/content/b', 'image/jpeg', 2000),
            (42, 2, 'other.png', '/api/files/content/c', 'image/png', 1000), (43, 1, 'big.png', '/api/files/content/d', 'image/png', 21000000)
            """);
        String id = JsonPath.read(call(mapo, post("/api/posts"), "{\"category\":\"TIP\",\"title\":\"사진\",\"body\":\"전후\",\"attachmentIds\":[\"41\",\"40\"]}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.attachments[0].id").value("41")).andExpect(jsonPath("$.attachments[1].name").value("a.png"))
            .andReturn().getResponse().getContentAsString(), "$.id");
        call(mapo, post("/api/posts"), "{\"category\":\"TIP\",\"title\":\"남의 파일\",\"body\":\"x\",\"attachmentIds\":[\"42\"]}").andExpect(status().isBadRequest());
        call(mapo, post("/api/posts"), "{\"category\":\"TIP\",\"title\":\"재사용\",\"body\":\"x\",\"attachmentIds\":[\"40\"]}").andExpect(status().isBadRequest());
        call(mapo, post("/api/posts"), "{\"category\":\"TIP\",\"title\":\"큰 파일\",\"body\":\"x\",\"attachmentIds\":[\"43\"]}").andExpect(status().isBadRequest());
        // 수정에서 뺀 첨부는 연결이 끊기고 지운 것으로 표시
        call(mapo, patch("/api/posts/{id}", id), "{\"category\":\"TIP\",\"title\":\"사진\",\"body\":\"전후\",\"attachmentIds\":[\"40\"]}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.attachments.length()").value(1));
        assertNotNull(jdbc.queryForObject("SELECT deleted_at FROM uploaded_files WHERE id = 41", java.sql.Timestamp.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM post_attachments", Integer.class));
    }

    /** 목록 · 내 글 · 인기 글 요약은 첨부 대신 첫 사진 주소(thumbnail)만, 사진이 없으면 null */
    @Test void summariesCarryTheFirstImageAsThumbnail() throws Exception {
        String mapo = login("mapo01");
        jdbc.update("""
            INSERT INTO uploaded_files (id, user_id, original_name, storage_url, mime_type, size_bytes) VALUES
            (50, 1, 'a.png', '/api/files/content/first', 'image/png', 1000), (51, 1, 'b.jpg', '/api/files/content/second', 'image/jpeg', 2000)
            """);
        String photo = JsonPath.read(call(mapo, post("/api/posts"), "{\"category\":\"TIP\",\"title\":\"사진 글\",\"body\":\"[사진 1]\",\"attachmentIds\":[\"51\",\"50\"]}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.thumbnail").value("/api/files/content/second"))
            .andReturn().getResponse().getContentAsString(), "$.id");
        write(mapo, "FREE", "글만", "내용");
        call(mapo, post("/api/posts/{id}/comments", photo), "{\"body\":\"사진을 확인했어요\"}").andExpect(status().isCreated());
        call(mapo, put("/api/posts/{id}/like", photo), null).andExpect(status().isOk());
        String detail = call(mapo, get("/api/posts/{id}", photo), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.attachments.length()").value(2)).andExpect(jsonPath("$.comments.length()").value(1))
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> expectedSummary = new LinkedHashMap<>(JsonPath.<Map<String, Object>>read(detail, "$"));
        expectedSummary.remove("attachments");
        expectedSummary.remove("comments");
        // 목록은 사진 줄만 있는 본문의 미리보기(빈 문자열)를 보내고 전체 body 는 빼요
        expectedSummary.remove("body");
        expectedSummary.put("preview", "");
        for (String path : new String[] {"/api/posts", "/api/posts/mine", "/api/posts/popular", "/api/posts/trending"}) {
            String response = call(mapo, get(path), null).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            List<Map<String, Object>> rows = JsonPath.read(response, path.equals("/api/posts") || path.equals("/api/posts/mine") ? "$.items" : "$");
            assertEquals(expectedSummary, rows.stream().filter(row -> photo.equals(row.get("id"))).findFirst().orElseThrow());
            var withoutPhoto = rows.stream().filter(row -> "글만".equals(row.get("title"))).findFirst().orElseThrow();
            assertTrue(withoutPhoto.containsKey("thumbnail"));
            assertEquals(null, withoutPhoto.get("thumbnail"));
        }
        call(mapo, get("/api/posts"), null).andExpect(jsonPath("$.items[0].attachments").doesNotHaveJsonPath());
        // 첫 사진을 빼면 다음 사진으로
        call(mapo, patch("/api/posts/{id}", photo), "{\"category\":\"TIP\",\"title\":\"사진 글\",\"body\":\"[사진 1]\",\"attachmentIds\":[\"50\"]}")
            .andExpect(status().isOk());
        call(mapo, get("/api/posts"), null).andExpect(jsonPath("$.items[?(@.id == '" + photo + "')].thumbnail").value("/api/files/content/first"));
    }

    @Test void ranksVisiblePostsFromTheViewersRegionByViews() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1"), nowhere = login("nowhere1");
        String first = write(mapo, "FREE", "가장 많이 본 글", "내용");
        String older = write(mapo, "TIP", "이전 글", "내용");
        String newer = write(mapo, "QUESTION", "새 글", "내용");
        write(mapo, "TOWN", "조회 없는 글", "내용");
        String hidden = write(mapo, "TIP", "숨긴 글", "내용");
        String other = write(yongsan, "TIP", "다른 동네 글", "내용");
        jdbc.update("UPDATE posts SET view_count = 50 WHERE id IN (?, ?)", Long.parseLong(hidden), Long.parseLong(other));
        jdbc.update("UPDATE posts SET created_at = '2026-01-01 00:00:00' WHERE id = ?", Long.parseLong(older));
        call(mapo, delete("/api/posts/{id}", hidden), null).andExpect(status().isNoContent());

        mvc.perform(post("/api/posts/{id}/views", first)).andExpect(status().isUnauthorized());
        call(mapo, post("/api/posts/{id}/views", hidden), null).andExpect(status().isNotFound());
        call(mapo, get("/api/posts/{id}", first), null).andExpect(jsonPath("$.views").value(0));
        // 내 글은 세지 않음
        call(mapo, post("/api/posts/{id}/views", first), null).andExpect(status().isOk()).andExpect(jsonPath("$.counted").value(false));
        for (String id : new String[] {first, newer, older}) {
            call(yongsan, post("/api/posts/{id}/views", id), null).andExpect(jsonPath("$.counted").value(true));
        }
        // 같은 날 다시 열면 그대로, 다른 회원이 열면 올라감
        call(yongsan, post("/api/posts/{id}/views", first), null).andExpect(jsonPath("$.counted").value(false));
        call(nowhere, post("/api/posts/{id}/views", first), null).andExpect(jsonPath("$.counted").value(true));
        call(mapo, get("/api/posts/{id}", newer), null).andExpect(jsonPath("$.views").value(1));
        // 어제 기록만 있으면 오늘 다시 셈
        jdbc.update("UPDATE post_views SET view_date = DATEADD('DAY', -1, view_date) WHERE post_id = ?", Long.parseLong(older));
        call(yongsan, post("/api/posts/{id}/views", older), null).andExpect(jsonPath("$.counted").value(true));
        jdbc.update("UPDATE posts SET view_count = 1 WHERE id = ?", Long.parseLong(older));
        call(mapo, get("/api/posts/popular"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(3))
            .andExpect(jsonPath("$[0].id").value(first)).andExpect(jsonPath("$[0].views").value(2))
            .andExpect(jsonPath("$[1].id").value(newer)).andExpect(jsonPath("$[2].id").value(older));
        call(nowhere, get("/api/posts/popular"), null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test void repliesAreOneLevelDeepAndStayWithTheirPost() throws Exception {
        String mapo = login("mapo01"), yongsan = login("yongsan1");
        String id = write(mapo, "QUESTION", "세탁방 추천", "어디가 좋아요?");
        String other = write(mapo, "FREE", "다른 글", "내용");
        String top = JsonPath.read(call(yongsan, post("/api/posts/{id}/comments", id), "{\"body\":\"합정역 근처요\"}")
            .andReturn().getResponse().getContentAsString(), "$.id");
        String reply = JsonPath.read(call(mapo, post("/api/posts/{id}/comments", id), "{\"body\":\"감사해요!\",\"parentId\":\"" + top + "\"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.parentId").value(top)).andReturn().getResponse().getContentAsString(), "$.id");
        call(mapo, patch("/api/comments/{id}", reply), "{\"body\":\" 수정한 답글 \"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.body").value("수정한 답글"))
            .andExpect(jsonPath("$.parentId").value(top));
        call(mapo, patch("/api/comments/{id}", reply), "{\"body\":\"기존 요청으로 수정\",\"parentId\":\"99999\"}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.body").value("기존 요청으로 수정"))
            .andExpect(jsonPath("$.parentId").value(top));
        call(mapo, patch("/api/comments/{id}", reply), "{\"body\":\"" + "가".repeat(201) + "\"}")
            .andExpect(status().isBadRequest());
        // 답글에 단 답글은 같은 묶음(맨 위 댓글)으로
        call(yongsan, post("/api/posts/{id}/comments", id), "{\"body\":\"천만에요\",\"parentId\":\"" + reply + "\"}")
            .andExpect(status().isCreated()).andExpect(jsonPath("$.parentId").value(top));
        call(mapo, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.commentCount").value(3))
            .andExpect(jsonPath("$.comments[0].parentId").isEmpty()).andExpect(jsonPath("$.comments[2].parentId").value(top));
        // 다른 글의 댓글 · 없는 댓글에는 답글 불가
        call(mapo, post("/api/posts/{id}/comments", other), "{\"body\":\"x\",\"parentId\":\"" + top + "\"}").andExpect(status().isBadRequest());
        call(mapo, post("/api/posts/{id}/comments", id), "{\"body\":\"x\",\"parentId\":\"99999\"}").andExpect(status().isNotFound());
        // 맨 위 댓글을 지워도 답글은 남음 (화면은 "삭제된 댓글"로 묶어 보여 줌)
        call(yongsan, delete("/api/comments/{id}", top), null).andExpect(status().isNoContent());
        call(mapo, get("/api/posts/{id}", id), null).andExpect(jsonPath("$.comments.length()").value(2))
            .andExpect(jsonPath("$.comments[0].parentId").value(top));
    }
}
