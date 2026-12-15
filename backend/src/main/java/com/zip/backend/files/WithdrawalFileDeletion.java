package com.zip.backend.files;

import java.io.IOException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.TreeSet;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class WithdrawalFileDeletion {
    private static final Logger log = LoggerFactory.getLogger(WithdrawalFileDeletion.class);
    private static final int BATCH_SIZE = 100;
    private static final Duration RETRY_DELAY = Duration.ofMinutes(5);
    /** KAN-509 D1: a withdrawn member's files must be gone within seven days of withdrawal. */
    public static final Duration DEADLINE = Duration.ofDays(7);

    private final JdbcTemplate jdbc;
    private final ProfileFileService files;
    private final Clock clock;
    private final TransactionTemplate attempt;

    public WithdrawalFileDeletion(JdbcTemplate jdbc, ProfileFileService files, Clock clock,
        PlatformTransactionManager transactions) {
        this.jdbc = jdbc;
        this.files = files;
        this.clock = clock;
        this.attempt = new TransactionTemplate(transactions);
        this.attempt.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public List<String> enqueue(List<String> urls, Instant now) {
        // Acquire job locks in the same order even if legacy records share more than one storage key.
        var keys = new TreeSet<String>();
        int unsupported = 0;
        for (String url : urls) {
            if (url.startsWith(ProfileFileService.CONTENT_PREFIX)) {
                String key = url.substring(ProfileFileService.CONTENT_PREFIX.length());
                if (ProfileFileService.CONTENT_KEY.matcher(key).matches()) {
                    keys.add(key);
                    continue;
                }
            }
            unsupported++;
        }
        if (unsupported > 0) log.warn("Withdrawal encountered {} unsupported upload URLs", unsupported);

        List<String> queued = List.copyOf(keys);
        if (queued.isEmpty()) return queued;
        var due = Timestamp.from(now);
        jdbc.batchUpdate("""
            INSERT INTO withdrawal_file_deletions (storage_key, queued_at, next_attempt_at) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE storage_key = storage_key
            """, queued, BATCH_SIZE, (statement, key) -> {
                statement.setString(1, key);
                statement.setTimestamp(2, due);
                statement.setTimestamp(3, due);
            });
        return queued;
    }

    public void deleteAfterWithdrawal(List<String> keys) {
        delete(keys.subList(0, Math.min(keys.size(), BATCH_SIZE)));
    }

    public boolean retryDue() {
        var keys = jdbc.queryForList("""
            SELECT storage_key FROM withdrawal_file_deletions WHERE next_attempt_at <= ?
            ORDER BY next_attempt_at, storage_key LIMIT ?
            """, String.class, Timestamp.from(clock.instant()), BATCH_SIZE);
        return delete(keys);
    }

    /** Jobs still waiting after {@link #DEADLINE}; operators are alerted while this is above zero. */
    public long overdueCount() {
        Long overdue = jdbc.queryForObject("SELECT COUNT(*) FROM withdrawal_file_deletions WHERE queued_at <= ?",
            Long.class, Timestamp.from(clock.instant().minus(DEADLINE)));
        return overdue == null ? 0 : overdue;
    }

    private boolean delete(List<String> keys) {
        boolean successful = true;
        for (String key : keys) {
            try {
                if (!Boolean.TRUE.equals(attempt.execute(status -> deleteIfDue(key)))) successful = false;
            } catch (RuntimeException error) {
                // The transaction rolled back. The durable job is still available to the next run.
                log.error("Withdrawal upload deletion job could not finish ({})", error.getClass().getSimpleName());
                successful = false;
            }
        }
        return successful;
    }

    private boolean deleteIfDue(String key) {
        var due = jdbc.queryForList("""
            SELECT queued_at FROM withdrawal_file_deletions
            WHERE storage_key = ? AND next_attempt_at <= ? FOR UPDATE
            """, Timestamp.class, key, Timestamp.from(clock.instant()));
        if (due.isEmpty()) return true; // Another worker already processed or rescheduled it.
        boolean overdue = !due.get(0).toInstant().plus(DEADLINE).isAfter(clock.instant());

        // A legacy duplicate may still belong to another account. Its withdrawal will enqueue the key again.
        boolean inUse = Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM uploaded_files WHERE storage_url = ? AND deleted_at IS NULL)
            """, Boolean.class, ProfileFileService.CONTENT_PREFIX + key));
        try {
            if (!inUse) files.deleteStoredUpload(key);
        } catch (IOException | SecurityException error) {
            jdbc.update("UPDATE withdrawal_file_deletions SET next_attempt_at = ? WHERE storage_key = ?",
                Timestamp.from(clock.instant().plus(RETRY_DELAY)), key);
            if (overdue) {
                log.error("Withdrawal upload deletion is past the {}-day deadline; retry scheduled ({})",
                    DEADLINE.toDays(), error.getClass().getSimpleName());
            } else {
                log.warn("Withdrawal upload deletion failed; retry scheduled ({})", error.getClass().getSimpleName());
            }
            return false;
        }
        jdbc.update("DELETE FROM withdrawal_file_deletions WHERE storage_key = ?", key);
        return true;
    }
}
