package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;

import java.util.UUID;

/**
 * API-facing workstream shape. Controllers use this instead of returning the
 * JPA entity directly so persistence details can change without changing the
 * frontend contract.
 */
public record WorkstreamResponse(
        UUID id,
        UUID planId,
        String name,
        String workstreamCode,
        String description,
        String ownerRole,
        EventCapability capabilityType,
        Priority priority,
        UUID leadTeamMemberId) {

    /** Converts the domain entity into the stable HTTP response DTO. */
    public static WorkstreamResponse from(Workstream workstream) {
        return new WorkstreamResponse(
                workstream.getId(),
                workstream.getPlanId(),
                workstream.getName(),
                workstream.getWorkstreamCode(),
                workstream.getDescription(),
                workstream.getOwnerRole(),
                workstream.getCapabilityType(),
                workstream.getPriority(),
                workstream.getLeadTeamMemberId());
    }
}
