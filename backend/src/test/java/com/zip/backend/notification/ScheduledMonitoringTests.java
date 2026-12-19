package com.zip.backend.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.zip.backend.bills.BillRepository;
import com.zip.backend.bills.BillService;
import com.zip.backend.bills.ContractExpenseScheduler;
import com.zip.backend.maintenance.DataCleanupScheduler;
import com.zip.backend.maintenance.DataCleanupService;
import com.zip.backend.maintenance.ScheduledJobMetrics;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class ScheduledMonitoringTests {
    private static final Instant NOW = Instant.parse("2026-12-04T00:00:00Z");
    private static final YearMonth MONTH = YearMonth.of(2026, 12);
    private static final String SUCCESS_TIME = "zip.scheduled.job.last.success.timestamp.seconds";
    private static final String RUN_TIME = "zip.scheduled.job.duration";
    private final Clock clock = mock(Clock.class);
    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();

    @AfterEach
    void closeRegistry() {
        registry.close();
    }

    @Test
    void reminderCountsEmptySuccessAndPartialFailureWithoutSkippingOtherMembers() {
        var service = mock(RentReminderService.class);
        var scheduler = new RentReminderScheduler(service, clock, new ScheduledJobMetrics(registry, clock));
        when(clock.instant()).thenReturn(NOW);
        when(service.candidates(NOW)).thenReturn(List.of());
        assertMetrics(registry, "rent_reminder", 0, 0, 0);
        scheduler.sendRentReminders();
        assertMetrics(registry, "rent_reminder", 1, 0, NOW.getEpochSecond());

        var later = NOW.plusSeconds(60);
        when(clock.instant()).thenReturn(later);
        when(service.candidates(later)).thenReturn(List.of(new RentReminderService.Candidate(1, MONTH),
            new RentReminderService.Candidate(2, MONTH)));
        when(service.sendDue(1, MONTH, later)).thenThrow(new IllegalStateException("Test partial failure")).thenReturn(true);
        scheduler.sendRentReminders();
        verify(service).sendDue(2, MONTH, later);
        assertMetrics(registry, "rent_reminder", 1, 1, NOW.getEpochSecond());

        scheduler.sendRentReminders();
        assertMetrics(registry, "rent_reminder", 2, 1, later.getEpochSecond());
    }

    @Test
    void contractCountsAnInvalidZoneAndCandidateLookupFailure() {
        var repository = mock(BillRepository.class);
        var service = mock(BillService.class);
        var scheduler = new ContractExpenseScheduler(repository, service, clock, new ScheduledJobMetrics(registry, clock));
        when(clock.instant()).thenReturn(NOW);
        when(clock.withZone(ZoneOffset.UTC)).thenReturn(Clock.fixed(NOW, ZoneOffset.UTC));
        when(repository.autoZones()).thenReturn(List.of("invalid-zone", "Z")).thenThrow(new IllegalStateException("Test lookup failure"));
        when(repository.autoCandidates("Z", MONTH)).thenReturn(List.of(2L));

        scheduler.registerCurrentMonths();
        verify(service).autoRegisterSavedZone(2L);
        assertMetrics(registry, "contract_expense", 0, 1, 0);

        assertThatThrownBy(scheduler::registerCurrentMonths).isInstanceOf(IllegalStateException.class);
        assertMetrics(registry, "contract_expense", 0, 2, 0);
    }

    @Test
    void cleanupKeepsTheLastSuccessDuringFailureAndAdvancesAfterRecovery() {
        var service = mock(DataCleanupService.class);
        var scheduler = new DataCleanupScheduler(service, clock, new ScheduledJobMetrics(registry, clock),
            mock(com.zip.backend.files.WithdrawalFileDeletion.class),
            mock(com.zip.backend.files.WithdrawalFileDeletionMetrics.class));
        var later = NOW.plusSeconds(21600);
        when(clock.instant()).thenReturn(NOW);
        when(service.cleanup(NOW)).thenReturn(new DataCleanupService.Result(0, 0, 0, 0, 0, 0));
        when(service.cleanup(later)).thenThrow(new IllegalStateException("Test cleanup failure"))
            .thenReturn(new DataCleanupService.Result(1, 0, 0, 0, 0, 0));

        scheduler.cleanup();
        when(clock.instant()).thenReturn(later);
        scheduler.cleanup();
        assertMetrics(registry, "data_cleanup", 1, 1, NOW.getEpochSecond());

        scheduler.cleanup();
        assertMetrics(registry, "data_cleanup", 2, 1, later.getEpochSecond());
    }

    private static void assertMetrics(SimpleMeterRegistry registry, String task, long successes, long failures, long lastSuccess) {
        assertThat(registry.get(RUN_TIME).tags("task", task, "result", "success").timer().count()).isEqualTo(successes);
        assertThat(registry.get(RUN_TIME).tags("task", task, "result", "failure").timer().count()).isEqualTo(failures);
        assertThat(registry.get(SUCCESS_TIME).tag("task", task).gauge().value()).isEqualTo((double) lastSuccess);
    }
}
