package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanningIssuePatchApplierTest {

    @Mock
    private CorporateEventPlanRepository planRepository;

    @Mock
    private ServiceRequirementRepository serviceRequirementRepository;

    @Mock
    private RiskItemRepository riskItemRepository;

    @InjectMocks
    private PlanningIssuePatchApplier applier;

    @Test
    void servicePatchMutatesServiceRequirementBeforeMarkingApplied() {
        UUID eventId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        ServiceRequirement service = new ServiceRequirement();
        service.setId(serviceId);
        service.setPlanId(planId);
        service.setStatus(ServiceRequirementStatus.MISSING);

        PlanPatch patch = patch(
            eventId,
            PlanPatch.PatchOperation.UPDATE_SERVICE,
            "SERVICE",
            serviceId.toString(),
            "{\"required\":true,\"scope\":[\"Dedicated registration desk\"],\"status\":\"REQUIRED\"}"
        );

        when(planRepository.findByEventId(eventId)).thenReturn(Optional.of(plan));
        when(serviceRequirementRepository.findById(serviceId)).thenReturn(Optional.of(service));

        PlanPatch.PatchStatus status = applier.apply(patch);

        assertThat(status).isEqualTo(PlanPatch.PatchStatus.APPLIED);
        assertThat(service.getStatus()).isEqualTo(ServiceRequirementStatus.REQUIRED);
        assertThat(service.getScopeJson()).contains("Dedicated registration desk");
        assertThat(patch.getFailureReason()).isNull();
        verify(serviceRequirementRepository).save(service);
    }

    @Test
    void riskPatchMutatesRiskMitigationBeforeMarkingApplied() {
        UUID eventId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();
        UUID riskId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        RiskItem risk = new RiskItem();
        risk.setId(riskId);
        risk.setPlanId(planId);

        PlanPatch patch = patch(
            eventId,
            PlanPatch.PatchOperation.UPDATE_RISK,
            "RISK",
            riskId.toString(),
            "{\"mitigation\":\"Add backup registration staff.\"}"
        );

        when(planRepository.findByEventId(eventId)).thenReturn(Optional.of(plan));
        when(riskItemRepository.findById(riskId)).thenReturn(Optional.of(risk));

        PlanPatch.PatchStatus status = applier.apply(patch);

        assertThat(status).isEqualTo(PlanPatch.PatchStatus.APPLIED);
        assertThat(risk.getMitigation()).isEqualTo("Add backup registration staff.");
        assertThat(patch.getFailureReason()).isNull();
        verify(riskItemRepository).save(risk);
    }

    @Test
    void unsupportedPatchFailsInsteadOfBeingMarkedApplied() {
        PlanPatch patch = patch(
            UUID.randomUUID(),
            PlanPatch.PatchOperation.ADD_ACTIVITY,
            "PROGRAMME",
            "event",
            "{\"title\":\"Confirm activity\"}"
        );

        PlanPatch.PatchStatus status = applier.apply(patch);

        assertThat(status).isEqualTo(PlanPatch.PatchStatus.FAILED);
        assertThat(patch.getFailureReason()).contains("not supported");
    }

    private CorporateEventPlan plan(UUID planId, UUID eventId) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        return plan;
    }

    private PlanPatch patch(
        UUID eventId,
        PlanPatch.PatchOperation operation,
        String targetType,
        String targetId,
        String patchJson
    ) {
        PlanPatch patch = new PlanPatch();
        patch.setId(UUID.randomUUID());
        patch.setEventId(eventId);
        patch.setIssueId(UUID.randomUUID());
        patch.setOperation(operation);
        patch.setTargetType(targetType);
        patch.setTargetId(targetId);
        patch.setPatchJson(patchJson);
        return patch;
    }
}
