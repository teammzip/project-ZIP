package com.zip.backend.support;

import com.fasterxml.jackson.annotation.JsonInclude;

public record InquiryResponse(
    String id,
    String userId,
    String nickname,
    String category,
    String title,
    String content,
    String createdAt,
    @JsonInclude(JsonInclude.Include.ALWAYS) Answer answer
) {
    public record Answer(String content, String createdAt) {}
}
