package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;

public record AdminReportResponse(
    String id,
    String targetType,
    String targetId,
    @JsonInclude(JsonInclude.Include.ALWAYS) String postId,
    Target target,
    String reason,
    String detail,
    Reporter reporter,
    String status,
    String createdAt
) {
    public sealed interface Target permits PostTarget, CommentTarget {}

    public record PostTarget(String title, String author, boolean deleted,
        @JsonInclude(JsonInclude.Include.ALWAYS) String deleteReason) implements Target {}

    public record CommentTarget(String text, String author, boolean deleted,
        @JsonInclude(JsonInclude.Include.ALWAYS) String deleteReason) implements Target {}

    public record Reporter(String id, String nickname) {}
}
