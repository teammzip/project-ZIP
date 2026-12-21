package com.zip.backend.auth;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.IpWindowLimit;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 한 IP 에서 계정을 바꿔 가며 비밀번호를 넣어 보는 시도를 막는다 (계정마다 5회 잠금은 AuthService.login).
 * 실패한 로그인만 센다. 학교 · 회사처럼 IP 를 함께 쓰는 곳에서 정상 로그인이 횟수를 쓰지 않게 하기 위해서다.
 * 동시에 많이 보내도 한도를 넘지 못하게 처리 중인 로그인도 한 칸을 차지한다. 그 칸까지 다 찼으면 막지 않고
 * 앞 로그인의 결과를 잠깐 기다린다 (정상 로그인이 몰려도 실패로 세지 않게).
 * DB 조회와 비밀번호 계산(BCrypt) 전에 막으려고 트랜잭션 밖에서 확인한다. 소셜 로그인은 이 제한을 거치지 않는다.
 */
@Component
public class LoginIpLimit {
    private final IpWindowLimit limit;
    private final Clock clock;
    private final Duration maxWait;
    private final int maxWaiting;
    /** IP 마다 처리 중인 로그인 수. 이 값과 waiting 은 this 를 잠그고 읽고 쓴다 */
    private final Map<String, Integer> running = new HashMap<>();
    private int waiting;

    public LoginIpLimit(Clock clock, @Value("${zip.auth.login-ip-window-minutes:10}") int windowMinutes,
        @Value("${zip.auth.login-ip-per-window:30}") int perWindow, @Value("${zip.auth.login-ip-per-day:300}") int perDay,
        @Value("${zip.auth.login-ip-wait-seconds:10}") int waitSeconds, @Value("${zip.auth.login-ip-max-waiting:50}") int maxWaiting) {
        if (waitSeconds < 0 || maxWaiting < 0) throw new IllegalArgumentException("로그인 대기 설정은 0 이상이어야 해요");
        this.limit = new IpWindowLimit(Duration.ofMinutes(windowMinutes), perWindow, perDay);
        this.clock = clock;
        this.maxWait = Duration.ofSeconds(waitSeconds);
        this.maxWaiting = maxWaiting;
    }

    public <T> T run(String ip, Supplier<T> login) {
        var at = enter(ip);
        boolean failed = false;
        try {
            return login.get();
        } catch (ApiException e) {
            failed = e.status() == 400 || e.status() == 423; // 비밀번호 틀림 · 없는 계정 · 잠긴 계정
            throw e;
        } finally {
            leave(ip, at, failed);
        }
    }

    private synchronized Instant enter(String ip) {
        long deadline = System.nanoTime() + maxWait.toNanos();
        while (true) {
            var at = clock.instant();
            var result = limit.acquire(ip, at);
            if (result == IpWindowLimit.Result.OK) {
                running.merge(ip, 1, Integer::sum);
                return at;
            }
            // 처리 중인 로그인이 없으면 자리를 채운 것은 모두 실제 실패다
            if (!running.containsKey(ip)) throw result == IpWindowLimit.Result.DAY_LIMIT
                ? new ApiException(429, "로그인 실패가 너무 많아 이 네트워크에서는 당분간 로그인할 수 없어요. 나중에 다시 시도해 주세요.", "LOGIN_IP_LIMIT")
                : new ApiException(429, "로그인 실패가 너무 많아요. 잠시 뒤에 다시 시도해 주세요.", "LOGIN_IP_LIMIT");
            awaitTurn(deadline);
        }
    }

    /** 기다리는 요청은 서버 스레드를 잡고 있으므로 시간과 개수(서버 전체)를 제한한다 */
    private void awaitTurn(long deadline) {
        long left = deadline - System.nanoTime();
        if (left <= 0 || waiting >= maxWaiting) throw busy();
        waiting++;
        try {
            wait(left / 1_000_000 + 1);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw busy();
        } finally {
            waiting--;
        }
    }

    private synchronized void leave(String ip, Instant at, boolean failed) {
        if (!failed) limit.release(ip, at);
        running.computeIfPresent(ip, (key, count) -> count == 1 ? null : count - 1);
        notifyAll();
    }

    private static ApiException busy() {
        return new ApiException(429, "지금 로그인이 몰려 있어요. 잠시 뒤에 다시 시도해 주세요.", "LOGIN_BUSY");
    }
}
