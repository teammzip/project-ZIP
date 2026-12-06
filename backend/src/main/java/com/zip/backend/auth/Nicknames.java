package com.zip.backend.auth;

import com.zip.backend.common.ApiException;

/** 닉네임 규칙: 앞뒤 공백을 빼고 2~12자 (이모지도 한 글자, DB VARCHAR(12) 도 글자 단위) */
public final class Nicknames {
    private Nicknames() {}

    /** 다듬은 닉네임. 비었거나(null 포함) 길이가 맞지 않으면 400 */
    public static String require(String raw) {
        String value = raw == null ? null : raw.strip();
        int length = value == null ? 0 : value.codePointCount(0, value.length());
        if (length < 2 || length > 12) throw new ApiException(400, "닉네임은 2~12자로 입력해 주세요.");
        return value;
    }
}
