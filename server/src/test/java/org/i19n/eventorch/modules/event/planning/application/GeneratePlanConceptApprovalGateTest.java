package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate.CorporateEventCatalog;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BudgetEstimateRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BudgetEstimateVersionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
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
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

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
    @Autowired
    private BudgetEstimateRepository budgetEstimateRepository;
    @Autowired
    private BudgetEstimateVersionRepository budgetEstimateVersionRepository;
    @Autowired
    private BudgetEstimateBridgeService budgetEstimateBridgeService;
    @Autowired
    private CorporateEventCatalog corporateEventCatalog;
    @Autowired
    private org.i19n.eventorch.modules.event.planning.infrastructure.repository.CostCategoryRepository costCategoryRepository;
    @Autowired
    private org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository riskItemRepository;
    @Autowired
    private TenantContext tenantContext;

    // Seeded events must belong to the tenant the test acts as, because
    // tenant-scoped services (BudgetService in particular) refuse to load an
    // event from a different organization.
    private final UUID organizationId = UUID.randomUUID();

    // TenantContext is @RequestScope, normally populated by TenantFilter from
    // the request JWT. These tests call the application service directly with
    // no HTTP request in flight, so a request scope must be opened by hand and
    // the context populated the same way the filter would, or any code path
    // that reads the current organization/user throws.
    @BeforeEach
    void seedTenantContext() {
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest()));
        tenantContext.populate(organizationId, UUID.randomUUID(), "planner@example.com", "ORG_ADMIN", Set.of());
    }

    @AfterEach
    void clearTenantContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    /**
     * Proves the source catalog's external-provider service slugs are exactly
     * this known set, and that every workstream carries real delivery content
     * (internal responsibilities, external services, or both — some lanes such
     * as Stakeholder Governance are internal-only by design). Adding a service
     * or an empty lane now requires an explicit test change rather than relying
     * on a late generation filter to hide the mistake.
     */
    @Test
    void corporateServiceCatalogContainsOnlyExternalProviderCapabilities() {
        Set<String> serviceSlugs = Stream.of(CorporateEventSubtype.values())
                .flatMap(subtype -> EventPlanningCatalog.toEntries(
                        corporateEventCatalog.workstreams(subtype.name())).stream())
                .map(entry -> entry.slug())
                .collect(java.util.stream.Collectors.toSet());

        assertThat(serviceSlugs).containsOnly(
                "venue",
                "catering",
                "registration",
                "av-production",
                "branding-signage",
                "event-tech",
                "communications",
                "insurance-compliance",
                "event-programme-management",
                "accommodation",
                "transport-logistics",
                "security",
                "photography-videography",
                "speaker-management",
                "sustainability-reporting",
                "breakout-rooms",
                "delegate-packs",
                "product-demo-station",
                "reveal-film",
                "trophy-fabrication",
                "mc-host",
                "entertainment-production",
                "voting-mechanism",
                "wellness-activities",
                "private-dining",
                "training-facilitator",
                "training-materials",
                "assessment-certification",
                "networking-facilitation",
                "name-badges",
                "spokesperson-prep",
                "internal-streaming",
                "team-building-activities",
                "group-facilitation",
                "evening-entertainment",
                "assessment-stations",
                "floor-plan-design",
                "stand-build",
                "lead-scanners",
                "visitor-mgmt",
                "gift-curation",
                "strategy-facilitation");

        assertThat(Stream.of(CorporateEventSubtype.values())
                .flatMap(subtype -> corporateEventCatalog.workstreams(subtype.name()).stream()))
                .allMatch(workstream -> !workstream.services().isEmpty() || !workstream.responsibilities().isEmpty());
    }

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
        seedAndImportBaselineBudget(plan);

        service.generatePlan(plan.getId());

        CorporateEventPlan reloaded = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(EventPlanStatus.PLANNING_READY);
        assertThat(reloaded.getCoordinationGeneratedFromConceptLockedAt()).isNotNull();
        assertThat(reloaded.getCoordinationGeneratedAt()).isNotNull();
        assertThat(reloaded.getCoordinationCatalogVersion()).isEqualTo("corporate-event-catalog-v2");
        // Transport, Travel & Accommodation carries internal responsibilities, so the
        // lane itself is always generated — but with no travel evidence in the brief,
        // its external provider services (accommodation, transport-logistics) must
        // stay filtered out.
        assertThat(service.getServiceRequirements(plan.getId()))
                .noneMatch(requirement -> "Hotel Accommodation".equals(requirement.getServiceName())
                        || "Ground Transport Provider".equals(requirement.getServiceName()));
        assertThat(service.getWorkstreams(plan.getId()))
                .noneMatch(workstream -> "Budget & Financial Control".equals(workstream.getName()));
        assertThat(service.getServiceRequirements(plan.getId()))
                .noneMatch(requirement -> "FINANCE_AND_PROCUREMENT".equals(requirement.getCategory()))
                .noneMatch(requirement ->
                        "GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT".equals(requirement.getCategory()))
                .noneMatch(requirement -> "Stakeholder Register".equals(requirement.getServiceName()));
    }

    /** Proves the new Coordination proposal step is non-destructive until commit. */
    @Test
    void proposalCanBeReviewedBeforeCommitCreatesOperationalRows() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);

        var proposal = service.proposeCoordinationPlan(plan.getId());

        CorporateEventPlan proposedPlan = planRepository.findById(plan.getId()).orElseThrow();
        assertThat(proposal.effectiveServices()).isNotEmpty();
        assertThat(proposedPlan.getCoordinationProposalJson()).isNotBlank();
        assertThat(proposedPlan.getCoordinationProposalFromConceptLockedAt()).isNotNull();
        assertThat(proposedPlan.getCoordinationProposalCatalogVersion()).isEqualTo("corporate-event-catalog-v2");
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
        seedAndImportBaselineBudget(plan);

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
        seedAndImportBaselineBudget(plan);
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
        seedAndImportBaselineBudget(plan);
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
        seedAndImportBaselineBudget(plan);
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
        seedAndImportBaselineBudget(plan);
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

    /**
     * Generation must place every lane under a control account.
     *
     * The suite runs on H2 with Flyway disabled, so the chart of accounts that
     * V115 seeds does not exist here — it has to be seeded by hand, or this would
     * pass vacuously against an empty table while proving nothing.
     */
    @Test
    void generatedLanesArePlacedUnderTheirControlAccount() {
        seedSystemCostCategories();
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        Map<UUID, String> codeById = costCategoryRepository.findAll().stream()
                .collect(java.util.stream.Collectors.toMap(
                        org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory::getId,
                        org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory::getCode));

        assertThat(service.getWorkstreams(plan.getId()))
                .isNotEmpty()
                .allSatisfy(workstream -> assertThat(workstream.getCostCategoryId())
                        .as("lane '%s' was generated with no control account, so its budget "
                                + "cannot roll up anywhere", workstream.getName())
                        .isNotNull());

        assertThat(service.getWorkstreams(plan.getId()))
                .filteredOn(workstream -> "Venue & Site Operations".equals(workstream.getName()))
                .singleElement()
                .satisfies(workstream -> assertThat(codeById.get(workstream.getCostCategoryId()))
                        .isEqualTo(CostCategoryDefaults.VENUE_AND_PRODUCTION));
    }

    /** Mirrors the nine system rows V115 seeds, which H2 never receives. */
    private void seedSystemCostCategories() {
        for (EventCapability capability : EventCapability.values()) {
            if (costCategoryRepository.findCostCategoryByCode(null, capability.name()).isPresent()) {
                continue;
            }
            var category = new org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory();
            category.setId(UUID.randomUUID());
            category.setOrganizationId(null);
            category.setCode(capability.name());
            category.setDisplayName(capability.name());
            category.setSortOrder(0);
            category.setActive(true);
            category.setCreatedAt(Instant.now());
            category.setUpdatedAt(Instant.now());
            costCategoryRepository.saveCostCategory(category);
        }
    }

    /**
     * The regression this whole change exists for.
     *
     * Regeneration used to hard-delete every service row for the plan and recreate
     * it with a fresh random id. Because proposals, financial records, deliverables
     * and approvals all point at the service by id, a single re-approved Concept
     * silently destroyed the planner's commercial history. Identity must survive.
     */
    @Test
    void newConceptBaselinePreservesServiceIdentityAndPlannerEdits() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        ServiceRequirement before = service.getServiceRequirements(plan.getId()).getFirst();
        UUID originalId = before.getId();
        UUID originalBudgetLineId = before.getBudgetLineId();
        service.updateServiceRequirementFields(
                originalId,
                new java.util.HashMap<>(Map.of(
                        "expectedVersion", before.getVersion(),
                        "description", "Planner scoped this against the amended brief.",
                        "status", "SCOPED",
                        "suggestedOwnerRole", "Head of Venue")));

        advanceConceptLock(plan.getEventId());
        service.generatePlan(plan.getId());

        ServiceRequirement after = service.getServiceRequirements(plan.getId()).stream()
                .filter(candidate -> candidate.getId().equals(originalId))
                .findFirst()
                .orElseThrow(() -> new AssertionError(
                        "Regeneration replaced the service row instead of merging it, "
                                + "which orphans every proposal and financial record pointing at it."));

        assertThat(after.getDescription()).isEqualTo("Planner scoped this against the amended brief.");
        assertThat(after.getStatus()).isEqualTo(ServiceRequirementStatus.SCOPED);
        assertThat(after.getSuggestedOwnerRole()).isEqualTo("Head of Venue");
        assertThat(after.getBudgetLineId()).isEqualTo(originalBudgetLineId);
    }

    /**
     * Dependencies a planner draws by hand are coded "DEP-001"; generation derives
     * its own from the catalog. The old rebuild deleted both and recreated only the
     * derived half, so the planner's graph disappeared on every Concept amendment.
     */
    @Test
    void newConceptBaselinePreservesPlannerDrawnDependencies() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        List<ServiceRequirement> services = service.getServiceRequirements(plan.getId());
        DependencyEdge plannerEdge = service.createDependencyEdge(
                plan.getId(), services.get(0).getId(), services.get(1).getId(),
                DependencyType.FS, true, false, "Client insisted on this sequencing.");

        advanceConceptLock(plan.getEventId());
        service.generatePlan(plan.getId());

        assertThat(service.getDependencyEdges(plan.getId()))
                .as("a dependency the planner drew must survive a Concept amendment")
                .anySatisfy(edge -> {
                    assertThat(edge.getId()).isEqualTo(plannerEdge.getId());
                    assertThat(edge.getReason()).isEqualTo("Client insisted on this sequencing.");
                });
    }

    /**
     * A risk converted from an unanswered brief question carries no risk code and is
     * referenced by its OpenItemServiceConversion record. Clearing every risk for the
     * plan destroyed those and left the conversion pointing at nothing.
     */
    @Test
    void newConceptBaselinePreservesPlannerRaisedRisks() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        RiskItem plannerRisk = new RiskItem();
        plannerRisk.setId(UUID.randomUUID());
        plannerRisk.setPlanId(plan.getId());
        plannerRisk.setRisk("Client has not confirmed the accessibility budget.");
        plannerRisk.setLikelihood(Priority.HIGH);
        plannerRisk.setImpact(Priority.HIGH);
        plannerRisk.setPhase("PLANNING");
        plannerRisk.setCreatedAt(Instant.now());
        plannerRisk.setUpdatedAt(Instant.now());
        riskItemRepository.save(plannerRisk);

        advanceConceptLock(plan.getEventId());
        service.generatePlan(plan.getId());

        assertThat(service.getRiskItems(plan.getId()))
                .as("a risk the planner raised from an open question must survive")
                .anySatisfy(risk -> {
                    assertThat(risk.getId()).isEqualTo(plannerRisk.getId());
                    assertThat(risk.getRisk())
                            .isEqualTo("Client has not confirmed the accessibility budget.");
                });
    }

    /**
     * A service the planner added by hand was never generation's to remove. The old
     * delete-by-plan-id wiped it anyway, so a planner lost bespoke scope every time
     * a Concept amendment landed.
     */
    @Test
    void newConceptBaselinePreservesPlannerCreatedServices() {
        CorporateEventPlan plan = seedPlan();
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        String workstreamCode = service.getWorkstreams(plan.getId()).getFirst().getWorkstreamCode();
        ServiceRequirement plannerService = service.createServiceRequirement(
                plan.getId(), "Bespoke drone coverage", workstreamCode, Priority.HIGH,
                "MEDIA_PHOTO_VIDEO", null, "Negotiated directly with the client.", "Producer");

        advanceConceptLock(plan.getEventId());
        service.generatePlan(plan.getId());

        assertThat(service.getServiceRequirements(plan.getId()))
                .as("a planner-created service must survive a Concept amendment")
                .anySatisfy(candidate -> {
                    assertThat(candidate.getId()).isEqualTo(plannerService.getId());
                    assertThat(candidate.getServiceName()).isEqualTo("Bespoke drone coverage");
                    assertThat(candidate.getDescription()).isEqualTo("Negotiated directly with the client.");
                });
    }

    /**
     * Proves generated services carry approved UOB evidence instead of generic
     * catalog placeholder copy.
     */
    @Test
    void generatedServicesIncludeUobScopeEvidence() {
        CorporateEventPlan plan = seedPlan(new CorporateEventNormalization(
                new CorporateEventNormalization.EventIdentity(
                        "NVIDIA Enterprise AI Innovation Launch 2027",
                        "NVIDIA",
                        List.of("2027-05-11"),
                        "1 day",
                        "Corporate launch",
                        "Africa/Lagos"),
                new CorporateEventNormalization.Objectives(
                        "Launch the enterprise AI platform for regional clients.",
                        List.of("Create executive buyer confidence"),
                        List.of("Qualified pipeline"),
                        "Sales leadership signs off the launch outcomes."),
                new CorporateEventNormalization.Audience(
                        "250-300",
                        "Enterprise CIOs, CTOs, and strategic partners",
                        List.of("Enterprise clients", "Technology partners"),
                        List.of(),
                        280,
                        null,
                        280,
                        "English",
                        null),
                List.of(),
                new CorporateEventNormalization.VenueAndSpaces(
                        "Eko Convention Centre",
                        "Victoria Island",
                        "Lagos",
                        "Nigeria",
                        List.of("Main plenary", "Demo zone"),
                        "300",
                        true,
                        "Step-free access required"),
                null,
                new CorporateEventNormalization.Scope(
                        List.of("AI demo showcase", "Executive keynote"),
                        List.of("Public ticket sales"),
                        List.of("Launch experience plan")),
                null, null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null));
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);

        service.generatePlan(plan.getId());

        ServiceRequirement venue = service.getServiceRequirements(plan.getId()).stream()
                .filter(requirement -> "Venue Hire".equals(requirement.getServiceName()))
                .findFirst()
                .orElseThrow();
        assertThat(venue.getDescription())
                .contains("NVIDIA Enterprise AI Innovation Launch 2027")
                .contains("Launch the enterprise AI platform")
                .contains("Eko Convention Centre")
                .doesNotContain("Added from corporate event catalog baseline");
        assertThat(venue.getSourceJson()).contains("venueAndSpaces");
        assertThat(venue.getScopeJson()).contains("Main plenary");
    }

    /**
     * Proves approved estimate lines are dynamic scope evidence, not hardcoded
     * workstream names. The line label can be event-specific, while its
     * capability/text still enriches matching catalog services and the final
     * dependency graph remains deduplicated for the DB write path.
     */
    @Test
    void approvedEstimateLinesEnrichGeneratedServicesWithoutDuplicateDependencies() {
        CorporateEventPlan plan = seedPlan(new CorporateEventNormalization(
                new CorporateEventNormalization.EventIdentity(
                        "NVIDIA Enterprise AI Innovation Launch 2027",
                        "NVIDIA",
                        List.of("2027-05-11"),
                        "1 day",
                        "Corporate launch",
                        "Africa/Lagos"),
                new CorporateEventNormalization.Objectives(
                        "Launch an enterprise AI platform for strategic clients.",
                        List.of(),
                        List.of("Demo engagement"),
                        "Client approval secured."),
                new CorporateEventNormalization.Audience(
                        "250",
                        "Enterprise technology buyers",
                        List.of("CIOs", "CTOs"),
                        List.of(),
                        250,
                        null,
                        250,
                        "English",
                        null),
                List.of(),
                new CorporateEventNormalization.VenueAndSpaces(
                        "Eko Convention Centre",
                        "Victoria Island",
                        "Lagos",
                        "Nigeria",
                        List.of("Main plenary", "AI demo theatre"),
                        "300",
                        true,
                        null),
                null,
                new CorporateEventNormalization.Scope(
                        List.of("Executive keynote", "Hands-on AI demo lab"),
                        List.of(),
                        List.of("Launch experience plan")),
                null, null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null));
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Executive demo theatre infrastructure",
                        "AI demo theatre and device/network readiness",
                        EventCapability.PROGRAMME_AND_EXPERIENCE,
                        "800000"),
                estimateLine(
                        "Hybrid broadcast master control",
                        "Broadcast production for keynote and demo capture",
                        EventCapability.VENUE_AND_PRODUCTION,
                        "1200000"),
                // Registration is funded so the Registration -> Event Technology
                // dependency edge asserted below has both endpoints generated.
                estimateLine(
                        "Delegate registration and check-in",
                        "Guest registration and onsite check-in",
                        EventCapability.GUEST_MANAGEMENT,
                        "150000")));
        lockCurrentConcept(plan.getEventId());
        importApprovedEstimateIntoBudget(plan);

        service.generatePlan(plan.getId());

        ServiceRequirement eventTechnology = service.getServiceRequirements(plan.getId()).stream()
                .filter(requirement -> "Event Technology Platform".equals(requirement.getServiceName()))
                .findFirst()
                .orElseThrow();
        assertThat(eventTechnology.getBudgetLineId()).isNotNull();
        // Event Technology Platform lives in the Production & Event Technology lane,
        // which reports under Venue & Production -- so the broadcast line funds it.
        //
        // This assertion used to name the "Executive demo theatre infrastructure"
        // line, which the estimate tagged Programme & Experience. The old gate let
        // that match because its capability-to-category switch was many-to-many:
        // Programme & Experience also claimed EVENT_TECHNOLOGY. The result was money
        // shown under Programme on the Budget page funding a service shown under
        // Production on the Master Plan -- the two screens disagreeing about the same
        // work, which is the defect the control-account model exists to remove.
        assertThat(eventTechnology.getScopeJson()).contains("Hybrid broadcast master control");
        assertThat(eventTechnology.getRequirementsJson())
                .contains("Broadcast production for keynote and demo capture");

        long registrationToEventTechEdges = service.getDependencyEdges(plan.getId()).stream()
                .filter(edge -> "Managed Registration".equals(edge.getFromNode())
                        && "Event Technology Platform".equals(edge.getToNode()))
                .count();
        assertThat(registrationToEventTechEdges).isEqualTo(1);
    }

    /**
     * Proves dynamic approved estimate scope can activate conditional catalog
     * services. A Hospitality/Travel budget line should create real travel
     * service rows, not an empty workstream shell and not a dropped workstream.
     */
    @Test
    void approvedHospitalityTravelEstimateActivatesTravelServices() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Executive travel and hospitality package",
                        "VIP airport transfers, speaker hotel rooms, and hospitality handling",
                        EventCapability.HOSPITALITY_AND_TRAVEL,
                        "600000")));
        lockCurrentConcept(plan.getEventId());
        importApprovedEstimateIntoBudget(plan);

        service.generatePlan(plan.getId());

        assertThat(service.getWorkstreams(plan.getId()))
                .anySatisfy(workstream ->
                        assertThat(workstream.getName()).isEqualTo("Transport, Travel & Accommodation"));
        assertThat(service.getServiceRequirements(plan.getId()))
                .anySatisfy(requirement -> {
                    assertThat(requirement.getServiceName()).isEqualTo("Hotel Accommodation");
                    assertThat(requirement.getBudgetLineId()).isNotNull();
                    assertThat(requirement.getScopeJson()).contains("Executive travel and hospitality package");
                })
                .anySatisfy(requirement -> {
                    assertThat(requirement.getServiceName()).isEqualTo("Ground Transport Provider");
                    assertThat(requirement.getBudgetLineId()).isNotNull();
                });
    }

    /**
     * Proves budget estimate scope enriches operational services without turning
     * Budget itself into a Services-page workstream.
     */
    @Test
    void approvedCommercialEstimateDoesNotGenerateBudgetWorkstreamServices() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Procurement and payment administration",
                        "Commercial controls and vendor payment tracking",
                        EventCapability.COMMERCIAL_AND_PROCUREMENT,
                        "250000")));
        lockCurrentConcept(plan.getEventId());
        importApprovedEstimateIntoBudget(plan);

        service.generatePlan(plan.getId());

        assertThat(service.getWorkstreams(plan.getId()))
                .noneMatch(workstream -> "Budget & Financial Control".equals(workstream.getName()));
        assertThat(service.getServiceRequirements(plan.getId()))
                .noneMatch(requirement -> "FINANCE_AND_PROCUREMENT".equals(requirement.getCategory()))
                .noneMatch(requirement -> requirement.getServiceName().contains("Budget"))
                .noneMatch(requirement -> requirement.getServiceName().contains("Invoice"))
                .noneMatch(requirement -> requirement.getServiceName().contains("Procurement"));
    }

    /**
     * Proves planners can add an operational workstream manually when the
     * generator misses a scope lane, and duplicate names still get stable codes.
     */
    @Test
    void plannerCanCreateWorkstreamManually() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());

        Workstream travel = service.createWorkstream(
                plan.getId(),
                "Travel, Accommodation & Transport",
                "Flights, hotels, ground transfers, and hospitality movements.",
                "Logistics Coordinator",
                Priority.HIGH,
                null);
        Workstream duplicate = service.createWorkstream(
                plan.getId(),
                "Travel, Accommodation & Transport",
                null,
                null,
                null,
                null);

        assertThat(travel.getWorkstreamCode()).isEqualTo("travel-accommodation-transport");
        assertThat(travel.getOwnerRole()).isEqualTo("Logistics Coordinator");
        assertThat(travel.getPriority()).isEqualTo(Priority.HIGH);
        assertThat(duplicate.getWorkstreamCode()).isEqualTo("travel-accommodation-transport-2");
        assertThat(service.getWorkstreams(plan.getId()))
                .extracting(Workstream::getName)
                .contains("Travel, Accommodation & Transport");
    }

    /**
     * Proves catalog workstreams can be added independently from freeform
     * planner-created lanes.
     */
    @Test
    void plannerCanAddCorporateCatalogWorkstream() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());

        var catalog = service.getAvailableWorkstreams(plan.getId());
        assertThat(catalog.workstreams())
                .anySatisfy(workstream -> {
                    assertThat(workstream.slug()).isEqualTo("travel-accommodation-transport");
                    assertThat(workstream.active()).isFalse();
                    assertThat(workstream.services()).isGreaterThan(0);
                });

        Workstream travel = service.addCatalogWorkstream(
                plan.getId(),
                "travel-accommodation-transport");
        Workstream repeated = service.addCatalogWorkstream(
                plan.getId(),
                "travel-accommodation-transport");

        assertThat(travel.getWorkstreamCode()).isEqualTo("travel-accommodation-transport");
        assertThat(travel.getName()).isEqualTo("Transport, Travel & Accommodation");
        assertThat(repeated.getId()).isEqualTo(travel.getId());
        assertThat(service.getAvailableWorkstreams(plan.getId()).workstreams())
                .anySatisfy(workstream -> {
                    assertThat(workstream.slug()).isEqualTo("travel-accommodation-transport");
                    assertThat(workstream.active()).isTrue();
                });
    }

    /**
     * Proves generated workstream ids such as "workstream-venue-and-space" are
     * still recognized as active catalog workstreams in the picker.
     */
    @Test
    void catalogPickerTreatsGeneratedWorkstreamCodesAsActive() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        lockCurrentConcept(plan.getEventId());
        seedAndImportBaselineBudget(plan);
        service.generatePlan(plan.getId());

        var catalog = service.getAvailableWorkstreams(plan.getId());

        assertThat(catalog.workstreams())
                .filteredOn(workstream -> workstream.activeServices() > 0)
                .allSatisfy(workstream -> assertThat(workstream.active()).isTrue());
        assertThat(catalog.workstreams())
                .filteredOn(workstream -> "venue-and-space".equals(workstream.slug()))
                .singleElement()
                .satisfies(workstream -> {
                    assertThat(workstream.active()).isTrue();
                    assertThat(workstream.activeServices()).isGreaterThan(0);
                });
    }

    /**
     * The planner journey is UOB -> approved estimate -> imported shared
     * budget -> Coordination. Approving the estimate is not the same as
     * importing it, so generation must refuse to run until real budget lines
     * exist rather than silently producing a Master Plan with no funded work.
     */
    @Test
    void generationBlocksWhenConceptIsLockedButNoBudgetHasBeenImportedYet() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Venue and facilities",
                        "Main venue hire",
                        EventCapability.VENUE_AND_PRODUCTION,
                        "450000")));
        lockCurrentConcept(plan.getEventId());
        // Deliberately not importing: the estimate is approved, but the planner
        // has not turned it into shared budget lines yet.

        assertThatThrownBy(() -> service.proposeCoordinationPlan(plan.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("budget");
    }

    /**
     * Proves a service is generated because the shared budget funds it, not
     * because the catalog or the UOB mentions it.
     */
    @Test
    void serviceGenerationRequiresARealImportedBudgetLineNotJustAnApprovedEstimate() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Venue and facilities",
                        "Main venue hire",
                        EventCapability.VENUE_AND_PRODUCTION,
                        "450000")));
        lockCurrentConcept(plan.getEventId());
        importApprovedEstimateIntoBudget(plan);

        service.commitCoordinationPlan(plan.getId());

        // Generation normalizes catalog slugs into "workstream-" prefixed codes.
        assertThat(service.getWorkstreams(plan.getId()))
                .anySatisfy(workstream ->
                        assertThat(workstream.getWorkstreamCode()).isEqualTo("workstream-venue-and-space"));
        // Catering has no budget line, so its lane must not be generated even
        // though the catalog always offers it.
        assertThat(service.getWorkstreams(plan.getId()))
                .noneMatch(workstream -> "workstream-catering-and-hospitality".equals(workstream.getWorkstreamCode()));
    }

    /**
     * Generation is budget-driven, but the catalog stays a library the planner
     * can pull from directly. Adding a lane by hand is a deliberate override —
     * it must keep working before any budget exists, which is exactly when a
     * planner reaches for it.
     */
    @Test
    void manuallyAddingACatalogWorkstreamDoesNotRequireABudgetLine() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        // No estimate, no concept lock, no imported budget.

        Workstream added = service.addCatalogWorkstream(plan.getId(), "catering-and-hospitality");

        assertThat(added).isNotNull();
        assertThat(service.getWorkstreams(plan.getId()))
                .anySatisfy(workstream -> assertThat(workstream.getId()).isEqualTo(added.getId()));
    }

    /**
     * The link between a service and the money that pays for it has to be a
     * real foreign key, so the planner can move between the Master Plan and the
     * Budget page without re-linking anything by hand.
     */
    @Test
    void generatedServiceCarriesTheRealBudgetLineIdAsAQueryableForeignKey() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine(
                        "Venue and facilities",
                        "Main venue hire",
                        EventCapability.VENUE_AND_PRODUCTION,
                        "450000")));
        lockCurrentConcept(plan.getEventId());
        UUID venueLineId = importApprovedEstimateIntoBudget(plan).stream()
                .filter(line -> "Venue and facilities".equals(line.getLabel()))
                .findFirst()
                .orElseThrow()
                .getId();

        service.commitCoordinationPlan(plan.getId());

        assertThat(service.getServiceRequirements(plan.getId()))
                .filteredOn(requirement -> "Venue Hire".equals(requirement.getServiceName()))
                .singleElement()
                .satisfies(requirement ->
                        assertThat(requirement.getBudgetLineId()).isEqualTo(venueLineId));
    }

    /**
     * Internal responsibility lanes are process work, not a cost line, so they
     * stay catalog-seeded regardless of what the budget funds.
     */
    @Test
    void internalOnlyWorkstreamsSurviveGenerationWithoutAMatchingBudgetLine() {
        CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
        seedApprovedBudgetEstimate(plan, List.of(
                // Venue-only budget: nothing here funds Commercial & Supplier
                // Management, so its survival proves the internal exemption.
                estimateLine(
                        "Venue and facilities",
                        "Main venue hire",
                        EventCapability.VENUE_AND_PRODUCTION,
                        "450000")));
        lockCurrentConcept(plan.getEventId());
        importApprovedEstimateIntoBudget(plan);

        service.commitCoordinationPlan(plan.getId());

        assertThat(service.getWorkstreams(plan.getId()))
                .anySatisfy(workstream ->
                        assertThat(workstream.getWorkstreamCode())
                                .isEqualTo("workstream-commercial-supplier-management"));
    }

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
        return seedPlan(CorporateEventNormalization.empty());
    }

    /** Creates a durable Concept/plan fixture with caller-supplied UOB evidence. */
    private CorporateEventPlan seedPlan(CorporateEventNormalization normalization) {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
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
                    JsonMapper.builder().build().writeValueAsString(normalization));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to seed the brief understanding fixture.", exception);
        }
        understanding.setCreatedBy(UUID.randomUUID());
        understandingRepository.saveUnderstanding(understanding);

        return plan;
    }

    /** Creates an approved budget estimate snapshot for the plan under test. */
    private void seedApprovedBudgetEstimate(
            CorporateEventPlan plan,
            List<BudgetEstimateDraft.EstimateLine> lines) {
        UUID estimateId = UUID.randomUUID();
        UUID versionId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        BudgetEstimateDocument document = new BudgetEstimateDocument(
                new BudgetEstimateDraft(lines, List.of(), List.of(), "HIGH", "USD", List.of()),
                (BudgetEstimateAnalysis) null);
        String snapshotJson;
        try {
            snapshotJson = JsonMapper.builder().build().writeValueAsString(document);
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to seed approved estimate fixture.", exception);
        }

        BudgetEstimateVersion version = new BudgetEstimateVersion();
        version.setId(versionId);
        version.setEstimateId(estimateId);
        version.setVersionNumber(1);
        version.setSnapshotJson(snapshotJson);
        version.setApprovedBy(actorId);
        version.setApprovedAt(Instant.now());
        budgetEstimateVersionRepository.save(version);

        BudgetEstimate estimate = new BudgetEstimate();
        estimate.setId(estimateId);
        estimate.setPlanId(plan.getId());
        estimate.setEventId(plan.getEventId());
        estimate.setStatus(BudgetEstimateStatus.APPROVED);
        estimate.setDraftJson(snapshotJson);
        estimate.setLatestVersionNumber(1);
        estimate.setLatestApprovedVersionId(versionId);
        estimate.setGeneratedBy(actorId);
        estimate.setApprovedBy(actorId);
        budgetEstimateRepository.save(estimate);
    }

    /**
     * Gives a plan the minimum shared budget that generation now requires.
     *
     * Generation is gated on imported budget lines, so any test that expects
     * services to exist has to fund them. This seeds a broad estimate covering
     * the common capabilities and imports it, which keeps the individual tests
     * focused on the behaviour they are actually asserting.
     */
    private void seedAndImportBaselineBudget(CorporateEventPlan plan) {
        // Deliberately excludes HOSPITALITY_AND_TRAVEL: that capability funds
        // accommodation and transport, and several tests assert those services
        // stay filtered out when the brief carries no travel evidence.
        seedApprovedBudgetEstimate(plan, List.of(
                estimateLine("Venue and facilities", "Main venue hire",
                        EventCapability.VENUE_AND_PRODUCTION, "450000"),
                estimateLine("Programme and content production", "Programme delivery",
                        EventCapability.PROGRAMME_AND_EXPERIENCE, "300000"),
                estimateLine("Delegate registration and management", "Guest journey",
                        EventCapability.GUEST_MANAGEMENT, "150000"),
                estimateLine("Marketing and communications", "Campaign and content",
                        EventCapability.MARKETING_AND_COMMS, "200000")));
        importApprovedEstimateIntoBudget(plan);
    }

    /**
     * Runs the real "Import as budget lines" action so the shared budget holds
     * genuine BudgetLine rows.
     *
     * Generation gates on the imported shared budget, not on the approved
     * estimate, so any test that expects services to be generated has to go
     * through this bridge rather than seeding an estimate alone.
     */
    private List<BudgetLine> importApprovedEstimateIntoBudget(CorporateEventPlan plan) {
        return budgetEstimateBridgeService
                .seedLinesFromApprovedEstimate(plan.getEventId().toString())
                .budget()
                .lines();
    }

    /** Builds a dynamic estimate line; labels are deliberately caller-supplied. */
    private BudgetEstimateDraft.EstimateLine estimateLine(
            String label,
            String scopeReference,
            EventCapability capability,
            String amount) {
        return new BudgetEstimateDraft.EstimateLine(
                label,
                scopeReference,
                capability,
                new BigDecimal(amount),
                "Generated from approved UOB scope.",
                "HIGH",
                null,
                null);
    }
}
