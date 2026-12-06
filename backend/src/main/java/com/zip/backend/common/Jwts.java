package com.zip.backend.common;

import org.springframework.security.oauth2.jwt.Jwt;

/** 로그인 토큰에서 회원 번호(sub) · 세션 번호(sid) 읽기 (토큰 검증은 SecurityConfiguration 에서 이미 끝남) */
public final class Jwts {
    private Jwts() {}

    public static long userId(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }

    public static long sessionId(Jwt jwt) { return Long.parseLong(jwt.getClaimAsString("sid")); }
}
