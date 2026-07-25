package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.planning.application.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.planning.application.exception.PlanNotReadyForApprovalException;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BudgetLineRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventBudgetRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanObjectiveRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.WorkstreamRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;

import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class ApprovePlanGateTest {

    @Autowired
    private CorporatePlanGenerationService service;
    @Autowired
    private CorporateEventPlanRepository planRepository;
    @Autowired
    private EventRepository eventRepository;
    @Autowired
    private BriefUnderstandingRepository understandingRepository;
    @Autowired
    private WorkstreamRepository workstreamRepository;
    @Autowired
    private ServiceRequirementRepository serviceRequirementRepository;
    @Autowired
    private EventBudgetRepository eventBudgetRepository;
    @Autowired
    private BudgetLineRepository budgetLineRepository;
    @Autowired
    private PlanObjectiveRepository objectiveRepository;
    @Autowired
    private ApprovalRepository approvalRepository;
    @Autowired
    private org.i19n.eventorch.modules.event.planning.infrastructure.repository.BudgetEstimateRepository budgetEstimateRepository;
    @Autowired
    private TenantContext tenantContext;

    // TenantContext is @RequestScope, normally populated by TenantFilter from
    // the request JWT. approvePlan() reads the dashboard snapshot, which reads
    // the current organization, so a request scope must be opened by hand here
    // the same way the filter would for a real HTTP request.
    @BeforeEach
    void seedTenantContext() {
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest()));
        tenantContext.populate(UUID.randomUUID(), UUID.randomUUID(), "planner@example.com", "ORG_ADMIN", Set.of());
    }

    @AfterEach
    void clearTenantContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void rejectsApprovalWhenChecklistIncomplete() {
        CorporateEventPlan plan = seedPlan(ServiceRequirementStatus.SCOPED);

        assertThatThrownBy(() -> service.approvePlan(plan.getId()))
                .isInstanceOf(PlanNotReadyForApprovalException.class);

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_READY);
        assertThat(reloaded.getApprovedAt()).isNull();
    }

    @Test
    void approvesWhenChecklistComplete() {
        CorporateEventPlan plan = seedPlan(ServiceRequirementStatus.READY_FOR_COORDINATION);
        approveConcept(plan.getEventId());

        CorporateEventPlan result = service.approvePlan(plan.getId());

        assertThat(result.getStatus()).isEqualTo(EventPlanStatus.PLANNING_APPROVED);
        assertThat(result.getApprovedAt()).isNotNull();

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_APPROVED);
    }

    private CorporateEventPlan seedPlan(ServiceRequirementStatus serviceStatus) {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();
        UUID budgetLineId = UUID.randomUUID();
        UUID workstreamId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(UUID.randomUUID());
        event.setName("Gate Test Summit");
        event.setSlug("gate-test-summit");
        event.setEventCode("EVT-001");
        event.setCreatedBy(UUID.randomUUID());
        event.setVenueName("Grand Hall");
        event.setStartDate(LocalDate.of(2026, 6, 15));
        event.setEndDate(LocalDate.of(2026, 6, 16));
        event.setAttendeeCount(150);
        eventRepository.save(event);

        EventBudget budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        budget.setTotalAmount(BigDecimal.valueOf(50_000));
        budget.setCurrency("GBP");
        eventBudgetRepository.save(budget);

        BudgetLine budgetLine = new BudgetLine();
        budgetLine.setId(budgetLineId);
        budgetLine.setEventBudgetId(budgetId);
        budgetLine.setLabel("Core services");
        budgetLine.setAllocatedAmount(BigDecimal.valueOf(25_000));
        budgetLineRepository.save(budgetLine);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        plan.setEventName("Gate Test Summit");
        plan.setEventSummary("Ready for coordination");
        plan.setCategory("CORPORATE_EVENT");
        plan.setStatus(EventPlanStatus.PLANNING_READY);
        plan.setBigIdeaJson("{\"status\":\"APPROVED\"}");
        plan.setCreatedBy(UUID.randomUUID());
        planRepository.save(plan);

        BriefUnderstanding understanding = new BriefUnderstanding();
        understanding.setId(UUID.randomUUID());
        understanding.setPlanId(planId);
        understanding.setEventId(eventId);
        understanding.setCurrentDocumentId(UUID.randomUUID());
        understanding.setStatus(BriefUnderstandingStatus.CONFIRMED);
        understanding.setLatestVersionNumber(1);
        try {
            understanding.setDraftJson(
                    JsonMapper.builder().build().writeValueAsString(normalizationWithScope()));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to seed the brief understanding fixture.", exception);
        }
        understanding.setCreatedBy(UUID.randomUUID());
        understandingRepository.saveUnderstanding(understanding);

        PlanObjective objective = new PlanObjective();
        objective.setId(UUID.randomUUID());
        objective.setPlanId(planId);
        objective.setSortOrder(1);
        objective.setText("Deliver a controlled handover");
        objectiveRepository.save(objective);

        // An approved budget estimate is a Concept gate blocker.
        org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate estimate =
            new org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate();
        estimate.setId(UUID.randomUUID());
        estimate.setPlanId(planId);
        estimate.setEventId(eventId);
        estimate.setStatus(
            org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus.APPROVED);
        estimate.setDraftJson("{\"draft\":{\"lines\":[]},\"analysis\":null}");
        estimate.setLatestVersionNumber(1);
        estimate.setLatestApprovedVersionId(UUID.randomUUID());
        budgetEstimateRepository.save(estimate);

        Workstream workstream = new Workstream();
        workstream.setId(workstreamId);
        workstream.setPlanId(planId);
        workstream.setName("Workstream Operations");
        workstream.setWorkstreamCode("WS-1");
        workstream.setPriority(Priority.CRITICAL);
        workstream.setLeadTeamMemberId(UUID.randomUUID());
        workstreamRepository.save(workstream);

        ServiceRequirement serviceRequirement = new ServiceRequirement();
        serviceRequirement.setId(UUID.randomUUID());
        serviceRequirement.setPlanId(planId);
        serviceRequirement.setServiceName("Service Operations");
        serviceRequirement.setServiceCode("svc-operations");
        serviceRequirement.setCategory("CORE");
        serviceRequirement.setStatus(serviceStatus);
        serviceRequirement.setLifecycleStatus(ServiceRequirementLifecycle.IDENTIFIED);
        serviceRequirement.setRequiredPhase(PhaseScope.PLANNING);
        serviceRequirement.setPriority(Priority.CRITICAL);
        serviceRequirement.setTiming(ServiceTiming.PRE_EVENT);
        serviceRequirement.setWorkstreamId("WS-1");
        serviceRequirement.setAssignedTeamMemberId(UUID.randomUUID());
        serviceRequirement.setBudgetLineId(budgetLineId);
        serviceRequirement.setRequirementsJson("[\"Setup\"]");
        serviceRequirement.setDeliverablesJson("[\"Run sheet\"]");
        serviceRequirement.setAcceptanceCriteriaJson("[\"Signed off\"]");
        serviceRequirementRepository.save(serviceRequirement);

        return plan;
    }

    private void approveConcept(UUID eventId) {
        Approval approval = new Approval();
        approval.setEventId(eventId);
        approval.setSubjectType(ApprovalSubjectType.EVENT_PLAN);
        approval.setTitle("Approve the event concept");
        approval.setStatus(ApprovalStatus.APPROVED);
        approval.setRequestedBy(UUID.randomUUID());
        approvalRepository.save(approval);
        // Mirror ConceptLockOnApprovalListener: a granted concept approval
        // locks the concept baseline, which the EVENT_PLAN_APPROVED readiness
        // check now reads.
        Event event = eventRepository.findById(eventId).orElseThrow();
        event.setConceptLockedAt(java.time.Instant.now());
        eventRepository.save(event);
    }

    private CorporateEventNormalization normalizationWithScope() {
        return new CorporateEventNormalization(
                null, null, null, java.util.List.of(), null, null,
                new CorporateEventNormalization.Scope(
                        java.util.List.of("Venue setup"),
                        java.util.List.of("Off-site excursions"),
                        java.util.List.of("Run sheet")),
                null, null, null, null, null, null, null, null, null, null, null,
                java.util.List.of(), java.util.List.of(), java.util.List.of(), null);
    }
}
