package com.zip.backend.auth.emailcheck;

/** 이메일 인증 확인의 응답. verificationToken 은 한 번만 쓰는 값 (가입 · 아이디 찾기 · 재설정 요청에 함께 보냄). */
public final class EmailCheckResponses {
    private EmailCheckResponses() {}

    public record Verified(String verificationToken) {}
}
