package com.zip.backend.files;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

/** Exposes zip_withdrawal_file_deletions_overdue so the monitoring stack can alert the operator (KAN-525). */
@Component
public class WithdrawalFileDeletionMetrics {
    public static final String OVERDUE = "zip.withdrawal.file.deletions.overdue";

    public WithdrawalFileDeletionMetrics(MeterRegistry registry, WithdrawalFileDeletion deletions) {
        Gauge.builder(OVERDUE, deletions, WithdrawalFileDeletionMetrics::overdue)
            .description("Withdrawal file deletion jobs still pending past the deletion deadline")
            .register(registry);
    }

    private static double overdue(WithdrawalFileDeletion deletions) {
        try {
            return deletions.overdueCount();
        } catch (DataAccessException error) {
            return Double.NaN; // Readiness alerts already cover an unreachable database.
        }
    }
}
