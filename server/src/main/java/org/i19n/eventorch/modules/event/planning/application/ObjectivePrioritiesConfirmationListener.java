package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.domain.event.UnderstandingConfirmedEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
public class ObjectivePrioritiesConfirmationListener {

    private final ObjectivePrioritiesService objectivePrioritiesService;

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onUnderstandingConfirmed(UnderstandingConfirmedEvent event) {
        objectivePrioritiesService.generateDraft(event.planId());
    }
}
