package com.zip.backend.common;

import java.util.regex.Pattern;

/** 주소 · 요청에 들어온 숫자 ID ("1" ~ 19자리, 앞자리 0 없음) */
public final class Ids {
    private Ids() {}

    public static final Pattern ID = Pattern.compile("[1-9][0-9]{0,18}");

    /** 숫자 ID 가 아니면 404 "○○을(를) 찾을 수 없어요." (없는 것과 같은 답으로) */
    public static long parse(String value, String what) {
        if (value == null || !ID.matcher(value).matches()) throw notFound(what);
        return Long.parseLong(value);
    }

    public static ApiException notFound(String what) {
        return new ApiException(404, what + "을(를) 찾을 수 없어요.");
    }
}
