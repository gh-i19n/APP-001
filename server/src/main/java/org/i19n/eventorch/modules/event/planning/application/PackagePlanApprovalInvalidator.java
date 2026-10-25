package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;

import java.util.UUID;

/** Keeps a reviewed package from silently retaining approval after its plan changes. */
public final class PackagePlanApprovalInvalidator {

    private PackagePlanApprovalInvalidator() {}

    /**
     * Returns a READY package to preparation when it is edited before handover.
     * Once Coordination is complete, approved plan edits are rejected instead.
     */
    public static DeliveryPackage prepareForPlanEdit(
        Event event,
        DeliveryPackage deliveryPackage,
        CoordinationCommercialPort commercialPort,
        EventCollaborationService collaborationService,
        UUID actorId
    ) {
        DeliveryPackageStatus status = deliveryPackage.getLifecycleStatus();
        boolean approvedForPlan = status == DeliveryPackageStatus.READY
            || status == DeliveryPackageStatus.ACTIVE
            || status == DeliveryPackageStatus.DELIVERED
            || status == DeliveryPackageStatus.ACCEPTED;
        boolean coordinationComplete =
            event.getStageStatus(EventStage.COORDINATION) == StageStatus.COMPLETE;

        if (approvedForPlan && coordinationComplete) {
            throw new IllegalStateException(
                "The approved Coordination plan is in Control. Event governance must reopen the package before changes can be made.");
        }
        if (status != DeliveryPackageStatus.READY) return deliveryPackage;

        deliveryPackage.setLifecycleStatus(DeliveryPackageStatus.DRAFT);
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        commercialPort.lockPlanByEventId(event.getId()).ifPresent(plan -> {
            if (plan.invalidateDependencySetup()) commercialPort.savePlan(plan);
        });
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_STATUS_CHANGED",
            "DELIVERY_PACKAGE",
            saved.getId(),
            actorId,
            saved.getName()
                + " moved from READY to DRAFT because its approved plan changed. "
                + "Submit it again for Lead Planner review.",
            null
        );
        return saved;
    }
}
