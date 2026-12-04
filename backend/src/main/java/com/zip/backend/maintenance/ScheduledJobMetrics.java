package com.zip.backend.maintenance;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.BooleanSupplier;
import org.springframework.stereotype.Component;

@Component
public class ScheduledJobMetrics {
    private final MeterRegistry registry;
    private final Clock clock;

    public ScheduledJobMetrics(MeterRegistry registry, Clock clock) {
        this.registry = registry;
        this.clock = clock;
    }

    public Job register(String job) {
        return new Job(job);
    }

    public final class Job {
        private final Timer success;
        private final Timer failure;
        private final AtomicLong lastSuccess = new AtomicLong();

        private Job(String job) {
            success = registry.timer("zip.scheduled.job.duration", "task", job, "result", "success");
            failure = registry.timer("zip.scheduled.job.duration", "task", job, "result", "failure");
            Gauge.builder("zip.scheduled.job.last.success.timestamp.seconds", lastSuccess, AtomicLong::get)
                .description("Unix timestamp of the last fully successful run, or zero before the first success")
                .tag("task", job)
                .register(registry);
        }

        public void record(BooleanSupplier work) {
            var sample = Timer.start(registry);
            boolean successful = false;
            try {
                successful = work.getAsBoolean();
                if (successful) lastSuccess.set(clock.instant().getEpochSecond());
            } finally {
                sample.stop(successful ? success : failure);
            }
        }
    }
}
