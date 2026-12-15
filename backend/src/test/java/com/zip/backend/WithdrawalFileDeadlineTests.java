package com.zip.backend;

import com.zip.backend.files.WithdrawalFileDeletion;
import com.zip.backend.files.WithdrawalFileDeletionMetrics;
import io.micrometer.core.instrument.MeterRegistry;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import static org.junit.jupiter.api.Assertions.*;

/** KAN-525: deletion jobs older than the seven-day deadline are counted and exposed for the operator alert. */
@SpringBootTest
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class WithdrawalFileDeadlineTests {
    @Autowired JdbcTemplate jdbc;
    @Autowired Clock clock;
    @Autowired WithdrawalFileDeletion deletions;
    @Autowired MeterRegistry registry;

    @AfterEach void clear() {
        jdbc.update("DELETE FROM withdrawal_file_deletions");
    }

    @Test void deadlineIsSevenDays() {
        assertEquals(Duration.ofDays(7), WithdrawalFileDeletion.DEADLINE);
    }

    @Test void onlyJobsQueuedAtLeastSevenDaysAgoAreOverdue() {
        Instant now = clock.instant();
        queue("aaaaaaaa", now.minus(Duration.ofDays(8)));
        queue("bbbbbbbb", now.minus(Duration.ofDays(7)).minusSeconds(1));
        queue("cccccccc", now.minus(Duration.ofDays(7)).plusSeconds(60));
        queue("dddddddd", now.minus(Duration.ofHours(1)));

        assertEquals(2, deletions.overdueCount());
    }

    @Test void overdueGaugeReportsTheCountForTheAlert() {
        assertEquals(0.0, gauge());
        queue("eeeeeeee", clock.instant().minus(Duration.ofDays(10)));
        assertEquals(1.0, gauge());
    }

    private double gauge() {
        return registry.get(WithdrawalFileDeletionMetrics.OVERDUE).gauge().value();
    }

    /** next_attempt_at is in the future so the scheduled retry worker leaves the row alone during the test. */
    private void queue(String key, Instant queuedAt) {
        jdbc.update("INSERT INTO withdrawal_file_deletions (storage_key, queued_at, next_attempt_at) VALUES (?, ?, ?)",
            key, Timestamp.from(queuedAt), Timestamp.from(clock.instant().plus(Duration.ofDays(1))));
    }
}
