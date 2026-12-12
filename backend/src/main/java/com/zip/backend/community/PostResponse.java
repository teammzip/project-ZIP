package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** 공개 게시글 상세·등록·수정 응답. 댓글과 첨부는 항상 배열로 반환한다. */
public record PostResponse(
    String id,
    Region region,
    String category,
    String title,
    String body,
    Author author,
    boolean mine,
    String createdAt,
    String updatedAt,
    int likes,
    boolean liked,
    boolean reported,
    int commentCount,
    long views,
    boolean homeTip,
    /** 첫 사진 첨부의 주소 (목록 사진용, 사진이 없으면 null) */
    @JsonInclude(JsonInclude.Include.ALWAYS) String thumbnail,
    List<Attachment> attachments,
    List<Comment> comments
) {
    public record Page(List<PostSummaryResponse> items, boolean hasNext,
        @JsonInclude(JsonInclude.Include.NON_NULL) String suggestedQuery) {
        public Page(List<PostSummaryResponse> items, boolean hasNext) { this(items, hasNext, null); }
    }

    public record Region(String id, String name) {}

    public record Author(String id, String nickname) {}

    public record Like(boolean liked, int likes) {}

    public record Attachment(String id, String name, String type, long size, String url) {}

    public record Comment(String id, Author author, String body, boolean mine, boolean reported, boolean staff,
        @JsonInclude(JsonInclude.Include.ALWAYS) String parentId, String createdAt) {}
}
