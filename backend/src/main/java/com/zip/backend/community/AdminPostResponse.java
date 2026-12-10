package com.zip.backend.community;

import java.util.List;

public final class AdminPostResponse {
    private AdminPostResponse() {}

    public record Summary(String id, PostResponse.Region region, String category, String title, PostResponse.Author author,
        String createdAt, int likes, int commentCount, long reportCount) {}

    public record Page(List<Summary> items, boolean hasNext) {}

    public record Detail(String id, String title, PostResponse.Author author, String body,
        List<PostResponse.Attachment> attachments, List<PostResponse.Comment> comments) {}
}
