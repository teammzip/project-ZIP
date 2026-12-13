package com.zip.backend.community;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

/**
 * 관리자 커뮤니티 관리 (frontend/API.md 11장 중 게시글 · 신고). /api/admin/** 는 보안 설정에서 ADMIN 만 통과해요.
 * 삭제 사유(?reason=)는 posts · comments 의 delete_reason 에, 지운 운영자는 deleted_by 에 남겨요. 작성자 경고 · 정지는 회원 관리 API 로 따로.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminCommunityController {
    private final CommunityService community;

    public AdminCommunityController(CommunityService community) { this.community = community; }

    private static long adminId(Jwt jwt) { return Jwts.userId(jwt); }

    /** 신고 처리: HIDDEN(내용 삭제) · DISMISSED(문제없음) */
    public record Resolution(String status) {}

    @GetMapping("/posts")
    public AdminPostResponse.Page posts(@RequestParam(required = false) String category,
        @RequestParam(required = false) String regionId, @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "false") boolean reportedOnly, @RequestParam(defaultValue = "0") int page) {
        return community.adminPosts(category, regionId, q, reportedOnly, page);
    }

    @GetMapping("/posts/{id}")
    public AdminPostResponse.Detail post(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return community.adminPost(adminId(jwt), id);
    }

    @DeleteMapping("/posts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePost(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestParam(required = false) String reason) {
        community.adminDeletePost(adminId(jwt), id, reason);
    }

    @DeleteMapping("/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestParam(required = false) String reason) {
        community.adminDeleteComment(adminId(jwt), id, reason);
    }

    @PostMapping("/posts/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public PostResponse.Comment staffComment(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
        @RequestBody(required = false) CommunityRequests.CommentCreate input) {
        return community.adminComment(adminId(jwt), id, input);
    }

    /** 신고 목록 한 쪽 (대상 묶음 size 개씩, 기본 20). status: RECEIVED · DONE · HIDDEN · DISMISSED, 없으면 전부. postId: 그 글과 댓글의 신고만 */
    @GetMapping("/reports")
    public AdminReportResponse.Page reports(@RequestParam(required = false) String status, @RequestParam(required = false) Long postId,
        @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return community.adminReports(status, postId, page, size);
    }

    /** 탭 배지 · 탭 개수 (처리 대기 대상 수, 처리 완료 대상 수) */
    @GetMapping("/reports/counts")
    public AdminReportResponse.Counts reportCounts() { return community.reportCounts(); }

    /** 같은 대상(글 하나 · 댓글 하나)의 접수 중 신고를 한꺼번에 처리 */
    @PatchMapping("/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolveTarget(@AuthenticationPrincipal Jwt jwt, @RequestParam String targetType, @RequestParam String targetId,
        @RequestBody(required = false) Resolution body) {
        community.adminResolve(adminId(jwt), targetType, targetId, body == null ? null : body.status());
    }
}
