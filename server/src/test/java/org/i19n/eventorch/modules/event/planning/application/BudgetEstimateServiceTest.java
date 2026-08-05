package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.extraction.BudgetEstimateAnalyzer;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimatePort;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimateVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BudgetEstimateServiceTest {

    @Mock private CorporateEventAIPort aiPort;
    @Mock private BudgetEstimatePort estimatePort;
    @Mock private BudgetEstimateVersionPort versionPort;
    @Mock private BriefUnderstandingService briefUnderstandingService;
    @Mock private BudgetService budgetService;
    @Mock private CorporateEventPlanRepository planRepository;
    @Mock private ConceptBaselineService conceptBaselineService;

    // The analyzer is a pure function — exercise the real one.
    private final BudgetEstimateAnalyzer analyzer = new BudgetEstimateAnalyzer();
    // Likewise the classifier: mocking it would hide whether the backstop that
    // guarantees every line a heading actually fires.
    private final org.i19n.eventorch.modules.event.planning.application.extraction.CostCategoryClassifier
        costCategoryClassifier =
        new org.i19n.eventorch.modules.event.planning.application.extraction.CostCategoryClassifier();
    // Likewise the contingency floor: mocking it would hide whether the
    // guarantee that contingency is always factored in actually holds.
    private final ContingencyCalculator contingencyCalculator = new ContingencyCalculator();
    // And likewise the catalog: it is deterministic, and mocking it would hide
    // whether the estimate is actually offered the vocabulary it must select from.
    private final org.i19n.eventorch.modules.event.planning.application.extraction.catalog
        .EventPlanningCatalogRegistry catalogRegistry =
        new org.i19n.eventorch.modules.event.planning.application.extraction.catalog
            .EventPlanningCatalogRegistry(java.util.List.of(
                new org.i19n.eventorch.modules.event.planning.application.extraction.catalog
                    .corporate.CorporateEventCatalog()));

    // Real, like the analyzer and the catalog: it is a pure function over the
    // Understanding, and mocking it would hide whether coverage is actually
    // derived from the brief.
    private final org.i19n.eventorch.modules.event.planning.application.extraction
        .ScopeCoverageEvaluator scopeCoverageEvaluator =
        new org.i19n.eventorch.modules.event.planning.application.extraction.ScopeCoverageEvaluator();

    private BudgetEstimateService newService() {
        return new BudgetEstimateService(
            aiPort, analyzer, contingencyCalculator, scopeCoverageEvaluator,
            costCategoryClassifier, estimatePort, versionPort,
            briefUnderstandingService, budgetService, planRepository,
            conceptBaselineService, catalogRegistry);
    }

    private CorporateEventPlan planFor(UUID eventId) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(UUID.randomUUID());
        plan.setEventId(eventId);
        return plan;
    }

    private EventBudget givenBudget(String total) {
        EventBudget budget = new EventBudget();
        budget.setTotalAmount(new BigDecimal(total));
        budget.setCurrency("GBP");
        return budget;
    }

    /**
     * A line naming a real catalog service. The label is deliberately not the
     * catalog's own wording — the service overwrites it from the catalog, which
     * is what keeps the estimate and the plan in one vocabulary.
     */
    private BudgetEstimateDraft aiDraft() {
        return new BudgetEstimateDraft(
            List.of(new BudgetEstimateDraft.EstimateLine(
                "Venue", "Main hall", EventCapability.VENUE_AND_PRODUCTION,
                new BigDecimal("12000"), "Large city venue", "MEDIUM",
                "venue", "scope.inclusions")),
            List.of("Excludes travel"),
            List.of("Location", "Attendance"),
            "MEDIUM", "GBP", List.of());
    }

    @Test
    void generatePersistsGeneratedEstimateWithAnalysisAndNeverMutatesGivenBudget() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);
        EventBudget given = givenBudget("10000");

        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(briefUnderstandingService.currentDraftNormalization(plan.getId()))
            .thenReturn(Optional.of(CorporateEventNormalization.empty()));
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(given, List.of()));
        when(aiPort.estimateBudget(any())).thenReturn(aiDraft());
        when(estimatePort.findByPlanId(plan.getId())).thenReturn(Optional.empty());
        when(estimatePort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        BudgetEstimateService.BudgetEstimateView view =
            service.generateEstimate(eventId, UUID.randomUUID(), null);

        assertThat(view.status()).isEqualTo(BudgetEstimateStatus.GENERATED);
        // 12000 direct costs + a mandatory 10% (default rate) contingency line = 13200.
        assertThat(view.analysis().estimatedTotal()).isEqualByComparingTo("13200.00");
        assertThat(view.contingencyRate()).isEqualByComparingTo(ContingencyCalculator.DEFAULT_RATE);
        // 13200 vs 10000 given → +32%, outside ±10% band
        assertThat(view.analysis().status().name()).isEqualTo("OVER");

        ArgumentCaptor<BudgetEstimate> captor = ArgumentCaptor.forClass(BudgetEstimate.class);
        verify(estimatePort).save(captor.capture());
        assertThat(captor.getValue().getGivenBudgetSnapshot()).isEqualByComparingTo("10000");
        // Advisory only: the given budget is never written back.
        verify(budgetService, never()).upsertBudget(any(UUID.class), any());
    }

    @Test
    void generateThrowsWhenAiReturnsNoEstimate() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);

        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(briefUnderstandingService.currentDraftNormalization(plan.getId()))
            .thenReturn(Optional.of(CorporateEventNormalization.empty()));
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(givenBudget("10000"), List.of()));
        when(aiPort.estimateBudget(any())).thenReturn(BudgetEstimateDraft.empty());

        assertThatThrownBy(() -> service.generateEstimate(eventId, UUID.randomUUID(), null))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("no estimate");
    }

    @Test
    void approveSnapshotsVersionAndMarksApproved() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);

        BudgetEstimate estimate = new BudgetEstimate();
        estimate.setId(UUID.randomUUID());
        estimate.setPlanId(plan.getId());
        estimate.setEventId(eventId);
        estimate.setStatus(BudgetEstimateStatus.GENERATED);
        estimate.setDraftJson("{\"draft\":{\"lines\":[]},\"analysis\":null}");
        estimate.setGivenBudgetSnapshot(new BigDecimal("10000"));

        UUID versionId = UUID.randomUUID();
        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(givenBudget("10000"), List.of()));
        when(estimatePort.findByPlanId(plan.getId())).thenReturn(Optional.of(estimate));
        when(versionPort.save(any())).thenAnswer(invocation -> {
            BudgetEstimateVersion v = invocation.getArgument(0);
            v.setId(versionId);
            return v;
        });
        when(estimatePort.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        UUID approver = UUID.randomUUID();
        BudgetEstimateService.BudgetEstimateView view = service.approveEstimate(eventId, approver);

        assertThat(view.status()).isEqualTo(BudgetEstimateStatus.APPROVED);
        assertThat(view.hasApprovedVersion()).isTrue();
        assertThat(view.latestVersionNumber()).isEqualTo(1);

        ArgumentCaptor<BudgetEstimateVersion> versionCaptor =
            ArgumentCaptor.forClass(BudgetEstimateVersion.class);
        verify(versionPort).save(versionCaptor.capture());
        assertThat(versionCaptor.getValue().getVersionNumber()).isEqualTo(1);
        assertThat(versionCaptor.getValue().getApprovedBy()).isEqualTo(approver);
        assertThat(versionCaptor.getValue().getApprovedAt()).isNotNull();
    }

    @Test
    void recomputesVarianceLiveAgainstCurrentGivenBudgetOnRead() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);

        BudgetEstimate estimate = new BudgetEstimate();
        estimate.setId(UUID.randomUUID());
        estimate.setPlanId(plan.getId());
        estimate.setEventId(eventId);
        estimate.setStatus(BudgetEstimateStatus.GENERATED);
        // Stored analysis is null/stale — the read must derive it fresh.
        estimate.setDraftJson("{\"draft\":{\"lines\":[{\"label\":\"Venue\",\"scopeReference\":\"hall\","
            + "\"capabilityType\":\"VENUE_AND_PRODUCTION\",\"estimatedAmount\":12000,"
            + "\"rationale\":\"x\",\"confidence\":\"MEDIUM\"}],\"assumptions\":[],"
            + "\"factorsConsidered\":[],\"overallConfidence\":\"MEDIUM\",\"currency\":\"GBP\"},"
            + "\"analysis\":null}");

        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(estimatePort.findByPlanId(plan.getId())).thenReturn(Optional.of(estimate));
        // Headline budget was raised to 25000 after the estimate was generated.
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(givenBudget("25000"), List.of()));

        BudgetEstimateService.BudgetEstimateView view = service.getEstimate(eventId).orElseThrow();

        // 12000 vs 25000 given → -52%, well under → UNDER (recomputed live).
        assertThat(view.analysis().estimatedTotal()).isEqualByComparingTo("12000.00");
        assertThat(view.analysis().givenBudget()).isEqualByComparingTo("25000");
        assertThat(view.analysis().status()).isEqualTo(BudgetEstimateAnalysis.Status.UNDER);
    }

    @Test
    void flagsEstimateStaleWhenBriefChangedAfterGeneration() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);
        Instant generatedFrom = Instant.parse("2026-07-16T10:00:00Z");

        BudgetEstimate estimate = new BudgetEstimate();
        estimate.setId(UUID.randomUUID());
        estimate.setPlanId(plan.getId());
        estimate.setEventId(eventId);
        estimate.setStatus(BudgetEstimateStatus.GENERATED);
        estimate.setDraftJson("{\"draft\":{\"lines\":[]},\"analysis\":null}");
        estimate.setSourceUobUpdatedAt(generatedFrom);

        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(estimatePort.findByPlanId(plan.getId())).thenReturn(Optional.of(estimate));
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(givenBudget("10000"), List.of()));
        // Brief was edited an hour after the estimate was generated.
        when(briefUnderstandingService.currentDraftUpdatedAt(plan.getId()))
            .thenReturn(Optional.of(generatedFrom.plusSeconds(3600)));

        BudgetEstimateService.BudgetEstimateView view = service.getEstimate(eventId).orElseThrow();

        assertThat(view.sourceChanged()).isTrue();
    }

    @Test
    void doesNotFlagStaleWhenBriefUnchangedSinceGeneration() {
        BudgetEstimateService service = newService();
        UUID eventId = UUID.randomUUID();
        CorporateEventPlan plan = planFor(eventId);
        Instant generatedFrom = Instant.parse("2026-07-16T10:00:00Z");

        BudgetEstimate estimate = new BudgetEstimate();
        estimate.setId(UUID.randomUUID());
        estimate.setPlanId(plan.getId());
        estimate.setEventId(eventId);
        estimate.setStatus(BudgetEstimateStatus.GENERATED);
        estimate.setDraftJson("{\"draft\":{\"lines\":[]},\"analysis\":null}");
        estimate.setSourceUobUpdatedAt(generatedFrom);

        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(plan));
        when(estimatePort.findByPlanId(plan.getId())).thenReturn(Optional.of(estimate));
        when(budgetService.getBudget(eventId))
            .thenReturn(new BudgetService.BudgetWithLines(givenBudget("10000"), List.of()));
        when(briefUnderstandingService.currentDraftUpdatedAt(plan.getId()))
            .thenReturn(Optional.of(generatedFrom));

        BudgetEstimateService.BudgetEstimateView view = service.getEstimate(eventId).orElseThrow();

        assertThat(view.sourceChanged()).isFalse();
    }
}
