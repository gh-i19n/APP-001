package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.exception.PlanNotReadyForApprovalException;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningBriefRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.WorkstreamRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Verifies that {@link CorporatePlanGenerationService#approvePlan(UUID)} hard-gates approval on the
 * readiness checklist: a PLANNING_READY plan that fails any checklist item must be rejected, while a
 * fully-ready plan must flip to PLANNING_APPROVED. Fixtures are seeded directly through repositories
 * so the readiness conditions are fully deterministic.
 */
@SpringBootTest
class ApprovePlanGateTest {

    @Autowired private CorporatePlanGenerationService service;
    @Autowired private CorporateEventPlanRepository planRepository;
    @Autowired private PlanningBriefRepository briefRepository;
    @Autowired private WorkstreamRepository workstreamRepository;
    @Autowired private ServiceRequirementRepository serviceRequirementRepository;

    @Test
    void rejectsApprovalWhenChecklistIncomplete() {
        // PLANNING_READY plan with a HIGH-priority service still unscoped (REQUIRED) and 0% progress.
        CorporateEventPlan plan = seedPlan();
        seedWorkstream(plan.getId(), "WS-01");
        seedService(plan.getId(), "WS-01", Priority.HIGH, ServiceRequirementStatus.REQUIRED);

        assertThatThrownBy(() -> service.approvePlan(plan.getId()))
            .isInstanceOf(PlanNotReadyForApprovalException.class);

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isNotEqualTo(EventPlanStatus.PLANNING_APPROVED);
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_READY);
        assertThat(reloaded.getApprovedAt()).isNull();
    }

    @Test
    void approvesWhenChecklistComplete() {
        // All critical services CONFIRMED (scoped+, progress 100%), no dependencies or risks to fail.
        CorporateEventPlan plan = seedPlan();
        seedWorkstream(plan.getId(), "WS-01");
        seedService(plan.getId(), "WS-01", Priority.CRITICAL, ServiceRequirementStatus.CONFIRMED);

        CorporateEventPlan result = service.approvePlan(plan.getId());

        assertThat(result.getStatus()).isEqualTo(EventPlanStatus.PLANNING_APPROVED);
        assertThat(result.getApprovedAt()).isNotNull();

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_APPROVED);
    }

    private CorporateEventPlan seedPlan() {
        PlanningBrief brief = new PlanningBrief();
        brief.setOrganizationId(UUID.randomUUID());
        brief.setSourceType("TEXT");
        brief.setRawText("Seed brief");
        brief.setStatus(EventPlanStatus.PLANNING_READY);
        brief.setCreatedBy(UUID.randomUUID());
        brief.setCreatedAt(Instant.now());
        brief.setUpdatedAt(Instant.now());
        brief = briefRepository.save(brief);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setBriefId(brief.getId());
        plan.setEventName("Gate Test Summit");
        plan.setCategory("CORPORATE_EVENT");
        plan.setStatus(EventPlanStatus.PLANNING_READY);
        // PLAN_GENERATED checks getPlan(planId) != null, which deserializes generatedPlanJson.
        plan.setGeneratedPlanJson("{\"eventSummary\":\"Gate Test Summit\"}");
        plan.setCreatedBy(UUID.randomUUID());
        plan.setCreatedAt(Instant.now());
        plan.setUpdatedAt(Instant.now());
        return planRepository.save(plan);
    }

    private void seedWorkstream(UUID planId, String code) {
        Workstream w = new Workstream();
        w.setPlanId(planId);
        w.setWorkstreamCode(code);
        w.setName("Workstream " + code);
        w.setPriority(Priority.HIGH);
        w.setCreatedAt(Instant.now());
        w.setUpdatedAt(Instant.now());
        workstreamRepository.save(w);
    }

    private void seedService(
        UUID planId, String workstreamCode, Priority priority, ServiceRequirementStatus status
    ) {
        ServiceRequirement sr = new ServiceRequirement();
        sr.setPlanId(planId);
        sr.setServiceName("Service for " + workstreamCode);
        sr.setServiceCode("svc-" + workstreamCode.toLowerCase());
        sr.setCategory("CORE");
        sr.setStatus(status);
        sr.setPriority(priority);
        sr.setRequiredPhase(PhaseScope.PLANNING);
        sr.setTiming(ServiceTiming.PRE_EVENT);
        sr.setWorkstreamId(workstreamCode);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        serviceRequirementRepository.save(sr);
    }
}
