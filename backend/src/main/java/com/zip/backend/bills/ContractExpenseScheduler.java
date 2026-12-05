package com.zip.backend.bills;

import com.zip.backend.maintenance.ScheduledJobMetrics;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.YearMonth;
import java.time.ZoneId;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * 1분마다 이번 달 계약 지출(월세 · 계약 관리비 · 대출 이자)을 자동 등록.
 * 2026-12-02 부터 모든 계약 회원을 잠그고 확인하는 대신, 저장 시간대별로 이번 달을 계산해 아직 기록이 빠진 회원만 한 번의 조회로 골라요
 * (BillRepository.autoCandidates). 고른 회원은 예전과 같은 autoRegisterSavedZone 이 잠금 안에서 다시 확인하고 등록해요.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "zip.bills.auto-register.enabled", havingValue = "true", matchIfMissing = true)
public class ContractExpenseScheduler {
    private static final Logger log = LoggerFactory.getLogger(ContractExpenseScheduler.class);
    private final BillRepository repository;
    private final BillService service;
    private final Clock clock;
    private final ScheduledJobMetrics.Job job;

    public ContractExpenseScheduler(BillRepository repository, BillService service, Clock clock, ScheduledJobMetrics metrics) {
        this.repository = repository;
        this.service = service;
        this.clock = clock;
        this.job = metrics.register("contract_expense");
    }

    @Scheduled(initialDelayString = "60000", fixedDelayString = "60000")
    public void registerCurrentMonths() {
        job.record(this::registerMissingExpenses);
    }

    private boolean registerMissingExpenses() {
        boolean successful = true;
        for (var zone : repository.autoZones()) {
            YearMonth month;
            try {
                month = YearMonth.now(clock.withZone(ZoneId.of(zone)));
            } catch (DateTimeException error) {
                successful = false;
                log.warn("Skipping contract expense registration for unknown time zone {}", zone);
                continue;
            }
            for (var user : repository.autoCandidates(zone, month)) {
                try {
                    service.autoRegisterSavedZone(user);
                } catch (RuntimeException error) {
                    successful = false;
                    // 1분마다 회원별로 다시 시도해서, 경고에는 원인 문장만 남기고 스택은 debug 로 (같은 오류가 반복돼도 로그가 넘치지 않게)
                    log.warn("Contract expense registration failed for user {}: {}", user, error.toString());
                    log.debug("Contract expense registration failure detail for user {}", user, error);
                }
            }
        }
        return successful;
    }
}
