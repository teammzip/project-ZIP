package com.zip.backend.community;

/** 내가 쓴 공개 글 수 (GET /api/posts/my-count) */
public record PostCountResponse(long count) {}
