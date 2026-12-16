package com.zip.backend.auth;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.IpWindowLimit;
import java.time.Clock;
import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 한 IP 에서 계정을 바꿔 가며 비밀번호를 넣어 보는 시도를 막는다 (계정마다 5회 잠금은 AuthService.login).
 * 실패한 로그인만 센다. 학교 · 회사처럼 IP 를 함께 쓰는 곳에서 정상 로그인이 횟수를 쓰지 않게 하기 위해서다.
 * DB 조회와 비밀번호 계산(BCrypt) 전에 막으려고 트랜잭션 밖에서 확인한다. 소셜 로그인은 이 제한을 거치지 않는다.
 */
@Component
public class LoginIpLimit {
    private final IpWindowLimit limit;
    private final Clock clock;

    public LoginIpLimit(Clock clock, @Value("${zip.auth.login-ip-window-minutes:10}") int windowMinutes,
        @Value("${zip.auth.login-ip-per-window:30}") int perWindow, @Value("${zip.auth.login-ip-per-day:300}") int perDay) {
        this.limit = new IpWindowLimit(Duration.ofMinutes(windowMinutes), perWindow, perDay);
        this.clock = clock;
    }

    public <T> T run(String ip, Supplier<T> login) {
        var at = clock.instant();
        // 먼저 한 칸을 차지해야 동시에 많이 보내도 한도를 넘지 못한다. 실패가 아니면 돌려준다
        switch (limit.acquire(ip, at)) {
            case SHORT_LIMIT -> throw new ApiException(429, "로그인 실패가 너무 많아요. 잠시 뒤에 다시 시도해 주세요.", "LOGIN_IP_LIMIT");
            case DAY_LIMIT -> throw new ApiException(429, "로그인 실패가 너무 많아 이 네트워크에서는 당분간 로그인할 수 없어요. 나중에 다시 시도해 주세요.", "LOGIN_IP_LIMIT");
            case OK -> { }
        }
        boolean failed = false;
        try {
            return login.get();
        } catch (ApiException e) {
            failed = e.status() == 400 || e.status() == 423; // 비밀번호 틀림 · 없는 계정 · 잠긴 계정
            throw e;
        } finally {
            if (!failed) limit.release(ip, at);
        }
    }
}
