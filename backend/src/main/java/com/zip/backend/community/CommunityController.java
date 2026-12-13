package com.zip.backend.community;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import static com.zip.backend.common.Jwts.userId;

/** 커뮤니티 API (frontend/API.md 7장 · openapi.yaml "커뮤니티"). 모두 로그인 후 요청 */
@RestController
public class CommunityController {
    private final CommunityService community;
    private final PopularSearchTerms searchTerms;

    public CommunityController(CommunityService community, PopularSearchTerms searchTerms) {
        this.community = community;
        this.searchTerms = searchTerms;
    }

    @GetMapping("/api/posts")
    public PostResponse.Page posts(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String scope,
        @RequestParam(required = false) String category, @RequestParam(required = false) String q,
        @RequestParam(required = false) String sort, @RequestParam(defaultValue = "0") int page,
        @RequestParam(required = false) String regionId) {
        return community.posts(userId(jwt), scope, category, q, sort, page, regionId);
    }

    @GetMapping("/api/posts/my-count")
    public PostCountResponse myPostCount(@AuthenticationPrincipal Jwt jwt) {
        return new PostCountResponse(community.myPostCount(userId(jwt)));
    }

    /** 내가 쓴 글 (공개 글, 최신순, 20개씩). /api/posts/{id} 보다 먼저 맞춰지도록 고정 경로 */
    @GetMapping("/api/posts/mine")
    public PostResponse.Page myPosts(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "0") int page) {
        return community.myPosts(userId(jwt), page);
    }

    /** 인기 검색어: 최근 7일 많이 검색한 순 최대 8개 (지금 공개 글로 검색되는 말만) */
    @GetMapping("/api/posts/search-terms")
    public PopularSearchTermsResponse popularSearchTerms() {
        return new PopularSearchTermsResponse(searchTerms.top());
    }

    /** 확정한 검색어 한 번 세기 (Enter · 검색 결과 글 열기 · 인기 검색어 누르기) */
    @PostMapping("/api/posts/search-terms")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recordSearchTerm(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CommunityRequests.SearchTermInput input) {
        searchTerms.record(userId(jwt), input == null ? null : input.term());
    }

    /** "주변 동네" 탭 안내: 내 동네와 이웃 동네 이름 (글 목록 scope=near 와 같은 기준) */
    @GetMapping("/api/posts/neighbors")
    public CommunityNeighborsResponse neighbors(@AuthenticationPrincipal Jwt jwt) { return community.neighbors(userId(jwt)); }

    @GetMapping("/api/posts/popular")
    public List<PostSummaryResponse> popularPosts(@AuthenticationPrincipal Jwt jwt) { return community.popularPosts(userId(jwt)); }

    @GetMapping("/api/posts/trending")
    public List<PostSummaryResponse> trendingPosts(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String scope,
        @RequestParam(required = false) String category, @RequestParam(required = false) String q,
        @RequestParam(required = false) String regionId) {
        return community.trendingPosts(userId(jwt), scope, category, q, regionId);
    }

    @GetMapping("/api/posts/{id}")
    public PostResponse post(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { return community.post(userId(jwt), id); }

    @PostMapping("/api/posts/{id}/views")
    public PostViewResponse recordView(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { return community.recordView(userId(jwt), id); }

    @PostMapping("/api/posts")
    @ResponseStatus(HttpStatus.CREATED)
    public PostResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CommunityRequests.PostInput input) {
        return community.createPost(userId(jwt), input);
    }

    @PatchMapping("/api/posts/{id}")
    public PostResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
        @RequestBody(required = false) CommunityRequests.PostInput input) {
        return community.updatePost(userId(jwt), id, input);
    }

    @DeleteMapping("/api/posts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { community.deletePost(userId(jwt), id); }

    @PutMapping("/api/posts/{id}/like")
    public PostResponse.Like like(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { return community.like(userId(jwt), id, true); }

    @DeleteMapping("/api/posts/{id}/like")
    public PostResponse.Like unlike(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { return community.like(userId(jwt), id, false); }

    @PostMapping("/api/posts/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public PostResponse.Comment addComment(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
        @RequestBody(required = false) CommunityRequests.CommentCreate input) {
        return community.addComment(userId(jwt), id, input);
    }

    @PatchMapping("/api/comments/{id}")
    public PostResponse.Comment updateComment(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
        @RequestBody(required = false) CommunityRequests.CommentUpdate input) {
        return community.updateComment(userId(jwt), id, input);
    }

    @DeleteMapping("/api/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { community.deleteComment(userId(jwt), id); }

    @PostMapping("/api/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void report(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CommunityRequests.ReportInput input) {
        community.report(userId(jwt), input);
    }
}
