package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanImpactAnalyzer;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.WorkstreamRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventImpactService {

    private final EventRepository eventRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final WorkstreamRepository workstreamRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final PlanningDashboardSnapshotService dashboardSnapshotService;
    private final PlanImpactAnalyzer planImpactAnalyzer;
    private final FinancialControlService financialControlService;

    private static final java.util.Set<ServiceRequirementLifecycle> SOURCING_OR_LATER =
        java.util.EnumSet.complementOf(java.util.EnumSet.of(
            ServiceRequirementLifecycle.IDENTIFIED,
            ServiceRequirementLifecycle.DRAFT,
            ServiceRequirementLifecycle.DEFINED,
            ServiceRequirementLifecycle.PENDING_INTERNAL_APPROVAL,
            ServiceRequirementLifecycle.APPROVED_FOR_SOURCING));

    private static final java.util.Set<ServiceRequirementLifecycle> COMMITTED_OR_BEYOND =
        java.util.EnumSet.range(ServiceRequirementLifecycle.CONTRACTING, ServiceRequirementLifecycle.CLOSED);

    /**
     * A read of how far Coordination has already progressed on this event —
     * shown to the planner before they reopen an approved concept, so they
     * understand what a change might unsettle. This is current-state reporting,
     * not a field-diff, so {@link PlanImpactAnalyzer} (which projects the
     * effect of a specific changed field) isn't the right fit here.
     */
    public record ConceptReopenImpact(
        int servicesInSourcingOrLater,
        int servicesCommittedOrBeyond,
        BigDecimal committedTotal,
        int workstreamsInProgress
    ) {}

    @Transactional(readOnly = true)
    public ConceptReopenImpact reopenImpactSummary(UUID eventId) {
        ImpactContext ctx = loadContext(eventId);
        int sourcingOrLater = (int) ctx.services().stream()
            .filter(s -> SOURCING_OR_LATER.contains(s.getLifecycleStatus()))
            .count();
        int committedOrBeyond = (int) ctx.services().stream()
            .filter(s -> COMMITTED_OR_BEYOND.contains(s.getLifecycleStatus()))
            .count();
        // loadContext already restricts to active (non-archived) workstreams.
        int workstreamsInProgress = ctx.workstreams().size();
        BigDecimal committedTotal = financialControlService.getSnapshot(eventId.toString()).committedTotal();
        return new ConceptReopenImpact(sourcingOrLater, committedOrBeyond, committedTotal, workstreamsInProgress);
    }

    @Transactional(readOnly = true)
    public PlanImpactAnalyzer.ImpactPreview previewImpact(UUID eventId, Map<String, Object> changedFields) {
        Event event = eventRepository.findById(eventId).orElse(null);
        if (event == null || changedFields.isEmpty()) {
            return PlanImpactAnalyzer.ImpactPreview.empty();
        }
        ImpactContext ctx = loadContext(eventId);
        return planImpactAnalyzer.analyze(event, ctx.services(), ctx.workstreams(), ctx.currentReadiness(), changedFields);
    }

    @Transactional(readOnly = true)
    public PlanImpactAnalyzer.ImpactPreview blastRadiusForIssue(UUID eventId, UUID issueId) {
        PlanningIssue issue = planningIssueRepository.findById(issueId).orElse(null);
        if (issue == null) return PlanImpactAnalyzer.ImpactPreview.empty();
        ImpactContext ctx = loadContext(eventId);
        return planImpactAnalyzer.analyzeBlastRadiusForIssue(issue, ctx.services(), ctx.workstreams(), ctx.currentReadiness());
    }

    ImpactContext loadContext(UUID eventId) {
        PlanningDashboardSnapshotResponse snapshot = dashboardSnapshotService.getByEventId(eventId);
        UUID planId = snapshot.overview() != null ? snapshot.overview().planId() : null;
        List<ServiceRequirement> services = planId != null
            ? serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId)
            : List.of();
        List<Workstream> workstreams = planId != null
            ? workstreamRepository.findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(planId)
            : List.of();
        int currentReadiness = snapshot.readiness() != null && snapshot.readiness().planning() != null
            ? snapshot.readiness().planning().score() : 0;
        return new ImpactContext(planId, services, workstreams, currentReadiness);
    }

    record ImpactContext(UUID planId, List<ServiceRequirement> services, List<Workstream> workstreams, int currentReadiness) {}
}
