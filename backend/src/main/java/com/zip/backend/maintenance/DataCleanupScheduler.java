package com.zip.backend.maintenance;

import com.zip.backend.files.WithdrawalFileDeletion;
import com.zip.backend.files.WithdrawalFileDeletionMetrics;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** 오래된 세션 · 이메일 인증 · 알림 · 휴지통 · 고지서 인식 결과 정리 (서버 시작 2분 뒤, 그다음 6시간마다). 끄기: zip.cleanup.enabled=false (테스트) */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "zip.cleanup.enabled", havingValue = "true", matchIfMissing = true)
public class DataCleanupScheduler {
    private static final Logger log = LoggerFactory.getLogger(DataCleanupScheduler.class);
    private final DataCleanupService service;
    private final Clock clock;
    private final ScheduledJobMetrics.Job job;
    private final WithdrawalFileDeletion withdrawalFiles;
    private final WithdrawalFileDeletionMetrics withdrawalFileMetrics;
    private final ScheduledJobMetrics.Job withdrawalFilesJob;

    public DataCleanupScheduler(DataCleanupService service, Clock clock, ScheduledJobMetrics metrics,
        WithdrawalFileDeletion withdrawalFiles, WithdrawalFileDeletionMetrics withdrawalFileMetrics) {
        this.service = service;
        this.clock = clock;
        this.job = metrics.register("data_cleanup");
        this.withdrawalFiles = withdrawalFiles;
        this.withdrawalFileMetrics = withdrawalFileMetrics;
        this.withdrawalFilesJob = metrics.register("withdrawal_file_deletion");
    }

    @Scheduled(initialDelayString = "120000", fixedDelayString = "21600000")
    public void cleanup() {
        job.record(this::cleanupExpiredData);
    }

    @Scheduled(initialDelayString = "60000", fixedDelayString = "60000")
    public void retryWithdrawalFiles() {
        withdrawalFilesJob.record(() -> {
            boolean successful = withdrawalFiles.retryDue();
            withdrawalFileMetrics.refresh(); // 지표 수집 때는 DB를 조회하지 않으므로 여기서 건수를 갱신
            return successful;
        });
    }

    private boolean cleanupExpiredData() {
        try {
            var result = service.cleanup(clock.instant());
            if (result.total() > 0) {
                log.info("오래된 데이터 정리: 세션 {}건 · 이메일 인증 {}건 · 알림 {}건 · 메모 {}건 · 글 조회 기록 {}건 · 고지서 인식 결과 {}건",
                    result.sessions(), result.emailVerifications(), result.notifications(), result.trashedMemos(),
                    result.postViews(), result.billPhotoDrafts());
            }
            return true;
        } catch (RuntimeException error) {
            // 6시간에 한 번이라 스택까지 남김 (예외를 마지막 인자로 넘기면 SLF4J 가 스택을 찍음)
            log.warn("오래된 데이터 정리 실패", error);
            return false;
        }
    }
}
