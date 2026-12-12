package com.zip.backend.common;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * 모든 실패 응답의 본문 모양: {"message": "...", "code": "..."(선택)}.
 * message 는 화면에 그대로 보이는 한 줄 문장, code 는 화면이 분기할 때만 쓰는 값이며 없으면 키를 보내지 않는다.
 */
public record ApiErrorResponse(
    String message,
    @JsonInclude(JsonInclude.Include.NON_NULL) String code
) {
    public static ApiErrorResponse of(String message) {
        return new ApiErrorResponse(message, null);
    }

    public static ApiErrorResponse of(String message, String code) {
        return new ApiErrorResponse(message, code);
    }
}
