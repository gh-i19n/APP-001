package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.extraction.PlanImpactAnalyzer;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.WorkstreamRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventImpactServiceTest {

    @Mock
    private EventRepository eventRepository;
    @Mock
    private ServiceRequirementRepository serviceRequirementRepository;
    @Mock
    private WorkstreamRepository workstreamRepository;
    @Mock
    private PlanningIssueRepository planningIssueRepository;
    @Mock
    private PlanningDashboardSnapshotService dashboardSnapshotService;
    @Mock
    private PlanImpactAnalyzer planImpactAnalyzer;
    @Mock
    private FinancialControlService financialControlService;

    @InjectMocks
    private EventImpactService service;

    private final UUID eventId = UUID.randomUUID();
    private final UUID planId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(dashboardSnapshotService.getByEventId(eventId)).thenReturn(snapshotFor(planId, 62));
    }

    @Test
    void countsServicesBySourcingAndCommitmentStage() {
        ServiceRequirement notYetSourcing = serviceAt(ServiceRequirementLifecycle.DEFINED);
        ServiceRequirement sourcing = serviceAt(ServiceRequirementLifecycle.SOURCING);
        ServiceRequirement contracted = serviceAt(ServiceRequirementLifecycle.CONTRACTING);
        ServiceRequirement paid = serviceAt(ServiceRequirementLifecycle.PAID);
        when(serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId))
            .thenReturn(List.of(notYetSourcing, sourcing, contracted, paid));
        when(workstreamRepository.findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(planId))
            .thenReturn(List.of(new Workstream(), new Workstream()));
        when(financialControlService.getSnapshot(eventId.toString()))
            .thenReturn(snapshotWithCommitted(new BigDecimal("18500.00")));

        EventImpactService.ConceptReopenImpact impact = service.reopenImpactSummary(eventId);

        // sourcing, contracted, and paid are all SOURCING-or-later; only
        // contracted and paid are CONTRACTING-or-beyond.
        assertThat(impact.servicesInSourcingOrLater()).isEqualTo(3);
        assertThat(impact.servicesCommittedOrBeyond()).isEqualTo(2);
        assertThat(impact.committedTotal()).isEqualByComparingTo("18500.00");
        assertThat(impact.workstreamsInProgress()).isEqualTo(2);
    }

    @Test
    void reportsZeroesWhenNothingHasStartedInCoordination() {
        when(serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId))
            .thenReturn(List.of(serviceAt(ServiceRequirementLifecycle.IDENTIFIED)));
        when(workstreamRepository.findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(planId))
            .thenReturn(List.of());
        when(financialControlService.getSnapshot(eventId.toString()))
            .thenReturn(snapshotWithCommitted(BigDecimal.ZERO));

        EventImpactService.ConceptReopenImpact impact = service.reopenImpactSummary(eventId);

        assertThat(impact.servicesInSourcingOrLater()).isZero();
        assertThat(impact.servicesCommittedOrBeyond()).isZero();
        assertThat(impact.workstreamsInProgress()).isZero();
    }

    private ServiceRequirement serviceAt(ServiceRequirementLifecycle lifecycle) {
        ServiceRequirement s = new ServiceRequirement();
        s.setId(UUID.randomUUID());
        s.setLifecycleStatus(lifecycle);
        return s;
    }

    private FinancialControlService.FinancialSnapshot snapshotWithCommitted(BigDecimal committed) {
        return new FinancialControlService.FinancialSnapshot(
            UUID.randomUUID(), "USD",
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, committed,
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
            null, null, null,
            List.of(), List.of(), List.of());
    }

    private PlanningDashboardSnapshotResponse snapshotFor(UUID planId, int readinessScore) {
        PlanningDashboardSnapshotResponse.PlanOverview overview = new PlanningDashboardSnapshotResponse.PlanOverview(
            planId, eventId, null, null, null, null, null, null, null, null, null,
            null, null, null, null, null, null, null, null, null, null, null, null,
            null, null, null, null, null, null, null, null, false);
        PlanningDashboardSnapshotResponse.PhaseReadiness planning =
            new PlanningDashboardSnapshotResponse.PhaseReadiness(readinessScore, null, List.of());
        PlanningDashboardSnapshotResponse.Readiness readiness =
            new PlanningDashboardSnapshotResponse.Readiness(planning, null, null);
        return new PlanningDashboardSnapshotResponse(
            overview, readiness, null, null, List.of(), null, null, null, List.of());
    }
}
