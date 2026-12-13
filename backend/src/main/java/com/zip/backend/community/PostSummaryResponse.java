package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * 공개 게시글 목록·내 글·인기 글·월간 순위의 응답. 본문은 미리보기(preview, 사진·서식 줄을 뺀 앞 120자)만 보내고,
 * 전체 본문은 상세 응답(PostResponse)에서만 보냅니다.
 */
public record PostSummaryResponse(
    String id,
    PostResponse.Region region,
    String category,
    String title,
    String preview,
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
