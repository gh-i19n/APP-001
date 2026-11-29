package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

/**
 * The delivery cascade. When a deliverable settles — accepted (by a person or by
 * the deemed-acceptance sweep) or waived — this advances its provider engagement
 * toward ACCEPTED, but only once EVERY deliverable of that engagement is done.
 *
 * <p>By deliberate design it never touches the delivery package: accepting the
 * accountable package outcome stays a guided human action (see
 * {@code readyToAccept} on the workspace). This keeps automation on the
 * lower-stakes vendor-relationship state and a human on the accountable one.
 *
 * <p>The {@code actorOrNull} argument lets the same code serve a signed-in
 * request (the planner who accepted) and the system sweep (no user), attributing
 * the activity trail accordingly.
 */
@Service
@RequiredArgsConstructor
public class AdvanceDeliveryLifecycleService {

    private final ApplicationTime applicationTime;

    private static final String ENTITY_TYPE = "DELIVERY_PACKAGE";

    /** A deliverable counts as "done" for cascade purposes when accepted or waived. */
    private static final EnumSet<PackageDeliverableStatus> DONE =
        EnumSet.of(PackageDeliverableStatus.ACCEPTED, PackageDeliverableStatus.WAIVED);

    /** The states from which the engagement may auto-advance to ACCEPTED. */
    private static final EnumSet<ServiceEngagementStatus> DELIVERY_SPAN =
        EnumSet.of(ServiceEngagementStatus.CONTRACTED, ServiceEngagementStatus.IN_DELIVERY,
            ServiceEngagementStatus.DELIVERED);

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationService collaborationService;

    /**
     * Cascade entry point; safe to call from a request or the system sweep.
     * A deliverable with no engagement (package-level) cascades to nothing.
     */
    @Transactional
    public void onDeliverableSettled(Event event, PackageDeliverable deliverable, UUID actorOrNull) {
        UUID engagementId = deliverable.getServiceEngagementId();
        if (engagementId == null) {
            return;
        }
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, deliverable.getDeliveryPackageId())
            .orElse(null);
        if (engagement == null || !DELIVERY_SPAN.contains(engagement.getLifecycleStatus())) {
            return;
        }
        List<PackageDeliverable> engagementDeliverables = commercialPort
            .findDeliverablesByPackageId(deliverable.getDeliveryPackageId()).stream()
            .filter(item -> engagementId.equals(item.getServiceEngagementId()))
            .toList();
        if (engagementDeliverables.isEmpty()
            || !engagementDeliverables.stream().allMatch(item -> DONE.contains(item.getStatus()))) {
            return; // nothing to complete, or work still outstanding
        }
        ServiceEngagementStatus before = engagement.getLifecycleStatus();
        advanceToAccepted(engagement);
        if (engagement.getLifecycleStatus() != before) {
            commercialPort.saveEngagement(engagement);
            collaborationService.trackPackageActivity(
                event.getOrganizationId(),
                event.getId(),
                deliverable.getDeliveryPackageId(),
                "SERVICE_ENGAGEMENT_AUTO_ACCEPTED",
                ENTITY_TYPE,
                engagement.getId(),
                actorOrNull,
                engagement.getName() + " auto-advanced to ACCEPTED (all deliverables done)",
                null
            );
        }
    }

    /**
     * Walks the linear engagement chain up to ACCEPTED one step at a time,
     * stamping the acceptance timestamp when it arrives. Reuses the same order
     * the manual transition guard enforces, so no invalid jump is possible.
     */
    private void advanceToAccepted(ServiceEngagement engagement) {
        while (engagement.getLifecycleStatus() != ServiceEngagementStatus.ACCEPTED) {
            ServiceEngagementStatus next = switch (engagement.getLifecycleStatus()) {
                case CONTRACTED -> ServiceEngagementStatus.IN_DELIVERY;
                case IN_DELIVERY -> ServiceEngagementStatus.DELIVERED;
                case DELIVERED -> ServiceEngagementStatus.ACCEPTED;
                default -> null; // outside the delivery span; stop defensively
            };
            if (next == null) {
                return;
            }
            engagement.setLifecycleStatus(next);
            if (next == ServiceEngagementStatus.ACCEPTED) {
                engagement.setAcceptedAt(applicationTime.now());
            }
        }
    }
}
