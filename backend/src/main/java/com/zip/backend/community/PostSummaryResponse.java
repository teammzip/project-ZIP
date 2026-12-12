package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;

/** 공개 게시글 목록·내 글·인기 글·월간 순위의 응답. */
public record PostSummaryResponse(
    String id,
    PostResponse.Region region,
    String category,
    String title,
    String body,
    PostResponse.Author author,
    boolean mine,
    String createdAt,
    String updatedAt,
    int likes,
    boolean liked,
    boolean reported,
    int commentCount,
    long views,
    boolean homeTip,
    @JsonInclude(JsonInclude.Include.ALWAYS) String thumbnail
) {}
