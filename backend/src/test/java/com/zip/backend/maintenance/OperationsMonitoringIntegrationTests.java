package com.zip.backend.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.jayway.jsonpath.JsonPath;
import com.zip.backend.files.WithdrawalFileDeletion;
import com.zip.backend.files.WithdrawalFileDeletionMetrics;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.jdbc.Sql;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "management.server.port=0")
@ActiveProfiles("test")
class OperationsMonitoringIntegrationTests {
    private static final String PASSWORD = UUID.randomUUID().toString();
    private static final String HEALTH = "/actuator/health/";
    private static final String METRICS = "/actuator/prometheus";
    private static final String EVENTS = "/api/events";
    private static final String RENT_REQUESTS = "zip_calendar_event_create_rent_requests_total";

    @DynamicPropertySource
    static void credentials(DynamicPropertyRegistry properties) {
        var hash = new BCryptPasswordEncoder(4).encode(PASSWORD);
        properties.add("ZIP_MANAGEMENT_PASSWORD_HASH", () -> hash);
    }

    @Value("${local.server.port}") int appPort;
    @Value("${local.management.port}") int managementPort;
    @MockitoSpyBean DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired ScheduledJobMetrics jobMetrics;
    @Autowired Clock clock;
    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void collectorAuthenticationRequiresASeparatePort() {
        new ApplicationContextRunner()
            .withUserConfiguration(ManagementSecurityConfiguration.class)
            .withPropertyValues("server.port=8080", "management.server.port=8080")
            .run(context -> assertThat(context).doesNotHaveBean(ManagementSecurityConfiguration.class));
    }

    @Test
    void livenessStaysUpWhenTheDatabaseFailsAndReadinessRecovers() throws Exception {
        assertHealth("liveness", 200, "UP");
        assertHealth("readiness", 200, "UP");

        var unavailable = new AtomicBoolean(true);
        doAnswer(call -> {
            if (unavailable.get()) throw new SQLException("Test connection failure");
            return call.callRealMethod();
        }).when(dataSource).getConnection();

        assertHealth("liveness", 200, "UP");
        assertHealth("readiness", 503, "DOWN");
        unavailable.set(false);
        assertHealth("readiness", 200, "UP");
    }

    /** A query during a scrape would wait for the exhausted pool and take every other metric down with it. */
    @Test
    void readingMetricsDoesNotUseADatabaseConnection() throws Exception {
        var connections = new AtomicInteger();
        doAnswer(call -> {
            if (Thread.currentThread().getName().startsWith("http-nio")) connections.incrementAndGet();
            return call.callRealMethod();
        }).when(dataSource).getConnection();

        assertHealth("readiness", 200, "UP");
        assertThat(connections.getAndSet(0)).as("readiness proves the counter works").isPositive();
        var scrape = get(managementPort, METRICS, collectorAuthorization());
        assertThat(scrape.statusCode()).isEqualTo(200);
        assertThat(scrape.body()).contains("hikaricp_connections_pending", "zip_withdrawal_file_deletions_overdue");
        assertThat(connections).hasValue(0);
    }

    @Test
    @Sql("/auth-fixture.sql")
    void onlyTheCollectorCanReadTheAllowlistedEndpointsOnTheManagementPort() throws Exception {
        assertThat(managementPort).isNotEqualTo(appPort);
        String collector = collectorAuthorization();
        assertThat(get(managementPort, METRICS, null).statusCode()).isEqualTo(401);
        assertThat(get(managementPort, HEALTH + "liveness", null).statusCode()).isEqualTo(401);
        assertThat(get(managementPort, METRICS, "Basic " + Base64.getEncoder().encodeToString(
            "zip-monitor:wrong".getBytes(StandardCharsets.UTF_8))).statusCode()).isEqualTo(401);
        assertThat(get(managementPort, "/actuator/env", collector).statusCode()).isBetween(400, 499);
        assertThat(get(appPort, METRICS, collector).statusCode()).isBetween(400, 499);
        assertThat(get(appPort, HEALTH + "liveness", null).statusCode()).isBetween(400, 499);

        String member = loginMember();
        assertThat(get(managementPort, METRICS, member).statusCode()).isEqualTo(401);
        assertThat(get(appPort, METRICS, member).statusCode()).isEqualTo(403);

        var cleanup = mock(DataCleanupService.class);
        when(cleanup.cleanup(any())).thenReturn(new DataCleanupService.Result(0, 0, 0, 0, 0, 0));
        var withdrawalFiles = mock(WithdrawalFileDeletion.class);
        when(withdrawalFiles.retryDue()).thenReturn(true);
        var withdrawalFileMetrics = mock(WithdrawalFileDeletionMetrics.class);
        var scheduler = new DataCleanupScheduler(cleanup, clock, jobMetrics, withdrawalFiles, withdrawalFileMetrics);
        scheduler.cleanup();
        scheduler.retryWithdrawalFiles();
        verify(withdrawalFileMetrics).refresh();
        var scrape = get(managementPort, METRICS, collector);
        assertThat(scrape.statusCode()).isEqualTo(200);
        assertThat(scrape.body()).contains("zip_scheduled_job_duration_seconds_count{result=\"success\",task=\"data_cleanup\"} 1",
            "zip_scheduled_job_duration_seconds_count{result=\"failure\",task=\"data_cleanup\"} 0",
            "zip_scheduled_job_last_success_timestamp_seconds{task=\"data_cleanup\"}",
            "zip_scheduled_job_duration_seconds_count{result=\"success\",task=\"withdrawal_file_deletion\"} 1");
    }

    @Test
    @Sql("/auth-fixture.sql")
    void prometheusCountsOnlyParsedAuthenticatedRentCreateRequestsWithoutLabels() throws Exception {
        String member = loginMember();
        String rentEvent = """
            {"date":"2026-12-12","title":"Test rent event","source":"RENT"}
            """;
        assertRentRequestCount(0.0);
        assertThat(sendJson("POST", EVENTS, null, rentEvent).statusCode()).isEqualTo(401);
        assertThat(sendJson("POST", EVENTS, member, "{\"source\":\"RENT\",").statusCode()).isEqualTo(400);
        assertThat(sendJson("POST", EVENTS, member, "null").statusCode()).isEqualTo(400);
        assertThat(sendJson("POST", EVENTS, member, rentEvent.replace("\"RENT\"", "\"USER\"")).statusCode()).isEqualTo(201);
        assertThat(sendJson("POST", EVENTS, member, rentEvent.replace("\"RENT\"", "null")).statusCode()).isEqualTo(201);
        assertThat(sendJson("POST", EVENTS, member, """
            {"date":"2026-12-12","title":"RENT"}
            """).statusCode()).isEqualTo(201);
        assertRentRequestCount(0.0);

        var created = sendJson("POST", EVENTS, member, rentEvent);
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(JsonPath.<String>read(created.body(), "$.source")).isEqualTo("RENT");
        assertRentRequestCount(1.0);

        String id = JsonPath.read(created.body(), "$.id");
        assertThat(sendJson("PATCH", EVENTS + "/" + id, member, """
            {"title":"Updated rent event","source":"RENT"}
            """).statusCode()).isEqualTo(200);
        assertThat(get(appPort, EVENTS, member).statusCode()).isEqualTo(200);
        assertRentRequestCount(1.0);

        assertThat(sendJson("POST", EVENTS, member, "{\"source\":\"RENT\"}").statusCode()).isEqualTo(400);
        assertRentRequestCount(2.0);
    }

    private void assertRentRequestCount(double expected) throws Exception {
        var scrape = get(managementPort, METRICS, collectorAuthorization());
        assertThat(scrape.statusCode()).isEqualTo(200);
        assertThat(scrape.body().lines().filter(line -> line.startsWith(RENT_REQUESTS)))
            .containsExactly(RENT_REQUESTS + " " + expected);
    }

    private String loginMember() throws Exception {
        String memberPassword = UUID.randomUUID().toString().substring(0, 16);
        var password = new BCryptPasswordEncoder(4).encode(memberPassword);
        jdbc.update("INSERT INTO users(id, login_id, password_hash, email, nickname, address) VALUES (1, ?, ?, ?, ?, ?)",
            "monitoringmember", password, "member@example.test", "Member", "서울 마포구");
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) SELECT 1, id, CURRENT_TIMESTAMP FROM terms_documents WHERE version = '2026-10-18'");
        var login = send(HttpRequest.newBuilder(uri(appPort, "/api/auth/login"))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString("{\"loginId\":\"monitoringmember\",\"password\":\"" + memberPassword + "\"}")));
        assertThat(login.statusCode()).isEqualTo(200);
        return "Bearer " + JsonPath.read(login.body(), "$.accessToken");
    }

    private void assertHealth(String group, int expectedStatus, String state) throws Exception {
        var response = get(managementPort, HEALTH + group, collectorAuthorization());
        assertThat(response.statusCode()).isEqualTo(expectedStatus);
        assertThat(response.body()).isEqualTo("{\"status\":\"" + state + "\"}");
    }

    private static String collectorAuthorization() {
        return "Basic " + Base64.getEncoder().encodeToString(("zip-monitor:" + PASSWORD).getBytes(StandardCharsets.UTF_8));
    }

    private HttpResponse<String> get(int port, String path, String authorization) throws Exception {
        var request = HttpRequest.newBuilder(uri(port, path)).GET();
        if (authorization != null) request.header("Authorization", authorization);
        return send(request);
    }

    private HttpResponse<String> sendJson(String method, String path, String authorization, String body) throws Exception {
        var request = HttpRequest.newBuilder(uri(appPort, path))
            .header("Content-Type", "application/json")
            .method(method, HttpRequest.BodyPublishers.ofString(body));
        if (authorization != null) request.header("Authorization", authorization);
        return send(request);
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return http.send(request.timeout(Duration.ofSeconds(10)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private static URI uri(int port, String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }
}
