package com.zip.backend.moderation;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public final class ModerationResponse {
    private ModerationResponse() {}

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Stats(long members, long suspended, long totalBans, long totalWarns, long posts, long comments) {}

    public record MemberPage(List<Member> items, boolean hasNext) {}

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Member(
        String id,
        String nickname,
        String username,
        String provider,
        String joinedAt,
        int posts,
        int comments,
        int warns,
        int bans,
        String status,
        String until,
        boolean permanent
    ) {}

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record AdminSanction(
        String id,
        String type,
        Long days,
        String reason,
        String startsAt,
        String endsAt,
        String revokedAt,
        String revokeReason,
        String by
    ) {}

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record PersonalSanction(
        String id,
        String type,
        Long days,
        String reason,
        String at,
        boolean revoked
    ) {}

    /** 운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰 (내 정보의 내역 창).
     * postId: 글이면 그 글, 댓글이면 댓글이 달린 글, 리뷰는 null. postVisible: 그 글이 지금 보여 열 수 있는지 */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ModeratedContent(
        String type,
        String action,
        String text,
        String placeName,
        String postId,
        boolean postVisible,
        String reason,
        String at
    ) {}
}
