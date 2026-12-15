package com.zip.backend.region;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import com.zip.backend.common.ApiException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 주소 찾기: 실제 HTTP 로 가짜 제공자를 불러 요청 모양 · 전체 간격 · 캐시 · 제한 · 실패를 확인 */
class GeocodeServiceTests {
    static final long INTERVAL = 200;
    record Call(String query, String agent, long at) {}

    final List<Call> calls = new CopyOnWriteArrayList<>();
    volatile int status = 200;
    volatile String body = """
        [{"place_id":1,"name":"합정동","lat":"37.54","lon":"126.91","display_name":"합정동, 마포구, 서울특별시",
          "addresstype":"quarter","address":{"city":"서울특별시","country_code":"kr"}}]""";
    volatile Instant now = Instant.parse("2026-12-16T00:00:00Z");
    HttpServer server;

    @BeforeEach void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/search", exchange -> {
            calls.add(new Call(exchange.getRequestURI().getRawQuery(), exchange.getRequestHeaders().getFirst("User-Agent"), System.nanoTime()));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
    }

    @AfterEach void stop() { server.stop(0); }

    GeocodeService service(int perMinute) {
        var clock = new Clock() {
            @Override public Instant instant() { return now; }
            @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
            @Override public Clock withZone(ZoneId zone) { return this; }
        };
        return new GeocodeService("http://127.0.0.1:" + server.getAddress().getPort(), "ZIP-test/1.0", INTERVAL, perMinute, 1000, clock);
    }

    static GeocodeService.Input input(String purpose, String query) { return new GeocodeService.Input(purpose, query); }

    static ApiException fails(int status, Runnable run) {
        var error = assertThrows(ApiException.class, run::run);
        assertEquals(status, error.status());
        return error;
    }

    @Test void sendsFixedConditionsAndIdentifiesTheApp() {
        var found = service(100).find(1, input("REGION", "  서울   A&limit=50 {x}+ "));
        assertEquals("합정동", found.get(0).name());
        assertEquals("kr", found.get(0).address().get("country_code"));
        var call = calls.get(0);
        assertEquals("ZIP-test/1.0", call.agent());
        assertTrue(call.query().startsWith("q=%EC%84%9C%EC%9A%B8%20A%26limit%3D50%20%7Bx%7D%2B&"), call.query());
        assertTrue(call.query().contains("featureType=settlement") && call.query().contains("limit=20"), call.query());
    }

    @Test void sameAddressIsRememberedAcrossUsersUntilItExpires() {
        var service = service(100);
        service.find(1, input("PLACE", "서울 마포구"));
        service.find(2, input("PLACE", "서울  마포구"));
        assertEquals(1, calls.size());
        service.find(1, input("WORLD", "서울 마포구")); // 검색 조건이 다르면 따로
        assertEquals(2, calls.size());
        now = now.plus(Duration.ofDays(31));
        service.find(1, input("PLACE", "서울 마포구"));
        assertEquals(3, calls.size());
    }

    @Test void differentUsersShareOneIntervalAndOneLookup() throws Exception {
        var service = service(100);
        var pool = Executors.newFixedThreadPool(6);
        try {
            var jobs = new java.util.ArrayList<java.util.concurrent.Future<?>>();
            for (int i = 0; i < 6; i++) {
                long user = i;
                String query = i < 3 ? "같은 동네" : "동네 " + i;
                jobs.add(pool.submit(() -> service.find(user, input("PLACE", query))));
            }
            for (var job : jobs) job.get();
        } finally {
            pool.shutdownNow();
        }
        assertEquals(4, calls.size());
        for (int i = 1; i < calls.size(); i++) {
            long gap = (calls.get(i).at() - calls.get(i - 1).at()) / 1_000_000;
            assertTrue(gap >= INTERVAL - 60, "간격 " + gap + "ms");
        }
    }

    @Test void limitsEachUserButNotRememberedResults() {
        var service = service(2);
        service.find(1, input("PLACE", "동네 가"));
        service.find(1, input("PLACE", "동네 나"));
        assertEquals("GEOCODE_LIMIT", fails(429, () -> service.find(1, input("PLACE", "동네 다"))).code());
        service.find(1, input("PLACE", "동네 가"));
        service.find(2, input("PLACE", "동네 다"));
        assertEquals(3, calls.size());
    }

    @Test void pausesAfterProviderRefusesAndDoesNotRememberFailures() {
        var service = service(100);
        status = 500;
        fails(503, () -> service.find(1, input("PLACE", "서울 마포구")));
        status = 429;
        fails(503, () -> service.find(1, input("PLACE", "서울 마포구")));
        assertEquals(2, calls.size());
        status = 200;
        fails(503, () -> service.find(1, input("PLACE", "서울 마포구")));
        assertEquals(2, calls.size());
        now = now.plusSeconds(61);
        assertEquals(1, service.find(1, input("PLACE", "서울 마포구")).size());
    }

    @Test void emptyResultIsRememberedForOneDay() {
        var service = service(100);
        body = "[]";
        assertTrue(service.find(1, input("PLACE", "없는 동네")).isEmpty());
        assertTrue(service.find(1, input("PLACE", "없는 동네")).isEmpty());
        assertEquals(1, calls.size());
        now = now.plus(Duration.ofHours(25));
        service.find(1, input("PLACE", "없는 동네"));
        assertEquals(2, calls.size());
    }

    @Test void rejectsWrongInputWithoutCallingProvider() {
        var service = service(100);
        fails(400, () -> service.find(1, null));
        fails(400, () -> service.find(1, input("PLACE", " 가 ")));
        fails(400, () -> service.find(1, input("PLACE", "가".repeat(201))));
        fails(400, () -> service.find(1, input(null, "서울 마포구")));
        fails(400, () -> service.find(1, input("REVERSE", "서울 마포구")));
        assertEquals(0, calls.size());
    }
}
