package org.i19n.eventorch.modules.event.planning.infrastructure.realtime;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Forwards realtime signals to connected SSE clients only AFTER the
 * publishing transaction commits, so a client that refetches on the nudge
 * reads committed data. The listener does no database work, so it needs no
 * transaction of its own.
 */
@Component
@RequiredArgsConstructor
public class RealtimeSignalListener {

    private final SseEmitterRegistry registry;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onSignal(RealtimeSignal signal) {
        registry.publish(signal);
    }
}
