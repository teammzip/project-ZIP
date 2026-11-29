package com.zip.backend.moderation;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public final class ModerationResponse {
    private ModerationResponse() {}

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
}
