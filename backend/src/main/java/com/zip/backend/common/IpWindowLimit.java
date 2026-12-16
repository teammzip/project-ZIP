package com.zip.backend.common;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 접속한 곳(IP)마다 "짧은 시간 N번 · 하루 M번"까지만 허락하는 메모리 제한.
 * 로그인 전 API(인증 메일 등)는 회원으로 구분할 수 없어서 IP 로 센다. 서버를 다시 켜면 처음부터 셈(남용 방지용이라 충분).
 * 서버가 여러 대면 각자 따로 세요. 프록시 뒤에서는 server.forward-headers-strategy=native(기본값)가 진짜 IP 를 넘겨줘서 사람마다 나뉜다 (ForwardedHeadersTests).
 * 인증 메일(EmailAuthService)과 로그인 실패(LoginIpLimit)가 각각 하나씩 만들어 쓴다.
 */
public class IpWindowLimit {
    private static final Duration DAY = Duration.ofDays(1);
    // 기억하는 IP 가 너무 많아지면 하루 지난 기록부터 비움 (메모리가 끝없이 늘지 않게)
    private static final int MAX_TRACKED = 10_000;

    public enum Result { OK, SHORT_LIMIT, DAY_LIMIT }

    private final Duration window;
    private final int windowMax;
    private final int dayMax;
    private final Map<String, Deque<Instant>> calls = new ConcurrentHashMap<>();

    public IpWindowLimit(Duration window, int windowMax, int dayMax) {
        if (window.isNegative() || window.isZero() || window.compareTo(DAY) > 0 || windowMax <= 0 || dayMax < windowMax) {
            throw new IllegalArgumentException("IP 제한 설정을 확인해 주세요 (짧은 시간 ≤ 하루, 0 < 짧은 시간 횟수 ≤ 하루 횟수)");
        }
        this.window = window;
        this.windowMax = windowMax;
        this.dayMax = dayMax;
    }

    /** 허락하면 이번 요청을 기록하고 OK. 넘었으면 기록하지 않고 어느 제한에 걸렸는지 돌려줌 */
    public Result acquire(String ip, Instant now) {
        String key = key(ip);
        if (calls.size() >= MAX_TRACKED) forgetOld(now);
        var list = calls.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (list) {
            while (!list.isEmpty() && !list.peekFirst().plus(DAY).isAfter(now)) list.pollFirst();
            if (list.size() >= dayMax) return Result.DAY_LIMIT;
            long recent = list.stream().filter(at -> at.plus(window).isAfter(now)).count();
            if (recent >= windowMax) return Result.SHORT_LIMIT;
            list.addLast(now);
            return Result.OK;
        }
    }

    /** acquire 가 기록한 요청 하나를 되돌림 (실패만 셀 때, 성공한 요청을 빼려고). at 은 acquire 에 넘긴 시각 */
    public void release(String ip, Instant at) {
        var list = calls.get(key(ip));
        if (list == null) return;
        synchronized (list) {
            list.removeLastOccurrence(at);
        }
    }

    private static String key(String ip) {
        return ip == null || ip.isBlank() ? "unknown" : ip;
    }

    private void forgetOld(Instant now) {
        calls.entrySet().removeIf(entry -> {
            synchronized (entry.getValue()) {
                var last = entry.getValue().peekLast();
                return last == null || !last.plus(DAY).isAfter(now);
            }
        });
        if (calls.size() >= MAX_TRACKED) calls.clear(); // 하루 안에 1만 곳 이상이면 기록을 새로 시작 (메모리 우선)
    }
}
