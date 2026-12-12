package com.zip.backend.auth.recovery;

/** 아이디 찾기 · 비밀번호 재설정 1단계의 응답 */
public final class RecoveryResponses {
    private RecoveryResponses() {}

    /** 아이디 찾기 결과 */
    public record FindId(String username) {}

    /** 비밀번호 재설정 1단계 통과 증명. 15분 안에 한 번만 쓸 수 있음 */
    public record PasswordResetToken(String resetToken) {}
}
