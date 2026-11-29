package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.DeemedAcceptanceEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliverableAcceptanceMethod;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * The deemed-acceptance sweep. It flips every SUBMITTED deliverable whose
 * event-aware window has elapsed to ACCEPTED — marked {@code DEEMED} with no
 * human acceptor — and then runs the same cascade a human acceptance would, so
 * the engagement can auto-advance.
 *
 * <p>It runs in system context (no signed-in user, no TenantContext), so it
 * resolves each deliverable's package and event explicitly rather than assuming
 * a tenant scope. It is idempotent by construction: only SUBMITTED, deemed-
 * enabled, and past-deadline rows are touched, and each flip moves the row out
 * of that candidate set.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DeemedAcceptanceService {

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final DeemedAcceptanceEvaluator evaluator;
    private final AdvanceDeliveryLifecycleService advanceLifecycle;
    private final EventCollaborationService collaborationService;
    private final ApplicationTime applicationTime;

    /** Accepts every due deliverable and cascades. Safe to run repeatedly. */
    @Transactional
    public void sweep() {
        Instant now = applicationTime.now();
        int accepted = 0;
        for (PackageDeliverable deliverable : commercialPort.findSubmittedDeemedCandidates()) {
            DeliveryPackage deliveryPackage =
                commercialPort.findPackageById(deliverable.getDeliveryPackageId()).orElse(null);
            if (deliveryPackage == null) {
                continue;
            }
            Event event = eventPort.findEventById(deliveryPackage.getEventId()).orElse(null);
            if (event == null || !evaluator.isDue(
                deliverable, event.getStartDate(), event.getTimezone(), now)) {
                continue;
            }
            deliverable.setStatus(PackageDeliverableStatus.ACCEPTED);
            deliverable.setAcceptedBy(null); // no human acceptor for a deemed accept
            deliverable.setAcceptedAt(now);
            deliverable.setAcceptanceMethod(DeliverableAcceptanceMethod.DEEMED);
            PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
            collaborationService.trackPackageActivity(
                event.getOrganizationId(),
                event.getId(),
                deliveryPackage.getId(),
                "PACKAGE_DELIVERABLE_DEEMED_ACCEPTED",
                "PACKAGE_DELIVERABLE",
                saved.getId(),
                null,
                "Deliverable deemed accepted after its window elapsed: " + saved.getName(),
                null
            );
            advanceLifecycle.onDeliverableSettled(event, saved, null);
            accepted++;
        }
        if (accepted > 0) {
            log.info("Deemed-acceptance sweep accepted {} deliverable(s)", accepted);
        }
    }
}
