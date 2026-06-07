package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.MissingFieldAssignmentResponse;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MissingFieldAssignmentService {

    private final MissingFieldRepository missingFieldRepository;
    private final CorporateEventPlanRepository planRepository;
    private final UserRepository userRepository;

    @Transactional
    public MissingFieldAssignmentResponse assign(
        UUID planId,
        UUID fieldId,
        UUID assigneeId,
        UUID organizationId,
        UUID assignedBy
    ) {
        MissingField field = findField(planId, fieldId, organizationId);
        userRepository.findByIdAndOrganizationId(assigneeId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Assignee is not a member of this organization."));

        field.setAssignedTo(assigneeId);
        field.setAssignedBy(assignedBy);
        field.setAssignedAt(Instant.now());
        return MissingFieldAssignmentResponse.from(missingFieldRepository.save(field));
    }

    @Transactional
    public MissingFieldAssignmentResponse unassign(
        UUID planId,
        UUID fieldId,
        UUID organizationId
    ) {
        MissingField field = findField(planId, fieldId, organizationId);
        field.setAssignedTo(null);
        field.setAssignedBy(null);
        field.setAssignedAt(null);
        return MissingFieldAssignmentResponse.from(missingFieldRepository.save(field));
    }

    private MissingField findField(UUID planId, UUID fieldId, UUID organizationId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        userRepository.findByIdAndOrganizationId(plan.getCreatedBy(), organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Plan does not belong to this organization."));

        MissingField field = missingFieldRepository.findById(fieldId)
            .orElseThrow(() -> new IllegalArgumentException("Missing field not found: " + fieldId));
        if (!field.getPlanId().equals(planId)) {
            throw new IllegalArgumentException("Missing field does not belong to this plan.");
        }
        return field;
    }
}
