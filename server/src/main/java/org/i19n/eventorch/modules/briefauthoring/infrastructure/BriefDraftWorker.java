package org.i19n.eventorch.modules.briefauthoring.infrastructure;

import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftStore;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import jakarta.annotation.PreDestroy;
import java.util.concurrent.*;

/** Guest generation has separate bounded capacity from authenticated brief intake. */
@Component
public class BriefDraftWorker {
    private final BriefDraftStore store;
    private final BriefDraftService service;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Semaphore slot = new Semaphore(1);
    public BriefDraftWorker(BriefDraftStore store, BriefDraftService service) { this.store = store; this.service = service; }
    @Scheduled(fixedDelay = 1500)
    public void tick() {
        if (!slot.tryAcquire()) return;
        try {
            var next = store.claim();
            if (next.isEmpty()) { slot.release(); return; }
            worker.execute(() -> { try { service.process(next.get()); } finally { slot.release(); } });
        } catch (RuntimeException e) { slot.release(); throw e; }
    }
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 60_000)
    public void cleanup() { store.cleanup(); }
    @PreDestroy public void stop() { worker.shutdownNow(); }
}
