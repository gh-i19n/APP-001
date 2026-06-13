package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanImpactAnalyzer;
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
