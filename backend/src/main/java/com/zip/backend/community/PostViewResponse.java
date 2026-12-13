package com.zip.backend.community;

/** 글 조회 기록 결과: 이번 요청으로 조회 수가 올랐는지 */
public record PostViewResponse(boolean counted) {}
