package com.zip.backend.notification;

import com.zip.backend.maintenance.ScheduledJobMetrics;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "zip.rent.reminder.enabled", havingValue = "true", matchIfMissing = true)
public class RentReminderScheduler {
    private static final Logger log = LoggerFactory.getLogger(RentReminderScheduler.class);
    private final RentReminderService service;
    private final Clock clock;
    private final ScheduledJobMetrics.Job job;

    public RentReminderScheduler(RentReminderService service, Clock clock, ScheduledJobMetrics metrics) {
        this.service = service;
        this.clock = clock;
        this.job = metrics.register("rent_reminder");
    }

    @Scheduled(initialDelayString = "30000", fixedDelayString = "60000")
    public void sendRentReminders() {
        job.record(this::sendDueReminders);
    }

    private boolean sendDueReminders() {
        var now = clock.instant();
        boolean successful = true;
        for (var candidate : service.candidates(now)) {
            try {
                service.sendDue(candidate.user(), candidate.month(), clock.instant());
            } catch (RuntimeException error) {
                successful = false;
                // 1분마다 회원별로 다시 시도해서, 경고에는 원인 문장(예외 종류 + 메시지)만 남기고 스택은 debug 로 (같은 오류가 반복돼도 로그가 넘치지 않게)
                log.warn("월세 알림 생성 실패 (회원 {}): {}", candidate.user(), error.toString());
                log.debug("월세 알림 생성 실패 상세 (회원 {})", candidate.user(), error);
            }
        }
        return successful;
    }
}
