package org.i19n.eventorch.modules.event.application.listener;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.stateMachine.ServiceStatusStateMachine;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRepository;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderAcceptedEvent;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderDeclinedEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Bridges the invitation aggregate's decision events back into the Service aggregate.
 * Runs AFTER_COMMIT so the invitation transaction is durable before we mutate
 * the service — if this listener fails, the invitation row is still ACCEPTED/DECLINED
 * (good for audit) and an operator can replay manually.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ServiceInvitationListener {

    private final ServiceRepository serviceRepository;
    private final ServiceStatusStateMachine stateMachine;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onAccepted(ProviderAcceptedEvent event) {
        serviceRepository.findById(event.serviceId()).ifPresentOrElse(
            service -> {
                service.acceptProvider(stateMachine);
                serviceRepository.save(service);
                log.info("Service {} marked ASSIGNED on provider acceptance (invitation={})",
                    event.serviceId(), event.invitationId());
            },
            () -> log.warn("Service {} not found for ProviderAcceptedEvent (invitation={})",
                event.serviceId(), event.invitationId())
        );
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onDeclined(ProviderDeclinedEvent event) {
        serviceRepository.findById(event.serviceId()).ifPresentOrElse(
            service -> {
                handleDecline(service);
                log.info("Service {} cleared provider on decline (invitation={})",
                    event.serviceId(), event.invitationId());
            },
            () -> log.warn("Service {} not found for ProviderDeclinedEvent (invitation={})",
                event.serviceId(), event.invitationId())
        );
    }

    private void handleDecline(Service service) {
        service.declineProvider();
        serviceRepository.save(service);
    }
}
