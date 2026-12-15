package com.zip.backend.region;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.IpWindowLimit;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * 주소 · 동네 이름 → 좌표 (OpenStreetMap Nominatim). 공개 서버의 이용 정책이 "앱 전체 사용자를 합쳐 초당 1회 이하 · 결과 캐시 · 앱을 알 수 있는
 * User-Agent"라서 브라우저가 직접 부르지 않고 여기를 거쳐요. 한 번에 하나씩, 간격을 두고 부르고 결과는 메모리에 기억해요.
 * 서버가 여러 대면 대마다 따로 세므로 그때는 공용 저장소로 옮겨야 해요. 다른 제공자로 바꿀 때는 zip.geocode.url 만 바꿔요(같은 응답 형식).
 */
@Service
public class GeocodeService {
    private static final Logger log = LoggerFactory.getLogger(GeocodeService.class);
    static final int QUERY_MAX = 200;
    private static final int CACHE_MAX = 2_000;
    private static final Duration CACHE_FOUND = Duration.ofDays(30), CACHE_EMPTY = Duration.ofDays(1);
    /** 제공자가 요청이 많다(429)거나 막았다(403)고 하면 이만큼 쉬어요 */
    private static final Duration PAUSE = Duration.ofMinutes(1);
    /** 순서를 기다리는 요청이 이보다 많으면 바로 거절 (서버 스레드를 오래 붙잡지 않게) */
    private static final int WAITING_MAX = 10;
    private static final long WAIT_MAX_MS = 5_000;

    public record Input(String purpose, String query) {}

    private record Cached(List<GeocodeResponse> places, Instant expires) {}

    private final RestClient rest;
    private final long intervalNanos;
    private final Clock clock;
    private final IpWindowLimit perUser;
    private final ReentrantLock turn = new ReentrantLock(true);
    private final Map<String, Cached> cache = new LinkedHashMap<>(64, 0.75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Cached> eldest) { return size() > CACHE_MAX; }
    };
    // 아래 둘은 turn 을 잡은 요청만 읽고 써요
    private long lastCallNanos;
    private Instant pausedUntil = Instant.MIN;

    public GeocodeService(@Value("${zip.geocode.url}") String url, @Value("${zip.geocode.user-agent}") String userAgent,
        @Value("${zip.geocode.interval-ms}") long intervalMs, @Value("${zip.geocode.per-user-per-minute}") int perMinute,
        @Value("${zip.geocode.per-user-per-day}") int perDay, Clock clock) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout(5_000);
        this.rest = RestClient.builder().baseUrl(url).defaultHeader("User-Agent", userAgent).requestFactory(factory).build();
        this.intervalNanos = TimeUnit.MILLISECONDS.toNanos(intervalMs);
        this.lastCallNanos = System.nanoTime() - intervalNanos;
        this.perUser = new IpWindowLimit(Duration.ofMinutes(1), perMinute, perDay);
        this.clock = clock;
    }

    public List<GeocodeResponse> find(long userId, Input input) {
        String query = input == null || input.query() == null ? "" : input.query().strip().replaceAll("\\s+", " ");
        if (query.length() < 2 || query.length() > QUERY_MAX) throw new ApiException(400, "주소는 2~200자로 입력해 주세요.");
        String path = path(input.purpose());
        String key = input.purpose() + ":" + query;
        var saved = cached(key);
        if (saved != null) return saved;
        // 기억해 둔 결과는 세지 않고, 밖으로 나갈 요청만 회원마다 세요
        if (perUser.acquire(Long.toString(userId), clock.instant()) != IpWindowLimit.Result.OK) {
            throw new ApiException(429, "주소를 너무 자주 찾았어요. 잠시 후 다시 시도해 주세요.", "GEOCODE_LIMIT");
        }
        boolean mine = false;
        try {
            mine = turn.getQueueLength() < WAITING_MAX && turn.tryLock(WAIT_MAX_MS, TimeUnit.MILLISECONDS);
            if (!mine) throw busy();
            saved = cached(key); // 기다리는 동안 다른 사람이 같은 주소를 찾았을 수 있음
            if (saved != null) return saved;
            if (clock.instant().isBefore(pausedUntil)) throw busy();
            long wait = lastCallNanos + intervalNanos - System.nanoTime();
            if (wait > 0) TimeUnit.NANOSECONDS.sleep(wait);
            return call(path, key, query);
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
            throw busy();
        } finally {
            if (mine) turn.unlock();
        }
    }

    private List<GeocodeResponse> call(String path, String key, String query) {
        lastCallNanos = System.nanoTime();
        try {
            var body = rest.get().uri(path, query).retrieve().body(GeocodeResponse[].class);
            var places = body == null ? List.<GeocodeResponse>of() : List.of(body);
            synchronized (cache) {
                cache.put(key, new Cached(places, clock.instant().plus(places.isEmpty() ? CACHE_EMPTY : CACHE_FOUND)));
            }
            return places;
        } catch (RestClientException error) {
            // 주소가 로그에 남지 않게 예외 메시지(요청 주소가 들어 있음) 대신 상태만 적음
            int status = error instanceof RestClientResponseException response ? response.getStatusCode().value() : 0;
            log.warn("주소 찾기 실패: {} status={}", error.getClass().getSimpleName(), status);
            if (status == 429 || status == 403) pausedUntil = clock.instant().plus(PAUSE);
            throw new ApiException(503, "지금은 주소를 찾을 수 없어요. 잠시 후 다시 시도해 주세요.", "GEOCODE_UNAVAILABLE");
        }
    }

    private List<GeocodeResponse> cached(String key) {
        synchronized (cache) {
            var saved = cache.get(key);
            if (saved == null) return null;
            if (saved.expires().isAfter(clock.instant())) return saved.places();
            cache.remove(key);
            return null;
        }
    }

    /** 화면이 검색 조건을 마음대로 정하지 못하게 쓰는 곳별로 고정 */
    private static String path(String purpose) {
        String common = "/search?q={q}&format=jsonv2";
        return switch (purpose == null ? "" : purpose) {
            // 설문 · 내 집 정보의 동네 검색
            case "REGION" -> common + "&countrycodes=kr&featureType=settlement&addressdetails=1&limit=20&accept-language=ko";
            // 날씨 · 지도의 동네 좌표
            case "PLACE" -> common + "&countrycodes=kr&layer=address&limit=5&accept-language=ko";
            // 국내로 알아볼 수 없는 주소의 시간대
            case "WORLD" -> common + "&limit=2";
            default -> throw new ApiException(400, "purpose는 REGION, PLACE, WORLD 중 하나여야 해요.");
        };
    }

    private static ApiException busy() {
        return new ApiException(503, "주소를 찾는 사람이 많아요. 잠시 후 다시 시도해 주세요.", "GEOCODE_UNAVAILABLE");
    }
}
