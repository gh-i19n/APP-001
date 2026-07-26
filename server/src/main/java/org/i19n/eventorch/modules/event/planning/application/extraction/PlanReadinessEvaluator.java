package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class PlanReadinessEvaluator {

    public record PlanReadinessContext(
        CorporateEventPlan plan,
        Event event,
        boolean briefGenerated,
        boolean briefConfirmed,
        CorporateEventNormalization briefContent,
        boolean bigIdeaGenerated,
        boolean bigIdeaApproved,
        boolean workspaceInitialized,
        List<PlanObjective> objectives,
        List<Workstream> workstreams,
        List<ServiceRequirement> services,
        List<PlanningIssue> issues,
        List<ServiceTask> tasks,
        List<Deliverable> deliverables,
        List<Approval> approvals,
        List<BudgetLine> budgetLines,
        List<DependencyEdge> dependencies,
        List<RiskItem> risks,
        boolean graphValid,
        List<String> graphIssues,
        Integer planProgressPercent,
        boolean budgetEstimateApproved
    ) {}

    private static final List<ServiceRequirementStatus> COORDINATION_READY_STATUSES = List.of(
        ServiceRequirementStatus.VALIDATED,
        ServiceRequirementStatus.READY_FOR_COORDINATION,
        ServiceRequirementStatus.CONFIRMED
    );

    private static final List<PlanningIssue.PlanningIssueStatus> OPEN_ISSUE_STATUSES = List.of(
        PlanningIssue.PlanningIssueStatus.OPEN,
        PlanningIssue.PlanningIssueStatus.REOPENED,
        PlanningIssue.PlanningIssueStatus.ESCALATED
    );

    private static final List<String> VENDOR_DEPENDENCY_LIFECYCLE_STATUSES = List.of(
        "SOURCING",
        "PROPOSALS_RECEIVED",
        "PROVIDER_SELECTED",
        "PENDING_CLIENT_APPROVAL",
        "APPROVED",
        "CONTRACTING",
        "ASSIGNED",
        "IN_PROGRESS",
        "AT_RISK"
    );

    public PlanningDashboardSnapshotResponse.CoordinationHandover evaluate(PlanReadinessContext context) {
        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups = buildGroups(context);
        int blockerCount = countIncomplete(groups, PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER);
        int warningCount = countIncomplete(groups, PlanningDashboardSnapshotResponse.ReadinessSeverity.WARNING);
        int totalChecks = countChecks(groups);
        int completedChecks = totalChecks - blockerCount - warningCount;
        int coveragePercent = totalChecks == 0 ? 100 : Math.round((float) completedChecks * 100 / totalChecks);
        PlanningDashboardSnapshotResponse.ReadinessOutcome outcome =
            blockerCount > 0
                ? PlanningDashboardSnapshotResponse.ReadinessOutcome.NOT_READY
                : warningCount > 0
                    ? PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_WITH_GAPS
                    : PlanningDashboardSnapshotResponse.ReadinessOutcome.READY_FOR_COORDINATION;

        return new PlanningDashboardSnapshotResponse.CoordinationHandover(
            outcome,
            coveragePercent,
            blockerCount,
            warningCount,
            blockerCount == 0,
            groups
        );
    }

    public boolean canApprove(PlanningDashboardSnapshotResponse.CoordinationHandover readiness) {
        return readiness != null && readiness.canApprove();
    }

    public List<String> incompleteLabels(PlanningDashboardSnapshotResponse.CoordinationHandover readiness) {
        if (readiness == null) {
            return List.of();
        }
        return readiness.groups().stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.severity() == PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER)
            .filter(check -> !check.complete())
            .map(PlanningDashboardSnapshotResponse.ReadinessCheck::label)
            .toList();
    }

    public List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> toDefinitionOfDoneItems(
        PlanningDashboardSnapshotResponse.CoordinationHandover readiness
    ) {
        if (readiness == null) {
            return List.of();
        }
        return readiness.groups().stream()
            .flatMap(group -> group.checks().stream())
            .map(check -> new PlanningDashboardSnapshotResponse.DefinitionOfDoneItem(
                check.code(),
                check.label(),
                check.complete(),
                check.detail()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessGroup> buildGroups(PlanReadinessContext context) {
        UUID eventId = context.plan() != null ? context.plan().getEventId() : null;
        boolean workspaceInitialized = context.workspaceInitialized();
        List<ServiceRequirement> activeServices = safeList(context.services()).stream()
            .filter(service -> service.getStatus() != ServiceRequirementStatus.NOT_APPLICABLE)
            .filter(ServiceRequirement::isActive)
            .toList();
        List<ServiceRequirement> criticalServices = activeServices.stream()
            .filter(service -> service.getPriority() == Priority.HIGH || service.getPriority() == Priority.CRITICAL)
            .toList();
        Map<String, Workstream> workstreamsByCode = safeList(context.workstreams()).stream()
            .filter(workstream -> workstream.getWorkstreamCode() != null && !workstream.getWorkstreamCode().isBlank())
            .collect(Collectors.toMap(Workstream::getWorkstreamCode, Function.identity(), (a, b) -> a));
        Map<UUID, Approval> approvalsById = safeList(context.approvals()).stream()
            .collect(Collectors.toMap(Approval::getId, Function.identity(), (a, b) -> a));
        Optional<Approval> latestEventPlanApproval = safeList(context.approvals()).stream()
            .filter(approval -> approval.getSubjectType() == ApprovalSubjectType.EVENT_PLAN)
            .max(Comparator.comparing(Approval::getCreatedAt));
        boolean eventPlanApproved = latestEventPlanApproval
            .map(approval -> approval.getStatus() == ApprovalStatus.APPROVED)
            .orElse(false);
        // The concept counts as approved for the gate only while its baseline
        // is locked — a concept reopened for amendment after approval is no
        // longer "granted" until it is re-approved (which re-locks it).
        boolean conceptLocked = context.event() != null && context.event().isConceptLocked();
        boolean conceptReopenedAfterApproval = eventPlanApproved && !conceptLocked;
        List<PlanningIssue> unresolvedConceptQuestions = safeList(context.issues()).stream()
            .filter(issue -> OPEN_ISSUE_STATUSES.contains(issue.getStatus()))
            .filter(this::isConceptQuestion)
            .toList();
        Map<UUID, List<ServiceTask>> tasksByService = safeList(context.tasks()).stream()
            .collect(Collectors.groupingBy(ServiceTask::getServiceRequirementId));

        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups = new ArrayList<>();
        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "PLAN_FOUNDATION",
            "Plan foundation",
            List.of(
                check(
                    "BRIEF_CONFIRMED",
                    "PLAN_FOUNDATION",
                    "Brief Understanding confirmed",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    context.briefConfirmed(),
                    context.briefConfirmed()
                        ? "The Brief Understanding has been confirmed."
                        : context.briefGenerated()
                            ? "Confirm the generated Brief Understanding before coordination."
                            : "Generate and confirm the Brief Understanding before coordination.",
                    understandingRoute(eventId),
                    List.of()
                ),
                check(
                    "BIG_IDEA_APPROVED",
                    "PLAN_FOUNDATION",
                    "Event vision approved",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    context.bigIdeaApproved(),
                    context.bigIdeaApproved()
                        ? "The Big Idea blueprint is approved."
                        : context.bigIdeaGenerated()
                            ? "Approve the generated Big Idea blueprint before coordination."
                            : "Generate and approve the Big Idea blueprint before coordination.",
                    strategyRoute(eventId),
                    List.of()
                ),
                check(
                    "EVENT_BASELINE_DEFINED",
                    "PLAN_FOUNDATION",
                    "Event fundamentals confirmed",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    hasEventBaseline(context.plan(), context.event()),
                    baselineDetail(context.plan(), context.event()),
                    understandingRoute(eventId),
                    baselineReferences(context.event(), context.plan())
                ),
                check(
                    "OBJECTIVES_DEFINED",
                    "PLAN_FOUNDATION",
                    "Planning objectives defined",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    !safeList(context.objectives()).isEmpty(),
                    !safeList(context.objectives()).isEmpty()
                        ? safeList(context.objectives()).size() + " planning objective(s) defined."
                        : "Add at least one planning objective before coordination.",
                    strategyRoute(eventId),
                    objectiveReferences(context.objectives())
                ),
                check(
                    "SCOPE_DEFINED",
                    "PLAN_FOUNDATION",
                    "Scope of work defined",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    hasScope(context.briefContent()),
                    hasScope(context.briefContent())
                        ? "Scope inclusions, exclusions, or deliverables are documented."
                        : "Define what is in and out of scope for this event before coordination.",
                    understandingRoute(eventId),
                    List.of()
                ),
                check(
                    // Machine code unchanged (referenced by clients); only the
                    // planner-facing wording moves from "approved" to "accepted"
                    // so "approved" reads exclusively as the CLIENT's decision.
                    "BUDGET_ESTIMATE_APPROVED",
                    "PLAN_FOUNDATION",
                    "Budget estimate accepted",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    context.budgetEstimateApproved(),
                    context.budgetEstimateApproved()
                        ? "You've reviewed and accepted the budget estimate."
                        : "Generate and accept the budget estimate before requesting client approval.",
                    conceptApprovalRoute(eventId),
                    List.of()
                ),
                check(
                    "OPEN_QUESTIONS_RESOLVED",
                    "PLAN_FOUNDATION",
                    "Open questions resolved",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    unresolvedConceptQuestions.isEmpty(),
                    unresolvedConceptQuestions.isEmpty()
                        ? "Every Concept question has a recorded decision."
                        : describeOpenIssues(unresolvedConceptQuestions),
                    openItemsRoute(eventId),
                    issueReferences(unresolvedConceptQuestions)
                ),
                check(
                    "EVENT_PLAN_APPROVED",
                    "PLAN_FOUNDATION",
                    "Client approval granted",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    conceptLocked,
                    conceptLocked
                        ? "The client has approved the event concept."
                        : conceptReopenedAfterApproval
                            ? "The concept was reopened for amendment — re-request client approval before completing this stage."
                            : latestEventPlanApproval.isEmpty()
                                ? "Request client approval of the event concept before completing this stage."
                                : latestEventPlanApproval.get().getStatus() == ApprovalStatus.SENT
                                    ? "Awaiting the client's decision on the event concept."
                                    : "The client has not approved the event concept yet — review and re-request approval.",
                    conceptApprovalRoute(eventId),
                    List.of()
                )
            )
        ));

        List<ServiceRequirement> unmappedServices = activeServices.stream()
            .filter(service -> service.getWorkstreamId() == null || service.getWorkstreamId().isBlank()
                || !workstreamsByCode.containsKey(service.getWorkstreamId()))
            .toList();
        List<Workstream> emptyWorkstreams = safeList(context.workstreams()).stream()
            .filter(workstream -> workstream.getWorkstreamCode() != null && !workstream.getWorkstreamCode().isBlank())
            .filter(workstream -> activeServices.stream().noneMatch(service ->
                workstream.getWorkstreamCode().equals(service.getWorkstreamId())
                    && service.getStatus() != ServiceRequirementStatus.NOT_APPLICABLE))
            .toList();

        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "SERVICE_SCOPE",
            "Service scope",
            List.of(
                check(
                    "PLANNING_WORKSPACE_INITIALIZED",
                    "SERVICE_SCOPE",
                    "Workstreams and services initialized",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized,
                    workspaceInitialized
                        ? "The planning workspace contains workstreams and services."
                        : "Generate the Understanding and Big Idea, then initialize workstreams and services.",
                    servicesRoute(eventId),
                    List.of()
                ),
                check(
                    "WORKSTREAMS_HAVE_SERVICES",
                    "SERVICE_SCOPE",
                    "Every workstream has a service",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && emptyWorkstreams.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : emptyWorkstreams.isEmpty()
                        ? "Every active workstream has at least one applicable service."
                        : emptyWorkstreams.size() + " workstream(s) still have no applicable services.",
                    servicesRoute(eventId),
                    workstreamReferences(emptyWorkstreams)
                ),
                check(
                    "SERVICES_HAVE_WORKSTREAMS",
                    "SERVICE_SCOPE",
                    "Every service belongs to a workstream",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && unmappedServices.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : unmappedServices.isEmpty()
                        ? "All active services are linked to a valid workstream."
                        : unmappedServices.size() + " active service(s) are not mapped to a valid workstream.",
                    servicesRoute(eventId),
                    serviceReferences(unmappedServices)
                ),
                check(
                    "CRITICAL_SERVICES_READY",
                    "SERVICE_SCOPE",
                    "Critical services are coordination-ready",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && criticalServices.stream().allMatch(service ->
                        isCoordinationReady(service.getStatus())),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : criticalServices.stream().allMatch(service ->
                        isCoordinationReady(service.getStatus()))
                        ? "Every high or critical service is ready for coordination."
                        : describeUnreadyCriticalServices(criticalServices),
                    servicesRoute(eventId),
                    serviceReferences(criticalServices.stream()
                        .filter(service -> !isCoordinationReady(service.getStatus()))
                        .toList())
                ),
                check(
                    "CRITICAL_SERVICE_DEFINITION",
                    "SERVICE_SCOPE",
                    "Critical services are fully described",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && criticalServices.stream().allMatch(this::hasServiceDefinition),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : criticalServices.stream().allMatch(this::hasServiceDefinition)
                        ? "Every critical service has requirements, deliverables, and acceptance criteria."
                        : describeMissingServiceDefinition(criticalServices),
                    serviceWorkspaceRoute(eventId, firstCriticalServiceWithMissingDefinition(criticalServices)),
                    serviceReferences(criticalServices.stream()
                        .filter(service -> !hasServiceDefinition(service))
                        .toList())
                )
            )
        ));

        List<ServiceRequirement> unassignedCriticalServices = criticalServices.stream()
            .filter(service -> service.getAssignedTeamMemberId() == null)
            .toList();
        List<Workstream> unledCriticalWorkstreams = safeList(context.workstreams()).stream()
            .filter(workstream -> (workstream.getPriority() == Priority.HIGH || workstream.getPriority() == Priority.CRITICAL)
                && workstream.getLeadTeamMemberId() == null)
            .toList();
        List<ServiceTask> criticalTasks = tasksByService.entrySet().stream()
            .filter(entry -> criticalServices.stream().anyMatch(service -> service.getId().equals(entry.getKey())))
            .flatMap(entry -> entry.getValue().stream())
            .filter(task -> task.getStatus() == null || !"COMPLETED".equalsIgnoreCase(task.getStatus()))
            .toList();
        List<ServiceTask> criticalTasksMissingOwnership = criticalTasks.stream()
            .filter(task -> task.getAssignedTo() == null || task.getDueDate() == null)
            .toList();

        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "ACCOUNTABILITY",
            "Accountability",
            List.of(
                check(
                    "WORKSTREAM_LEADS_ASSIGNED",
                    "ACCOUNTABILITY",
                    "Critical workstreams have leads",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && unledCriticalWorkstreams.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : unledCriticalWorkstreams.isEmpty()
                        ? "Every critical workstream has an assigned lead."
                        : describeUnledWorkstreams(unledCriticalWorkstreams),
                    understandingRoute(eventId),
                    workstreamReferences(unledCriticalWorkstreams)
                ),
                check(
                    "CRITICAL_SERVICES_ASSIGNED",
                    "ACCOUNTABILITY",
                    "Critical services have owners",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && unassignedCriticalServices.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : unassignedCriticalServices.isEmpty()
                        ? "Every critical service has an assigned team member."
                        : describeUnassignedServices(unassignedCriticalServices),
                    serviceWorkspaceRoute(eventId, firstCriticalService(unassignedCriticalServices, criticalServices)),
                    serviceReferences(unassignedCriticalServices)
                ),
                check(
                    "CRITICAL_TASKS_OWNED",
                    "ACCOUNTABILITY",
                    "Critical tasks have an owner",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && criticalTasksMissingOwnership.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : criticalTasksMissingOwnership.isEmpty()
                        ? "All coordination-critical tasks have assignees and due dates."
                        : describeTasksMissingOwnership(criticalTasksMissingOwnership),
                    serviceWorkspaceRoute(eventId, firstTaskServiceId(criticalTasksMissingOwnership, tasksByService)),
                    taskReferences(criticalTasksMissingOwnership)
                )
            )
        ));

        List<DependencyEdge> criticalDependencies = safeList(context.dependencies()).stream()
            .filter(edge -> edge.getCriticality() == Priority.HIGH || edge.getCriticality() == Priority.CRITICAL)
            .toList();
        List<DependencyEdge> invalidCriticalDependencies = criticalDependencies.stream()
            .filter(edge -> edge.getReason() == null || edge.getReason().isBlank()
                || edge.getFromId() == null || edge.getFromId().isBlank()
                || edge.getToId() == null || edge.getToId().isBlank())
            .toList();
        List<Deliverable> criticalDeliverablesMissingDates = safeList(context.deliverables()).stream()
            .filter(deliverable -> criticalServices.stream().anyMatch(service ->
                service.getId().equals(deliverable.getServiceRequirementId())))
            .filter(deliverable -> deliverable.getStatus() == null
                || !"COMPLETED".equalsIgnoreCase(deliverable.getStatus()))
            .filter(deliverable -> deliverable.getDueDate() == null)
            .toList();

        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "OPERATIONAL_CONTROL",
            "Operations",
            List.of(
                check(
                    "DEPENDENCY_GRAPH_VALID",
                    "OPERATIONAL_CONTROL",
                    "Dependencies are set up correctly",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && context.graphValid(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : context.graphValid()
                        ? "No dependency cycles or malformed edges were found."
                        : String.join("; ", safeList(context.graphIssues())),
                    dependenciesRoute(eventId),
                    dependencyReferences(safeList(context.dependencies()))
                ),
                check(
                    "DEPENDENCY_REASONS_COMPLETE",
                    "OPERATIONAL_CONTROL",
                    "Critical dependencies are documented",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && invalidCriticalDependencies.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : invalidCriticalDependencies.isEmpty()
                        ? "Every critical dependency has reasons and valid endpoints."
                        : describeInvalidDependencies(invalidCriticalDependencies),
                    dependenciesRoute(eventId),
                    dependencyReferences(invalidCriticalDependencies)
                ),
                check(
                    "CRITICAL_DELIVERABLE_DATES",
                    "OPERATIONAL_CONTROL",
                    "Critical deliverables have target dates",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && criticalDeliverablesMissingDates.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : criticalDeliverablesMissingDates.isEmpty()
                        ? "Every active critical deliverable has a target date."
                        : describeUndatedDeliverables(criticalDeliverablesMissingDates),
                    serviceWorkspaceRoute(eventId, firstDeliverableServiceId(criticalDeliverablesMissingDates)),
                    deliverableReferences(criticalDeliverablesMissingDates)
                )
            )
        ));

        List<PlanningIssue> openIssues = safeList(context.issues()).stream()
            .filter(issue -> OPEN_ISSUE_STATUSES.contains(issue.getStatus()))
            .toList();
        List<PlanningIssue> blockingIssues = openIssues.stream()
            .filter(issue -> issue.getSeverity() == PlanningIssue.PlanningIssueSeverity.HIGH
                || issue.getSeverity() == PlanningIssue.PlanningIssueSeverity.CRITICAL)
            .toList();
        List<PlanningIssue> warningIssues = openIssues.stream()
            .filter(issue -> issue.getSeverity() == PlanningIssue.PlanningIssueSeverity.LOW
                || issue.getSeverity() == PlanningIssue.PlanningIssueSeverity.MEDIUM)
            .toList();
        List<RiskItem> severeRisksWithoutMitigation = safeList(context.risks()).stream()
            .filter(risk -> risk.getImpact() == Priority.HIGH || risk.getImpact() == Priority.CRITICAL)
            .filter(risk -> risk.getMitigation() == null || risk.getMitigation().isBlank())
            .toList();

        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "RISK_AND_DECISIONS",
            "Risk and decisions",
            List.of(
                check(
                    "HIGH_RISKS_MITIGATED",
                    "RISK_AND_DECISIONS",
                    "High and critical risks are mitigated",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    severeRisksWithoutMitigation.isEmpty(),
                    severeRisksWithoutMitigation.isEmpty()
                        ? "Every high or critical risk has a mitigation."
                        : describeRisksWithoutMitigation(severeRisksWithoutMitigation),
                    risksRoute(eventId),
                    riskReferences(severeRisksWithoutMitigation)
                ),
                check(
                    "OPEN_BLOCKING_ISSUES_RESOLVED",
                    "RISK_AND_DECISIONS",
                    "Urgent planning issues are resolved",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    blockingIssues.isEmpty(),
                    blockingIssues.isEmpty()
                        ? "No urgent planning issues remain open."
                        : describeOpenIssues(blockingIssues),
                    openItemsRoute(eventId),
                    issueReferences(blockingIssues)
                ),
                check(
                    "OPEN_NON_BLOCKING_ISSUES_TRACKED",
                    "RISK_AND_DECISIONS",
                    "Other open issues are acknowledged",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.WARNING,
                    warningIssues.isEmpty(),
                    warningIssues.isEmpty()
                        ? "No low or medium planning issues remain open."
                        : describeOpenIssues(warningIssues),
                    openItemsRoute(eventId),
                    issueReferences(warningIssues)
                )
            )
        ));

        List<ServiceRequirement> vendorDependentCriticalServices = criticalServices.stream()
            .filter(this::needsVendorResolution)
            .filter(service -> service.getProviderJson() == null || service.getProviderJson().isBlank())
            .toList();
        List<ServiceRequirement> missingBudgetCriticalServices = criticalServices.stream()
            .filter(service -> service.getBudgetLineId() == null
                || budgetLineForService(service, safeList(context.budgetLines())) == null
                || !hasAllocation(budgetLineForService(service, safeList(context.budgetLines()))))
            .toList();
        List<ServiceRequirement> pendingApprovals = criticalServices.stream()
            .filter(service -> service.getApprovalRequestId() != null)
            .filter(service -> {
                Approval approval = approvalsById.get(service.getApprovalRequestId());
                return approval == null || approval.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus.APPROVED;
            })
            .toList();

        groups.add(new PlanningDashboardSnapshotResponse.ReadinessGroup(
            "COMMERCIAL_BASELINE",
            "Budget",
            List.of(
                check(
                    "CRITICAL_SERVICES_BUDGETED",
                    "COMMERCIAL_BASELINE",
                    "Critical services are budgeted",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && missingBudgetCriticalServices.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : missingBudgetCriticalServices.isEmpty()
                        ? "Every critical service has a budget allocation."
                        : describeMissingBudget(missingBudgetCriticalServices),
                    budgetRoute(eventId),
                    serviceReferences(missingBudgetCriticalServices)
                ),
                check(
                    "REQUIRED_APPROVALS_COMPLETE",
                    "COMMERCIAL_BASELINE",
                    "Required approvals are complete",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && pendingApprovals.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : pendingApprovals.isEmpty()
                        ? "All required approval requests are complete."
                        : describePendingApprovals(pendingApprovals, approvalsById),
                    budgetRoute(eventId),
                    approvalReferences(pendingApprovals, approvalsById)
                ),
                check(
                    "VENDOR_DEPENDENCIES_DECIDED",
                    "COMMERCIAL_BASELINE",
                    "Vendor-dependent services have a next action",
                    PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                    workspaceInitialized && vendorDependentCriticalServices.isEmpty(),
                    !workspaceInitialized
                        ? "Set up your workstreams and services first."
                        : vendorDependentCriticalServices.isEmpty()
                        ? "Every vendor-dependent critical service has a sourcing decision or next action."
                        : describeVendorDependentServices(vendorDependentCriticalServices),
                    serviceWorkspaceRoute(eventId, firstCriticalService(vendorDependentCriticalServices, criticalServices)),
                    serviceReferences(vendorDependentCriticalServices)
                )
            )
        ));

        return groups;
    }

    private boolean hasScope(CorporateEventNormalization briefContent) {
        if (briefContent == null || briefContent.scope() == null) {
            return false;
        }
        CorporateEventNormalization.Scope scope = briefContent.scope();
        return !safeList(scope.inclusions()).isEmpty()
            || !safeList(scope.exclusions()).isEmpty()
            || !safeList(scope.deliverables()).isEmpty();
    }

    private boolean hasEventBaseline(CorporateEventPlan plan, Event event) {
        if (plan == null || event == null) {
            return false;
        }
        return (hasText(event.getName()) || hasText(plan.getEventName()))
            && (hasText(event.getDescription()) || hasText(plan.getEventSummary()))
            && event.getStartDate() != null
            && (hasText(event.getVenueName()) || hasText(event.getVenueAddress()))
            && event.getAttendeeCount() != null
            && event.getAttendeeCount() > 0
            && event.getEventType() != null;
    }

    private String baselineDetail(CorporateEventPlan plan, Event event) {
        List<String> missing = new ArrayList<>();
        if (plan == null || event == null) {
            return "Load the event before evaluating the planning baseline.";
        }
        if (!(hasText(event.getName()) || hasText(plan.getEventName()))) missing.add("event name");
        if (!(hasText(event.getDescription()) || hasText(plan.getEventSummary()))) {
            missing.add("event summary");
        }
        if (event.getStartDate() == null) missing.add("event date");
        if (!(hasText(event.getVenueName()) || hasText(event.getVenueAddress()))) missing.add("location");
        if (event.getAttendeeCount() == null || event.getAttendeeCount() <= 0) missing.add("attendee count");
        if (event.getEventType() == null) missing.add("event type");
        if (missing.isEmpty()) {
            return "Event name, summary, date, location, attendee count, and event type are confirmed.";
        }
        return "Missing core event detail(s): " + String.join(", ", missing) + ".";
    }

    private boolean hasServiceDefinition(ServiceRequirement service) {
        return service != null
            && hasText(service.getRequirementsJson())
            && hasText(service.getDeliverablesJson())
            && hasText(service.getAcceptanceCriteriaJson());
    }

    private String describeMissingServiceDefinition(List<ServiceRequirement> services) {
        List<String> missing = services.stream()
            .filter(service -> !hasServiceDefinition(service))
            .map(ServiceRequirement::getServiceName)
            .toList();
        return missing.isEmpty()
            ? "Every critical service has requirements, deliverables, and acceptance criteria."
            : missing.size() + " critical service(s) need fuller definition: " + String.join(", ", missing) + ".";
    }

    private String describeUnreadyCriticalServices(List<ServiceRequirement> services) {
        List<String> names = services.stream()
            .filter(service -> !isCoordinationReady(service.getStatus()))
            .map(ServiceRequirement::getServiceName)
            .toList();
        return names.isEmpty()
            ? "Every high or critical service is ready for coordination."
            : names.size() + " critical service(s) are not yet ready: " + String.join(", ", names) + ".";
    }

    private String describeUnassignedServices(List<ServiceRequirement> services) {
        List<String> names = services.stream().map(ServiceRequirement::getServiceName).toList();
        return names.isEmpty()
            ? "Every critical service has an assigned team member."
            : names.size() + " critical service(s) are unassigned: " + String.join(", ", names) + ".";
    }

    private String describeUnledWorkstreams(List<Workstream> workstreams) {
        List<String> names = workstreams.stream().map(Workstream::getName).toList();
        return names.isEmpty()
            ? "Every critical workstream has a lead."
            : names.size() + " critical workstream(s) are missing leads: " + String.join(", ", names) + ".";
    }

    private String describeTasksMissingOwnership(List<ServiceTask> tasks) {
        List<String> names = tasks.stream().map(ServiceTask::getTitle).toList();
        return names.isEmpty()
            ? "All coordination-critical tasks have assignees and due dates."
            : names.size() + " task(s) need an assignee and/or due date: " + String.join(", ", names) + ".";
    }

    private String describeInvalidDependencies(List<DependencyEdge> edges) {
        List<String> labels = edges.stream()
            .map(edge -> edge.getDependencyCode() != null ? edge.getDependencyCode() : edge.getFromNode() + " -> " + edge.getToNode())
            .toList();
        return labels.isEmpty()
            ? "Every critical dependency has reasons and valid endpoints."
            : labels.size() + " critical dependency(ies) need reasons or valid endpoints: " + String.join(", ", labels) + ".";
    }

    private String describeUndatedDeliverables(List<Deliverable> deliverables) {
        List<String> labels = deliverables.stream().map(Deliverable::getDescription).toList();
        return labels.isEmpty()
            ? "Every active critical deliverable has a target date."
            : labels.size() + " deliverable(s) are missing target dates: " + String.join(", ", labels) + ".";
    }

    private String describeOpenIssues(List<PlanningIssue> issues) {
        List<String> labels = issues.stream().map(PlanningIssue::getQuestion).toList();
        return labels.isEmpty()
            ? "No open planning issues remain."
            : labels.size() + " open planning issue(s): " + String.join(", ", labels) + ".";
    }

    private String describeRisksWithoutMitigation(List<RiskItem> risks) {
        List<String> labels = risks.stream().map(RiskItem::getRisk).toList();
        return labels.isEmpty()
            ? "Every high or critical risk has a mitigation."
            : labels.size() + " risk(s) still need mitigation: " + String.join(", ", labels) + ".";
    }

    private String describeMissingBudget(List<ServiceRequirement> services) {
        List<String> labels = services.stream().map(ServiceRequirement::getServiceName).toList();
        return labels.isEmpty()
            ? "Every critical service is budgeted."
            : labels.size() + " critical service(s) need budget allocation: " + String.join(", ", labels) + ".";
    }

    private String describePendingApprovals(List<ServiceRequirement> services, Map<UUID, Approval> approvalsById) {
        List<String> labels = services.stream()
            .map(service -> {
                Approval approval = approvalsById.get(service.getApprovalRequestId());
                return approval == null ? service.getServiceName() : approval.getTitle();
            })
            .toList();
        return labels.isEmpty()
            ? "All required approval requests are complete."
            : labels.size() + " approval request(s) still pending: " + String.join(", ", labels) + ".";
    }

    private String describeVendorDependentServices(List<ServiceRequirement> services) {
        List<String> labels = services.stream().map(ServiceRequirement::getServiceName).toList();
        return labels.isEmpty()
            ? "Every vendor-dependent critical service has a sourcing decision or next action."
            : labels.size() + " vendor-dependent critical service(s) still need sourcing decisions: "
                + String.join(", ", labels) + ".";
    }

    private boolean needsVendorResolution(ServiceRequirement service) {
        if (service == null || service.getLifecycleStatus() == null) {
            return false;
        }
        String lifecycle = service.getLifecycleStatus().name();
        return VENDOR_DEPENDENCY_LIFECYCLE_STATUSES.contains(lifecycle);
    }

    private boolean isCoordinationReady(ServiceRequirementStatus status) {
        return status != null && COORDINATION_READY_STATUSES.contains(status);
    }

    private boolean hasAllocation(BudgetLine line) {
        return line != null && line.getAllocatedAmount() != null
            && line.getAllocatedAmount().compareTo(BigDecimal.ZERO) > 0;
    }

    private BudgetLine budgetLineForService(ServiceRequirement service, List<BudgetLine> budgetLines) {
        if (service == null || service.getBudgetLineId() == null) {
            return null;
        }
        return budgetLines.stream()
            .filter(line -> service.getBudgetLineId().equals(line.getId()))
            .findFirst()
            .orElse(null);
    }

    private PlanningDashboardSnapshotResponse.ReadinessCheck check(
        String code,
        String group,
        String label,
        PlanningDashboardSnapshotResponse.ReadinessSeverity severity,
        boolean complete,
        String detail,
        String route,
        List<PlanningDashboardSnapshotResponse.ReadinessReference> references
    ) {
        return new PlanningDashboardSnapshotResponse.ReadinessCheck(
            code,
            group,
            label,
            detail,
            severity,
            complete,
            references == null ? List.of() : List.copyOf(references),
            route
        );
    }

    private int countIncomplete(
        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups,
        PlanningDashboardSnapshotResponse.ReadinessSeverity severity
    ) {
        return (int) groups.stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.severity() == severity)
            .filter(check -> !check.complete())
            .count();
    }

    private int countChecks(List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups) {
        return groups.stream().mapToInt(group -> group.checks().size()).sum();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> baselineReferences(Event event, CorporateEventPlan plan) {
        if (event == null && plan == null) {
            return List.of();
        }
        List<PlanningDashboardSnapshotResponse.ReadinessReference> refs = new ArrayList<>();
        if (event != null) {
            refs.add(new PlanningDashboardSnapshotResponse.ReadinessReference(
                "event",
                event.getId(),
                event.getName()
            ));
        }
        if (plan != null) {
            refs.add(new PlanningDashboardSnapshotResponse.ReadinessReference(
                "plan",
                plan.getId(),
                plan.getEventName()
            ));
        }
        return refs;
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> objectiveReferences(List<PlanObjective> objectives) {
        return safeList(objectives).stream()
            .map(objective -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "objective",
                objective.getId(),
                objective.getText()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> workstreamReferences(List<Workstream> workstreams) {
        return safeList(workstreams).stream()
            .map(workstream -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "workstream",
                workstream.getId(),
                workstream.getName()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> serviceReferences(List<ServiceRequirement> services) {
        return safeList(services).stream()
            .map(service -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "service",
                service.getId(),
                service.getServiceName()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> taskReferences(List<ServiceTask> tasks) {
        return safeList(tasks).stream()
            .map(task -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "task",
                task.getId(),
                task.getTitle()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> deliverableReferences(List<Deliverable> deliverables) {
        return safeList(deliverables).stream()
            .map(deliverable -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "deliverable",
                deliverable.getId(),
                deliverable.getDescription()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> approvalReferences(
        List<ServiceRequirement> services,
        Map<UUID, Approval> approvalsById
    ) {
        return safeList(services).stream()
            .map(service -> {
                Approval approval = approvalsById.get(service.getApprovalRequestId());
                String label = approval != null ? approval.getTitle() : service.getServiceName();
                UUID id = approval != null ? approval.getId() : service.getApprovalRequestId();
                return new PlanningDashboardSnapshotResponse.ReadinessReference("approval", id, label);
            })
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> issueReferences(List<PlanningIssue> issues) {
        return safeList(issues).stream()
            .map(issue -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "issue",
                issue.getId(),
                issue.getQuestion()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> riskReferences(List<RiskItem> risks) {
        return safeList(risks).stream()
            .map(risk -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "risk",
                risk.getId(),
                risk.getRisk()
            ))
            .toList();
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> dependencyReferences(List<DependencyEdge> edges) {
        return safeList(edges).stream()
            .map(edge -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                "dependency",
                edge.getId(),
                edge.getDependencyCode() != null ? edge.getDependencyCode() : edge.getFromNode() + " -> " + edge.getToNode()
            ))
            .toList();
    }

    private String understandingRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/concept/understanding";
    }

    private String strategyRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/concept/big-idea";
    }

    private String conceptApprovalRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/concept/approval";
    }

    private String servicesRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/coordination/services";
    }

    private String risksRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/control/risks";
    }

    private String dependenciesRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/coordination/master-plan?view=dependencies";
    }

    private String openItemsRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/concept/open-questions";
    }

    private String budgetRoute(UUID eventId) {
        return eventId == null ? null : "/events/" + eventId + "/budget";
    }

    private String serviceWorkspaceRoute(UUID eventId, ServiceRequirement service) {
        if (eventId == null || service == null) {
            return servicesRoute(eventId);
        }
        return "/events/" + eventId + "/services/" + service.getId();
    }

    private ServiceRequirement firstCriticalService(List<ServiceRequirement> services) {
        return safeList(services).stream().findFirst().orElse(null);
    }

    private ServiceRequirement firstCriticalService(
        List<ServiceRequirement> candidates,
        List<ServiceRequirement> fallback
    ) {
        ServiceRequirement candidate = firstCriticalService(candidates);
        return candidate != null ? candidate : firstCriticalService(fallback);
    }

    private ServiceRequirement firstCriticalServiceWithMissingDefinition(List<ServiceRequirement> services) {
        return safeList(services).stream()
            .filter(service -> !hasServiceDefinition(service))
            .findFirst()
            .orElse(firstCriticalService(services));
    }

    private UUID firstTaskServiceId(List<ServiceTask> tasks, Map<UUID, List<ServiceTask>> tasksByService) {
        return safeList(tasks).stream()
            .findFirst()
            .map(ServiceTask::getServiceRequirementId)
            .orElse(tasksByService.keySet().stream().findFirst().orElse(null));
    }

    private UUID firstDeliverableServiceId(List<Deliverable> deliverables) {
        return safeList(deliverables).stream()
            .map(Deliverable::getServiceRequirementId)
            .findFirst()
            .orElse(null);
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    /**
     * "Open questions" is reserved for genuine contradictions. {@code null}
     * covers SYSTEM_RULE issues (the deliberate, fixed-field planning-blocker
     * gate in {@code SystemRulePlanningIssueService}, which never sets a
     * resolution item type) -- that gate is a separate, intentional mechanism
     * and stays counted here. Every other AI-inferred item type (missing-info
     * gaps, low-confidence confirmations, etc.) is not a "question" in this
     * checklist's sense and must not block the Concept stage on it.
     */
    private boolean isConceptQuestion(PlanningIssue issue) {
        ResolutionItemType type = issue.getResolutionItemType();
        return type == null || type == ResolutionItemType.CONFLICTING_INFORMATION;
    }

    private <T> List<T> safeList(List<T> values) {
        return values == null ? List.of() : values;
    }

    private String serviceWorkspaceRoute(UUID eventId, UUID serviceId) {
        if (eventId == null || serviceId == null) {
            return servicesRoute(eventId);
        }
        return "/events/" + eventId + "/services/" + serviceId;
    }
}
