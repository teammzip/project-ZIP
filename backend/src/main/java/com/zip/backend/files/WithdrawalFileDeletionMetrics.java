package com.zip.backend.files;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;

/**
 * Exposes zip_withdrawal_file_deletions_overdue so the monitoring stack can alert the operator (KAN-525).
 * Reading the gauge must not touch the database: when the connection pool is exhausted a query here would block
 * the whole metrics response and hide the pool and 5xx alerts. The scheduled deletion job refreshes the value.
 */
@Component
public class WithdrawalFileDeletionMetrics {
    public static final String OVERDUE = "zip.withdrawal.file.deletions.overdue";

    private final WithdrawalFileDeletion deletions;
    private volatile double overdue = Double.NaN; // Unknown until the first run.

    public WithdrawalFileDeletionMetrics(MeterRegistry registry, WithdrawalFileDeletion deletions) {
        this.deletions = deletions;
        Gauge.builder(OVERDUE, this, metrics -> metrics.overdue)
            .description("Withdrawal file deletion jobs still pending past the deletion deadline")
            .register(registry);
    }

    /** Keeps the last known value when the query fails; the caller's job is then recorded as failed. */
    public void refresh() {
        overdue = deletions.overdueCount();
    }
}
