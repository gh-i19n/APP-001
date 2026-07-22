package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class PlanReadinessEvaluatorTest {

    private final PlanReadinessEvaluator evaluator = new PlanReadinessEvaluator();

    @Test
    void uninitializedManualPlanDoesNotReceiveInflatedReadinessCoverage() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        plan.setEventSummary(null);
        plan.setBigIdeaJson(null);

        PlanReadinessEvaluator.PlanReadinessContext context =
            new PlanReadinessEvaluator.PlanReadinessContext(
                plan,
                event(eventId),
                false,
                false,
                null,
                false,
                false,
                false,
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                true,
                List.of(),
                0,
                false
            );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(readiness.coveragePercent()).isLessThan(25);
        assertThat(check(readiness, "PLANNING_WORKSPACE_INITIALIZED").complete()).isFalse();
        assertThat(check(readiness, "WORKSTREAMS_HAVE_SERVICES").complete()).isFalse();
        assertThat(check(readiness, "CRITICAL_SERVICES_READY").complete()).isFalse();
    }

    @Test
    void coreEventDetailsUseCanonicalEventDescriptionAndAllowSingleDayDates() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        plan.setEventSummary(null);

        Event event = event(eventId);
        event.setDescription("A one-day forum for enterprise customers.");
        event.setEndDate(null);

        PlanReadinessEvaluator.PlanReadinessContext context =
            new PlanReadinessEvaluator.PlanReadinessContext(
                plan,
                event,
                true,
                true,
                null,
                true,
                true,
                false,
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                true,
                List.of(),
                0,
                false
            );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);
        PlanningDashboardSnapshotResponse.ReadinessCheck baseline =
            check(readiness, "EVENT_BASELINE_DEFINED");

        assertThat(baseline.complete()).isTrue();
        assertThat(baseline.label()).isEqualTo("Event fundamentals confirmed");
        assertThat(baseline.detail())
            .isEqualTo("Event name, summary, date, location, attendee count, and event type are confirmed.");
    }

    @Test
    void conceptGroupContainsOnlyPlanningKnowledgeChecks() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        PlanningDashboardSnapshotResponse.ReadinessGroup planFoundation = readiness.groups().stream()
            .filter(group -> group.code().equals("PLAN_FOUNDATION"))
            .findFirst()
            .orElseThrow();
        assertThat(planFoundation.checks().stream().map(PlanningDashboardSnapshotResponse.ReadinessCheck::code))
            .containsExactly(
                "BRIEF_CONFIRMED",
                "BIG_IDEA_APPROVED",
                "EVENT_BASELINE_DEFINED",
                "OBJECTIVES_DEFINED",
                "SCOPE_DEFINED",
                "BUDGET_ESTIMATE_APPROVED",
                "OPEN_QUESTIONS_RESOLVED",
                "EVENT_PLAN_APPROVED"
            );

        PlanningDashboardSnapshotResponse.ReadinessGroup serviceScope = readiness.groups().stream()
            .filter(group -> group.code().equals("SERVICE_SCOPE"))
            .findFirst()
            .orElseThrow();
        assertThat(serviceScope.checks().stream().map(PlanningDashboardSnapshotResponse.ReadinessCheck::code))
            .contains("PLANNING_WORKSPACE_INITIALIZED");
    }

    @Test
    void eventBaselineRequiresAttendeeCount() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );
        context.event().setAttendeeCount(null);

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);
        PlanningDashboardSnapshotResponse.ReadinessCheck baseline =
            check(readiness, "EVENT_BASELINE_DEFINED");

        assertThat(baseline.complete()).isFalse();
        assertThat(baseline.detail()).contains("attendee count");
    }

    /** A fully-ready context (via readyContext) with briefContent swapped out. */
    private PlanReadinessEvaluator.PlanReadinessContext contextWithBriefContent(
        CorporateEventNormalization briefContent
    ) {
        PlanReadinessEvaluator.PlanReadinessContext base = readyContext(
            List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
            true, List.of(), 100
        );
        return new PlanReadinessEvaluator.PlanReadinessContext(
            base.plan(), base.event(), base.briefGenerated(), base.briefConfirmed(),
            briefContent,
            base.bigIdeaGenerated(), base.bigIdeaApproved(), base.workspaceInitialized(),
            base.objectives(), base.workstreams(), base.services(), base.issues(), base.tasks(),
            base.deliverables(), base.approvals(), base.budgetLines(), base.dependencies(), base.risks(),
            base.graphValid(), base.graphIssues(), base.planProgressPercent(), base.budgetEstimateApproved()
        );
    }

    @Test
    void scopeDefinedRequiresNonEmptyInclusionsOrExclusions() {
        PlanReadinessEvaluator.PlanReadinessContext context = contextWithBriefContent(readyBriefContent());
        // readyBriefContent() has a non-empty scope; null it out for this test.
        CorporateEventNormalization noScope = new CorporateEventNormalization(
            null, context.briefContent().objectives(), null, List.of(), null, null,
            null, null, null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), null
        );
        context = contextWithBriefContent(noScope);

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(check(readiness, "SCOPE_DEFINED").complete()).isFalse();
    }

    @Test
    void scopeDefinedIsSatisfiedByInclusionsAlone() {
        CorporateEventNormalization.Scope scope =
            new CorporateEventNormalization.Scope(List.of("Keynote"), List.of(), List.of());
        CorporateEventNormalization briefContent = new CorporateEventNormalization(
            null, readyBriefContent().objectives(), null, List.of(), null, null,
            scope, null, null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), null
        );
        PlanReadinessEvaluator.PlanReadinessContext context = contextWithBriefContent(briefContent);

        assertThat(check(evaluator.evaluate(context), "SCOPE_DEFINED").complete()).isTrue();
    }

    @Test
    void openCriticalPlanningIssuesBlockReadiness() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(issue(PlanningIssue.PlanningIssueSeverity.CRITICAL, PlanningIssue.PlanningIssueStatus.OPEN, "Fix venue access")),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(readiness.blockerCount()).isEqualTo(2);
        assertThat(readiness.warningCount()).isZero();
        assertThat(readiness.canApprove()).isFalse();
        assertThat(check(readiness, "OPEN_BLOCKING_ISSUES_RESOLVED").complete()).isFalse();
    }

    @Test
    void openNonCriticalIssuesCreateWarningsButDoNotBlockHandover() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(issue(PlanningIssue.PlanningIssueSeverity.MEDIUM, PlanningIssue.PlanningIssueStatus.OPEN, "Confirm signage")),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(readiness.blockerCount()).isEqualTo(1);
        assertThat(readiness.warningCount()).isEqualTo(1);
        assertThat(readiness.canApprove()).isFalse();
        assertThat(check(readiness, "OPEN_NON_BLOCKING_ISSUES_TRACKED").complete()).isFalse();
    }

    @Test
    void resolvedAndDismissedIssuesDoNotBlock() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(
                issue(PlanningIssue.PlanningIssueSeverity.HIGH, PlanningIssue.PlanningIssueStatus.RESOLVED, "Resolved issue"),
                issue(PlanningIssue.PlanningIssueSeverity.LOW, PlanningIssue.PlanningIssueStatus.DISMISSED, "Dismissed issue")
            ),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_FOR_COORDINATION);
        assertThat(readiness.blockerCount()).isZero();
        assertThat(readiness.warningCount()).isZero();
        assertThat(readiness.canApprove()).isTrue();
        assertThat(check(readiness, "OPEN_BLOCKING_ISSUES_RESOLVED").complete()).isTrue();
        assertThat(check(readiness, "OPEN_NON_BLOCKING_ISSUES_TRACKED").complete()).isTrue();
    }

    @Test
    void criticalServiceAtScopedIsNotCoordinationReady() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(service(ServiceRequirementStatus.SCOPED, ServiceRequirementLifecycle.IDENTIFIED, true, true)),
            List.of(workstream(true)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(check(readiness, "CRITICAL_SERVICES_READY").complete()).isFalse();
        assertThat(readiness.canApprove()).isFalse();
    }

    @Test
    void criticalServiceAtReadyForCoordinationCanPass() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(service(ServiceRequirementStatus.READY_FOR_COORDINATION, ServiceRequirementLifecycle.IDENTIFIED, true, true)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_FOR_COORDINATION);
        assertThat(readiness.blockerCount()).isZero();
        assertThat(readiness.warningCount()).isZero();
        assertThat(readiness.canApprove()).isTrue();
    }

    @Test
    void missingServiceAndWorkstreamOwnersBlockReadiness() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(service(ServiceRequirementStatus.READY_FOR_COORDINATION, ServiceRequirementLifecycle.IDENTIFIED, false, true)),
            List.of(workstream(false)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(check(readiness, "WORKSTREAM_LEADS_ASSIGNED").complete()).isFalse();
        assertThat(check(readiness, "CRITICAL_SERVICES_ASSIGNED").complete()).isFalse();
    }

    @Test
    void invalidDependenciesBlockReadiness() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(
                dependency("DEP-1", Priority.CRITICAL, "", null, null)
            ),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(check(readiness, "DEPENDENCY_REASONS_COMPLETE").complete()).isFalse();
    }

    @Test
    void highCriticalRisksWithoutMitigationBlockReadiness() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(risk(Priority.CRITICAL, null)),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(check(readiness, "HIGH_RISKS_MITIGATED").complete()).isFalse();
    }

    @Test
    void plannerApprovalIsNotCountedAsPrerequisite() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(service(ServiceRequirementStatus.READY_FOR_COORDINATION, ServiceRequirementLifecycle.IDENTIFIED, true, true)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(context.plan().getApprovedAt()).isNull();
        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_FOR_COORDINATION);
        assertThat(readiness.canApprove()).isTrue();
    }

    @Test
    void readinessBecomesReadyWithGapsWhenOnlyWarningsRemain() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(issue(PlanningIssue.PlanningIssueSeverity.LOW, PlanningIssue.PlanningIssueStatus.OPEN, "Track catering")),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            95
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY);
        assertThat(readiness.blockerCount()).isEqualTo(1);
        assertThat(readiness.warningCount()).isEqualTo(1);
        assertThat(readiness.canApprove()).isFalse();
    }

    @Test
    void readinessBecomesReadyForCoordinationWhenAllEvidencePasses() {
        PlanReadinessEvaluator.PlanReadinessContext context = readyContext(
            List.of(),
            List.of(service(ServiceRequirementStatus.READY_FOR_COORDINATION, ServiceRequirementLifecycle.IDENTIFIED, true, true)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            true,
            List.of(),
            100
        );

        PlanningDashboardSnapshotResponse.CoordinationHandover readiness = evaluator.evaluate(context);

        assertThat(readiness.outcome()).isEqualTo(PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_FOR_COORDINATION);
        assertThat(readiness.blockerCount()).isZero();
        assertThat(readiness.warningCount()).isZero();
        assertThat(readiness.coveragePercent()).isEqualTo(100);
        assertThat(check(readiness, "BRIEF_CONFIRMED").complete()).isTrue();
        assertThat(check(readiness, "BIG_IDEA_APPROVED").complete()).isTrue();
    }

    private PlanReadinessEvaluator.PlanReadinessContext readyContext(
        List<PlanningIssue> issues,
        List<ServiceRequirement> services,
        List<Workstream> workstreams,
        List<ServiceTask> tasks,
        List<Deliverable> deliverables,
        List<RiskItem> risks,
        List<DependencyEdge> dependencies,
        List<Approval> approvals,
        boolean graphValid,
        List<String> graphIssues,
        Integer planProgressPercent
    ) {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        Event event = event(eventId);
        // "Fully ready" includes the client gate: the concept is approved and
        // locked (EVENT_PLAN_APPROVED reads the concept baseline lock).
        event.setConceptLockedAt(java.time.Instant.now());
        PlanObjective objective = objective(planId);
        EventBudget budget = budget(eventId);
        BudgetLine budgetLine = budgetLine(budget.getId());

        Workstream workstream = workstreams.isEmpty() ? workstream("WS-1", Priority.CRITICAL, true) : workstreams.get(0);
        workstream.setPlanId(planId);
        ServiceRequirement service = services.isEmpty()
            ? service(
                planId,
                workstream.getWorkstreamCode(),
                Priority.CRITICAL,
                ServiceRequirementStatus.READY_FOR_COORDINATION,
                ServiceRequirementLifecycle.IDENTIFIED,
                budgetLine.getId(),
                true,
                true
            )
            : services.get(0);
        service.setPlanId(planId);
        if (service.getWorkstreamId() == null || service.getWorkstreamId().isBlank()) {
            service.setWorkstreamId(workstream.getWorkstreamCode());
        }
        if (service.getBudgetLineId() == null) {
            service.setBudgetLineId(budgetLine.getId());
        }

        if (services.isEmpty()) {
            services = List.of(service);
        }
        if (workstreams.isEmpty()) {
            workstreams = List.of(workstream);
        }

        List<Approval> allApprovals = new ArrayList<>(approvals);
        allApprovals.add(approvedEventPlanApproval());

        return new PlanReadinessEvaluator.PlanReadinessContext(
            plan,
            event,
            true,
            true,
            readyBriefContent(),
            true,
            true,
            true,
            List.of(objective),
            workstreams,
            services,
            issues,
            tasks,
            deliverables,
            allApprovals,
            List.of(budgetLine),
            dependencies,
            risks,
            graphValid,
            graphIssues,
            planProgressPercent,
            true
        );
    }

    /** A client-approved EVENT_PLAN approval — readyContext() is "fully ready" including the client gate. */
    private Approval approvedEventPlanApproval() {
        Approval approval = new Approval();
        approval.setId(UUID.randomUUID());
        approval.setSubjectType(ApprovalSubjectType.EVENT_PLAN);
        approval.setStatus(ApprovalStatus.APPROVED);
        approval.setCreatedAt(Instant.now());
        return approval;
    }

    private CorporateEventPlan plan(UUID planId, UUID eventId) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        plan.setEventName("Coordination Summit");
        plan.setEventSummary("Ready for coordination");
        plan.setBigIdeaJson("{\"status\":\"APPROVED\"}");
        plan.setCategory("CORPORATE_EVENT");
        plan.setCreatedBy(UUID.randomUUID());
        return plan;
    }

    /** Brief content with scope populated — used by readyContext(). */
    private CorporateEventNormalization readyBriefContent() {
        return new CorporateEventNormalization(
            null,
            new CorporateEventNormalization.Objectives(null, List.of(), List.of(), null),
            null,
            List.of(),
            null,
            null,
            new CorporateEventNormalization.Scope(List.of("Keynote stage"), List.of(), List.of()),
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            List.of(),
            List.of(),
            List.of(),
            null
        );
    }

    private Event event(UUID eventId) {
        Event event = new Event();
        event.setId(eventId);
        event.setName("Coordination Summit");
        event.setSlug("coordination-summit");
        event.setEventCode("EVT-001");
        event.setCreatedBy(UUID.randomUUID());
        event.setVenueName("Grand Hall");
        event.setStartDate(LocalDate.of(2026, 6, 15));
        event.setEndDate(LocalDate.of(2026, 6, 16));
        event.setAttendeeCount(150);
        return event;
    }

    private PlanObjective objective(UUID planId) {
        PlanObjective objective = new PlanObjective();
        objective.setId(UUID.randomUUID());
        objective.setPlanId(planId);
        objective.setText("Deliver a controlled handover");
        objective.setSortOrder(1);
        return objective;
    }

    private Workstream workstream(String code, Priority priority, boolean withLead) {
        Workstream workstream = new Workstream();
        workstream.setId(UUID.randomUUID());
        workstream.setName("Workstream " + code);
        workstream.setWorkstreamCode(code);
        workstream.setPriority(priority);
        workstream.setLeadTeamMemberId(withLead ? UUID.randomUUID() : null);
        return workstream;
    }

    private Workstream workstream(boolean withLead) {
        return workstream("WS-1", Priority.CRITICAL, withLead);
    }

    private ServiceRequirement service(
        ServiceRequirementStatus status,
        ServiceRequirementLifecycle lifecycle,
        boolean withAssignee,
        boolean withDefinition
    ) {
        ServiceRequirement service = new ServiceRequirement();
        service.setId(UUID.randomUUID());
        service.setServiceName("Service WS-1");
        service.setServiceCode("svc-ws-1");
        service.setCategory("CORE");
        service.setStatus(status);
        service.setLifecycleStatus(lifecycle);
        service.setRequiredPhase(PhaseScope.PLANNING);
        service.setPriority(Priority.CRITICAL);
        service.setTiming(ServiceTiming.PRE_EVENT);
        service.setAssignedTeamMemberId(withAssignee ? UUID.randomUUID() : null);
        if (withDefinition) {
            service.setRequirementsJson("[\"Setup\"]");
            service.setDeliverablesJson("[\"Run sheet\"]");
            service.setAcceptanceCriteriaJson("[\"Signed off\"]");
        }
        return service;
    }

    private ServiceRequirement service(
        UUID planId,
        String workstreamCode,
        Priority priority,
        ServiceRequirementStatus status,
        ServiceRequirementLifecycle lifecycle,
        UUID budgetLineId,
        boolean withAssignee,
        boolean withDefinition
    ) {
        ServiceRequirement service = new ServiceRequirement();
        service.setId(UUID.randomUUID());
        service.setPlanId(planId);
        service.setServiceName("Service " + workstreamCode);
        service.setServiceCode("svc-" + workstreamCode);
        service.setCategory("CORE");
        service.setStatus(status);
        service.setLifecycleStatus(lifecycle);
        service.setRequiredPhase(PhaseScope.PLANNING);
        service.setPriority(priority);
        service.setTiming(ServiceTiming.PRE_EVENT);
        service.setWorkstreamId(workstreamCode);
        service.setAssignedTeamMemberId(withAssignee ? UUID.randomUUID() : null);
        service.setBudgetLineId(budgetLineId);
        if (withDefinition) {
            service.setRequirementsJson("[\"Setup\"]");
            service.setDeliverablesJson("[\"Run sheet\"]");
            service.setAcceptanceCriteriaJson("[\"Signed off\"]");
        }
        return service;
    }

    private PlanningIssue issue(
        PlanningIssue.PlanningIssueSeverity severity,
        PlanningIssue.PlanningIssueStatus status,
        String question
    ) {
        PlanningIssue issue = new PlanningIssue();
        issue.setId(UUID.randomUUID());
        issue.setEventId(UUID.randomUUID());
        issue.setSeverity(severity);
        issue.setStatus(status);
        issue.setQuestion(question);
        return issue;
    }

    private RiskItem risk(Priority impact, String mitigation) {
        RiskItem risk = new RiskItem();
        risk.setId(UUID.randomUUID());
        risk.setPlanId(UUID.randomUUID());
        risk.setRisk("Risk " + impact);
        risk.setImpact(impact);
        risk.setMitigation(mitigation);
        return risk;
    }

    private DependencyEdge dependency(
        String dependencyCode,
        Priority criticality,
        String reason,
        String fromId,
        String toId
    ) {
        DependencyEdge edge = new DependencyEdge();
        edge.setId(UUID.randomUUID());
        edge.setPlanId(UUID.randomUUID());
        edge.setDependencyCode(dependencyCode);
        edge.setCriticality(criticality);
        edge.setReason(reason);
        edge.setFromNode("From");
        edge.setToNode("To");
        edge.setFromId(fromId);
        edge.setToId(toId);
        edge.setPhase("PLANNING");
        return edge;
    }

    private EventBudget budget(UUID eventId) {
        EventBudget budget = new EventBudget();
        budget.setId(UUID.randomUUID());
        budget.setEventId(eventId);
        budget.setTotalAmount(BigDecimal.valueOf(50_000));
        budget.setCurrency("GBP");
        return budget;
    }

    private BudgetLine budgetLine(UUID eventBudgetId) {
        BudgetLine line = new BudgetLine();
        line.setId(UUID.randomUUID());
        line.setEventBudgetId(eventBudgetId);
        line.setLabel("Core services");
        line.setAllocatedAmount(BigDecimal.valueOf(25_000));
        return line;
    }

    private PlanningDashboardSnapshotResponse.ReadinessCheck check(
        PlanningDashboardSnapshotResponse.CoordinationHandover readiness,
        String code
    ) {
        return readiness.groups().stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.code().equals(code))
            .findFirst()
            .orElseThrow();
    }
}
