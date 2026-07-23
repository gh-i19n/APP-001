package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Workstream generation must be gated on the client having approved the
 * event concept — not on a Big Idea existing, and not on any other
 * precondition. This plan is seeded deliberately without a Big Idea to prove
 * that disconnection.
 */
@SpringBootTest
class GeneratePlanConceptApprovalGateTest {

    @Autowired
    private CorporatePlanGenerationService service;
    @Autowired
    private CorporateEventPlanRepository planRepository;
    @Autowired
    private EventRepository eventRepository;
    @Autowired
    private BriefUnderstandingRepository understandingRepository;

    @Test
    void refusesToGenerateWithoutClientApprovalOfTheConcept() {
        CorporateEventPlan plan = seedPlan();

        assertThatThrownBy(() -> service.generatePlan(plan.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("current event concept must be client-approved and locked");
    }

    @Test
    void generatesOnceTheClientHasApprovedTheConceptEvenWithoutABigIdea() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());

        service.generatePlan(plan.getId());

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_READY);
        assertThat(reloaded.getCoordinationGeneratedFromConceptLockedAt()).isNotNull();
        assertThat(reloaded.getCoordinationGeneratedAt()).isNotNull();
        assertThat(reloaded.getCoordinationCatalogVersion()).isEqualTo("corporate-event-catalog-v1");
    }

    /** Proves the new Coordination proposal step is non-destructive until commit. */
    @Test
    void proposalCanBeReviewedBeforeCommitCreatesOperationalRows() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());

        var proposal = service.proposeCoordinationPlan(plan.getId());

        CorporateEventPlan proposedPlan = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(proposal.effectiveServices()).isNotEmpty();
        assertThat(proposedPlan.getCoordinationProposalJson()).isNotBlank();
        assertThat(proposedPlan.getCoordinationProposalFromConceptLockedAt()).isNotNull();
        assertThat(proposedPlan.getCoordinationProposalCatalogVersion()).isEqualTo("corporate-event-catalog-v1");
        assertThat(service.getServiceRequirements(plan.getId())).isEmpty();

        service.commitCoordinationPlan(plan.getId());

        CorporateEventPlan committedPlan = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(committedPlan.getCoordinationGeneratedFromConceptLockedAt()).isNotNull();
        assertThat(service.getServiceRequirements(plan.getId())).isNotEmpty();
    }

    /** Proves proposal review is a read-only operation after a proposal is saved. */
    @Test
    void currentProposalCanBeReadWithoutCommittingOperationalRows() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());

        assertThat(service.currentCoordinationProposal(plan.getId())).isEmpty();

        var proposed = service.proposeCoordinationPlan(plan.getId());
        var current = service.currentCoordinationProposal(plan.getId());

        assertThat(current).isPresent();
        assertThat(current.orElseThrow().effectiveServices()).hasSize(proposed.effectiveServices().size());
        assertThat(service.getServiceRequirements(plan.getId())).isEmpty();
    }

    /** Proves the status contract gives the UI clear proposal-review states. */
    @Test
    void proposalStatusMovesFromNoneToReadyToCommitted() {
        CorporateEventPlan plan = seedPlan();

        assertThat(service.coordinationProposalStatus(plan.getId()).state())
                .isEqualTo(CoordinationProposalStatus.State.NOT_READY);

        lockCurrentConcept(plan.getEventId());
        assertThat(service.coordinationProposalStatus(plan.getId()).state())
                .isEqualTo(CoordinationProposalStatus.State.NONE);

        service.proposeCoordinationPlan(plan.getId());
        var ready = service.coordinationProposalStatus(plan.getId());
        assertThat(ready.state()).isEqualTo(CoordinationProposalStatus.State.READY);
        assertThat(ready.hasProposal()).isTrue();
        assertThat(ready.proposalCurrent()).isTrue();
        assertThat(ready.committedCurrent()).isFalse();

        service.commitCoordinationPlan(plan.getId());
        var committed = service.coordinationProposalStatus(plan.getId());
        assertThat(committed.state()).isEqualTo(CoordinationProposalStatus.State.COMMITTED);
        assertThat(committed.committedCurrent()).isTrue();
    }

    /** Proves a saved proposal is marked stale when the locked Concept changes. */
    @Test
    void proposalStatusIsStaleWhenConceptLockChangesAfterProposal() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        service.proposeCoordinationPlan(plan.getId());

        advanceConceptLock(plan.getEventId());

        var status = service.coordinationProposalStatus(plan.getId());
        assertThat(status.state()).isEqualTo(CoordinationProposalStatus.State.STALE);
        assertThat(status.hasProposal()).isTrue();
        assertThat(status.proposalCurrent()).isFalse();
    }

    @Test
    void repeatedGenerationForTheSameConceptBaselineDoesNotDeletePlannerEdits() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        service.generatePlan(plan.getId());

        var generatedService = service.getServiceRequirements(plan.getId()).getFirst();
        service.updateServiceRequirementFields(
                generatedService.getId(),
                new java.util.HashMap<>(Map.of(
                        "expectedVersion", generatedService.getVersion(),
                        "description", "Planner reviewed and scoped this service.")));

        service.generatePlan(plan.getId());

        var reloadedServices = service.getServiceRequirements(plan.getId());
        assertThat(reloadedServices)
                .anySatisfy(serviceRequirement -> {
                    assertThat(serviceRequirement.getId()).isEqualTo(generatedService.getId());
                    assertThat(serviceRequirement.getDescription())
                            .isEqualTo("Planner reviewed and scoped this service.");
                });
    }

    /**
     * Proves a newly approved Concept baseline can replace the previous generated
     * Coordination rows instead of getting stuck on duplicate workstream/service
     * records.
     */
    @Test
    void newlyApprovedConceptBaselineCanRegenerateOperationalRows() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        service.generatePlan(plan.getId());
        Instant firstBaseline = planRepository.findById(plan.getId()).orElseThrow()
                .getCoordinationGeneratedFromConceptLockedAt();

        advanceConceptLock(plan.getEventId());

        service.generatePlan(plan.getId());

        CorporateEventPlan regenerated = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(regenerated.getCoordinationGeneratedFromConceptLockedAt())
                .isAfter(firstBaseline);
        assertThat(service.getServiceRequirements(plan.getId())).isNotEmpty();
    }

    /** Marks the event's Concept as client-approved so Coordination generation is allowed. */
    private void lockCurrentConcept(UUID eventId) {
        Event event = eventRepository.findById(eventId).orElseThrow();
        event.setConceptLockedAt(Instant.now());
        eventRepository.save(event);
    }

    /** Advances the lock timestamp to model a new approved Concept baseline. */
    private void advanceConceptLock(UUID eventId) {
        Event event = eventRepository.findById(eventId).orElseThrow();
        event.setConceptLockedAt(event.getConceptLockedAt().plusSeconds(1));
        eventRepository.save(event);
    }

    /** Creates the minimum durable Concept/plan fixture needed by generation tests. */
    private CorporateEventPlan seedPlan() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(UUID.randomUUID());
        event.setName("Concept Gate Summit");
        event.setSlug("concept-gate-summit-" + planId);
        event.setEventCode("EVT-" + planId.toString().substring(0, 8));
        event.setCreatedBy(UUID.randomUUID());
        event.setStartDate(LocalDate.of(2026, 9, 1));
        event.setEndDate(LocalDate.of(2026, 9, 2));
        eventRepository.save(event);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        plan.setEventName("Concept Gate Summit");
        plan.setCategory("CORPORATE_EVENT");
        plan.setStatus(EventPlanStatus.EXTRACTION_COMPLETE);
        // Deliberately no Big Idea JSON set — proves generation no longer depends on it.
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
                    JsonMapper.builder().build().writeValueAsString(CorporateEventNormalization.empty()));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to seed the brief understanding fixture.", exception);
        }
        understanding.setCreatedBy(UUID.randomUUID());
        understandingRepository.saveUnderstanding(understanding);

        return plan;
    }
}
