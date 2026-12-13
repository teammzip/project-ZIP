package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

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

    /** 신고 목록 한 쪽: 대상 묶음 단위로 자른 신고들과 다음 쪽이 있는지 */
    public record Page(List<AdminReportResponse> items, boolean hasNext) {}

    /** 처리 대기 대상 수 (배지) 와 처리 완료 대상 수 (탭) */
    public record Counts(long pending, long done) {}
}
