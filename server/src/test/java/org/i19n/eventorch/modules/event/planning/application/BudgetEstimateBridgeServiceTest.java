package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BudgetEstimateBridgeServiceTest {

    @Mock
    private BudgetPort budgetPort;
    @Mock
    private BudgetEstimateService budgetEstimateService;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private ApprovalRepository approvalRepository;
    @Mock
    private TenantContext tenantContext;
    // The import also gives resolved uncatalogued scope a service of its own.
    // Unstubbed here, so these answer Mockito's defaults (no plan, no services)
    // and the scope pass is a no-op — these tests are about line and
    // contingency import, which is unaffected by it.
    @Mock
    private ServiceRequirementPort serviceRequirementPort;
    @Mock
    private CorporateEventPlanPort planPort;
    // Exercise the real one — mocking it would hide whether the contingency-line
    // recognition it shares with ContingencyCalculator actually agrees.
    @Spy
    private ContingencyCalculator contingencyCalculator = new ContingencyCalculator();

    @InjectMocks
    private BudgetEstimateBridgeService service;

    private final UUID eventId = UUID.randomUUID();
    private final UUID organizationId = UUID.randomUUID();
    private final UUID budgetId = UUID.randomUUID();
    private Event event;
    private EventBudget budget;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        // Concept is client-approved and locked — the precondition for import.
        event.setConceptLockedAt(java.time.Instant.now());
        budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        budget.setCurrency("GBP");
        lenient().when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        lenient().when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));
        lenient().when(budgetPort.findBudgetByEventId(eventId))
            .thenReturn(Optional.of(budget));
        lenient().when(budgetPort.saveBudgetLine(any()))
            .thenAnswer(invocation -> {
                BudgetLine line = invocation.getArgument(0);
                if (line.getId() == null) line.setId(UUID.randomUUID());
                return line;
            });
    }

    private BudgetEstimateDocument document(BudgetEstimateDraft.EstimateLine... lines) {
        return new BudgetEstimateDocument(
            new BudgetEstimateDraft(List.of(lines), List.of(), List.of(), null, "GBP", List.of()),
            (BudgetEstimateAnalysis) null
        );
    }

    private BudgetEstimateDraft.EstimateLine estimateLine(
        String label, String ref, EventCapability capability, String amount) {
        return new BudgetEstimateDraft.EstimateLine(
            label, ref, capability, new BigDecimal(amount), null, null, null, null);
    }

    @Test
    void importsApprovedEstimateLinesWithProvenanceAndDerivedCategory() {
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Ballroom hire", "venue-1", EventCapability.VENUE_AND_PRODUCTION, "40000"),
            estimateLine("Catering", null, EventCapability.HOSPITALITY_AND_TRAVEL, "15000")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());

        BudgetEstimateBridgeService.SeedResult result =
            service.seedLinesFromApprovedEstimate(eventId.toString());

        assertThat(result.imported()).isEqualTo(2);
        assertThat(result.skipped()).isZero();
        ArgumentCaptor<BudgetLine> captor = ArgumentCaptor.forClass(BudgetLine.class);
        verify(budgetPort, org.mockito.Mockito.times(2)).saveBudgetLine(captor.capture());
        BudgetLine first = captor.getAllValues().get(0);
        assertThat(first.getSourceEstimateRef()).isEqualTo("venue-1");
        assertThat(first.getCategory()).isEqualTo("Venue & Production");
        assertThat(first.getAllocatedAmount()).isEqualByComparingTo("40000");
        BudgetLine second = captor.getAllValues().get(1);
        // No scopeReference → normalized label becomes the provenance ref.
        assertThat(second.getSourceEstimateRef()).isEqualTo("catering");
    }

    @Test
    void rerunSkipsAlreadyImportedAndLabelMatchedLines() {
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Ballroom hire", "venue-1", EventCapability.VENUE_AND_PRODUCTION, "40000"),
            estimateLine("Security", null, EventCapability.RISK_AND_COMPLIANCE, "5000")
        )));
        BudgetLine imported = new BudgetLine();
        imported.setId(UUID.randomUUID());
        imported.setEventBudgetId(budgetId);
        imported.setLabel("Ballroom hire — negotiated");
        imported.setSourceEstimateRef("venue-1");
        BudgetLine plannerOwned = new BudgetLine();
        plannerOwned.setId(UUID.randomUUID());
        plannerOwned.setEventBudgetId(budgetId);
        plannerOwned.setLabel("SECURITY");
        when(budgetPort.findBudgetLines(budgetId))
            .thenReturn(List.of(imported, plannerOwned));

        BudgetEstimateBridgeService.SeedResult result =
            service.seedLinesFromApprovedEstimate(eventId.toString());

        assertThat(result.imported()).isZero();
        assertThat(result.skipped()).isEqualTo(2);
        verify(budgetPort, never()).saveBudgetLine(any());
        verify(collaborationService, never()).trackActivity(
            any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void rejectsImportWhenCurrenciesDiverge() {
        budget.setCurrency("USD");
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Venue", null, EventCapability.VENUE_AND_PRODUCTION, "1000")
        )));

        assertThatThrownBy(() -> service.seedLinesFromApprovedEstimate(eventId.toString()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("currency");
    }

    @Test
    void rejectsImportWithoutAnApprovedEstimate() {
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.seedLinesFromApprovedEstimate(eventId.toString()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Accept the budget estimate");
    }

    @Test
    void rejectsImportUntilTheClientHasApprovedTheConcept() {
        // Estimate accepted, but the concept is not a locked baseline (rejected,
        // pending, or reopened for amendment) — importing must be blocked.
        event.setConceptLockedAt(null);
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Venue", null, EventCapability.VENUE_AND_PRODUCTION, "1000")
        )));

        assertThatThrownBy(() -> service.seedLinesFromApprovedEstimate(eventId.toString()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("approve the event concept");
        verify(budgetPort, never()).saveBudgetLine(any());
    }

    @Test
    void rejectsImportIntoALockedBudget() {
        budget.setStatus(BudgetStatus.LOCKED);
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Venue", null, EventCapability.VENUE_AND_PRODUCTION, "1000")
        )));

        assertThatThrownBy(() -> service.seedLinesFromApprovedEstimate(eventId.toString()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("locked");
    }

    @Test
    void contingencyLabeledLineIsMergedIntoTheReserveNotCreatedAsALine() {
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Venue", "venue-1", EventCapability.VENUE_AND_PRODUCTION, "40000"),
            estimateLine("Contingency", null, EventCapability.COMMERCIAL_AND_PROCUREMENT, "5900")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        BudgetEstimateBridgeService.SeedResult result =
            service.seedLinesFromApprovedEstimate(eventId.toString());

        // Both the venue line and the contingency merge count as "imported".
        assertThat(result.imported()).isEqualTo(2);
        assertThat(result.skipped()).isZero();
        // Only the venue line becomes a BudgetLine — contingency does not.
        verify(budgetPort, org.mockito.Mockito.times(1)).saveBudgetLine(any());

        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getContingencyAmount()).isEqualByComparingTo("5900");
        assertThat(budgetCaptor.getValue().getContingencySourceEstimateRef()).isEqualTo("contingency");
    }

    @Test
    void aContingencyReserveLineIsRecognisedByItsLeadingWordNotAnExactMatch() {
        // Regression: the AI names the reserve "Contingency reserve" (a
        // descriptor after the leading word), which must still merge into the
        // dedicated contingency field instead of becoming a spendable line.
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Venue", "venue-1", EventCapability.VENUE_AND_PRODUCTION, "40000"),
            estimateLine("Contingency reserve", null,
                EventCapability.RISK_AND_COMPLIANCE, "30800000")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        BudgetEstimateBridgeService.SeedResult result =
            service.seedLinesFromApprovedEstimate(eventId.toString());

        assertThat(result.imported()).isEqualTo(2);
        // Only the venue line becomes a BudgetLine — the reserve does not.
        verify(budgetPort, org.mockito.Mockito.times(1)).saveBudgetLine(any());
        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getContingencyAmount())
            .isEqualByComparingTo("30800000");
    }

    @Test
    void contingencyMergeIsCaseInsensitiveAndAddsToAnExistingReserve() {
        budget.setContingencyAmount(new BigDecimal("1000"));
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("CONTINGENCY", null, EventCapability.COMMERCIAL_AND_PROCUREMENT, "2000")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.seedLinesFromApprovedEstimate(eventId.toString());

        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        // Adds on top of the planner's existing reserve rather than replacing it.
        assertThat(budgetCaptor.getValue().getContingencyAmount()).isEqualByComparingTo("3000");
    }

    @Test
    void rerunSkipsAContingencyMergeThatAlreadyHappened() {
        budget.setContingencyAmount(new BigDecimal("5900"));
        budget.setContingencySourceEstimateRef("contingency");
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Contingency", null, EventCapability.COMMERCIAL_AND_PROCUREMENT, "5900")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());

        BudgetEstimateBridgeService.SeedResult result =
            service.seedLinesFromApprovedEstimate(eventId.toString());

        assertThat(result.imported()).isZero();
        assertThat(result.skipped()).isEqualTo(1);
        verify(budgetPort, never()).saveBudget(any());
        verify(budgetPort, never()).saveBudgetLine(any());
    }

    /**
     * A regenerated estimate replaces what the previous import contributed rather
     * than stacking on top of it.
     *
     * This test previously asserted the opposite — 5900 + 1000 = 6900 — and
     * described it as correct. It was not: the 5900 came from the earlier import
     * of this same reserve, so adding the new figure counted the same contingency
     * twice. Regenerating an estimate three times tripled the reserve, with
     * nothing on screen to explain why the number kept growing.
     */
    @Test
    void aRegeneratedEstimateReplacesTheReserveItPreviouslyContributed() {
        budget.setContingencyAmount(new BigDecimal("5900"));
        budget.setContingencyFromEstimate(new BigDecimal("5900"));
        budget.setContingencySourceEstimateRef("contingency");
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Contingency", "contingency-v2", EventCapability.COMMERCIAL_AND_PROCUREMENT, "1000")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.seedLinesFromApprovedEstimate(eventId.toString());

        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getContingencyAmount())
            .as("the earlier import's 5900 is replaced, not added to")
            .isEqualByComparingTo("1000");
        assertThat(budgetCaptor.getValue().getContingencyFromEstimate())
            .isEqualByComparingTo("1000");
        assertThat(budgetCaptor.getValue().getContingencySourceEstimateRef())
            .isEqualTo("contingency-v2");
    }

    /**
     * The planner's own reserve is theirs. Only the estimate's previous
     * contribution is replaced, so a hand-set reserve survives every re-import.
     */
    @Test
    void aRegeneratedEstimateKeepsTheReservceThePlannerSetByHand() {
        // 9000 total, of which 5900 came from the last import — so 3100 is the
        // planner's own and must still be there afterwards.
        budget.setContingencyAmount(new BigDecimal("9000"));
        budget.setContingencyFromEstimate(new BigDecimal("5900"));
        budget.setContingencySourceEstimateRef("contingency");
        when(budgetEstimateService.approvedDocument(eventId)).thenReturn(Optional.of(document(
            estimateLine("Contingency", "contingency-v2", EventCapability.COMMERCIAL_AND_PROCUREMENT, "1000")
        )));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.seedLinesFromApprovedEstimate(eventId.toString());

        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getContingencyAmount())
            .as("3100 of the planner's own, plus 1000 from the new estimate")
            .isEqualByComparingTo("4100");
    }
}
