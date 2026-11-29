package org.i19n.eventorch.modules.event.intake.infrastructure;

import org.i19n.eventorch.modules.event.intake.application.BriefAttemptProcessor;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import jakarta.annotation.PreDestroy;
import java.util.concurrent.*;

/** Bounded local execution; PostgreSQL leases make work durable across restarts. */
@Component
public class BriefAttemptWorker {
    private final BriefAttemptStore store;
    private final BriefAttemptProcessor processor;
    private final ExecutorService workers = Executors.newFixedThreadPool(2);
    private final Semaphore slots = new Semaphore(2);
    public BriefAttemptWorker(BriefAttemptStore store,BriefAttemptProcessor processor) { this.store=store; this.processor=processor; }
    @Scheduled(fixedDelay=2000)
    public void tick() {
        if (!slots.tryAcquire()) return;
        try {
            var next=store.claim();
            if (next.isEmpty()) { slots.release(); return; }
            workers.execute(()-> { try { processor.process(next.get()); } finally { slots.release(); } });
        } catch (RuntimeException e) { slots.release(); throw e; }
    }
    @PreDestroy public void stop() { workers.shutdownNow(); }
}
