package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs the deemed-acceptance sweep once daily. This is a thin trigger only —
 * all logic lives in {@link DeemedAcceptanceService} so it can be unit-tested
 * without the scheduler. Scheduling is already enabled application-wide.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DeemedAcceptanceJob {

    private final DeemedAcceptanceService deemedAcceptanceService;

    /** Fires at 08:30 daily, shortly after the existing deadline job at 08:00. */
    @Scheduled(cron = "0 30 8 * * *")
    public void run() {
        log.info("Running deemed-acceptance sweep");
        deemedAcceptanceService.sweep();
    }
}
