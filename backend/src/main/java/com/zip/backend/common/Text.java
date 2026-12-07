package com.zip.backend.common;

import java.util.regex.Pattern;

/** 입력 글자 검사에 같이 쓰는 패턴 */
public final class Text {
    private Text() {}

    /** 제어 문자 (한 줄 입력: 이름 · 제목 · 검색어 등) */
    public static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");

    /** 줄바꿈 · 탭을 뺀 제어 문자 (여러 줄 입력: 본문 · 메모 · 문의 등) */
    public static final Pattern CONTROL_EXCEPT_LINES = Pattern.compile("[\\p{Cntrl}&&[^\\n\\t]]");
}
