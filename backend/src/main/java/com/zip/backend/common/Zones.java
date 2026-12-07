package com.zip.backend.common;

import java.time.ZoneId;

/** 서버가 날짜 · 월 경계를 셀 때 쓰는 기본 시간대 */
public final class Zones {
    private Zones() {}

    public static final ZoneId KOREA = ZoneId.of("Asia/Seoul");
}
