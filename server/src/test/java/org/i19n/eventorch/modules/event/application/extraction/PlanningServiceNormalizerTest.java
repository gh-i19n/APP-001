package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.PlanningServiceNormalizer;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlanningServiceNormalizerTest {

    private final PlanningServiceNormalizer normalizer = new PlanningServiceNormalizer();

    @Test
    void normalizesLegacyServicesIntoStructuredCapabilityObjects() {
        PlanningPlanGeneration plan = plan(
                List.of(
                        legacyService("Venue", "VENUE", List.of()),
                        legacyService("Catering", "CATERING", List.of("Venue"))),
                List.of(new PlanningPlanGeneration.DependencyDef(
                        "Venue", "Catering", "FS", "HIGH", "Catering depends on the venue")));

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        assertThat(normalized.effectiveServices()).hasSize(2);

        PlanningPlanGeneration.ServiceDef venue = normalized.effectiveServices().getFirst();
        PlanningPlanGeneration.ServiceDef catering = normalized.effectiveServices().get(1);
        assertThat(venue.id()).isEqualTo("service-venue");
        assertThat(venue.category()).isEqualTo("VENUE_AND_SPACE");
        assertThat(venue.provider().providerKnown()).isFalse();
        assertThat(venue.provider().providerType()).isEqualTo("UNKNOWN");
        assertThat(venue.provider().contractStatus()).isEqualTo("UNKNOWN");
        assertThat(venue.requirements()).isNotEmpty();
        assertThat(venue.deliverables()).isNotEmpty();
        assertThat(venue.readiness().planning()).isEqualTo("PARTIALLY_READY");

        assertThat(catering.id()).isEqualTo("service-catering");
        assertThat(catering.category()).isEqualTo("CATERING_AND_HOSPITALITY");
        assertThat(catering.serviceDependencies().dependsOn())
                .singleElement()
                .extracting(PlanningPlanGeneration.ServiceDependencyRefDef::serviceId)
                .isEqualTo("service-venue");

        assertThat(normalized.dependencies()).singleElement().satisfies(edge -> {
            assertThat(edge.fromType()).isEqualTo("SERVICE");
            assertThat(edge.fromId()).isEqualTo("service-venue");
            assertThat(edge.toType()).isEqualTo("SERVICE");
            assertThat(edge.toId()).isEqualTo("service-catering");
        });
        assertThat(normalized.validationWarnings()).isEmpty();
    }

    @Test
    void downgradesSignedProviderStatusWithoutSourceEvidence() {
        PlanningPlanGeneration.ServiceDef service = new PlanningPlanGeneration.ServiceDef(
                null,
                "AV Production",
                "AV_PRODUCTION",
                "REQUIRED",
                "HIGH",
                "PLANNING",
                "HYBRID",
                "Audio visual production",
                new PlanningPlanGeneration.ServiceSourceDef(
                        true, "Services", "AV supplier needed", 0.9, false, null, false),
                null,
                new PlanningPlanGeneration.ServiceProviderDef(
                        true, "Bright AV", "EXTERNAL_SUPPLIER", "SIGNED", null, null, false),
                null,
                List.of(),
                List.of(),
                null,
                null,
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                null,
                null,
                null,
                List.of(),
                null,
                "AV Manager");

        PlanningPlanGeneration normalized = normalizer.normalize(plan(List.of(service), List.of()));

        PlanningPlanGeneration.ServiceDef normalizedService = normalized.effectiveServices().getFirst();
        assertThat(normalizedService.provider().contractStatus()).isEqualTo("NEEDS_REVIEW");
        assertThat(normalized.validationWarnings())
                .contains("AV Production claimed SIGNED provider status without source evidence.");
    }

    @Test
    void dropsDependenciesWithUnresolvedServiceEndpoints() {
        PlanningPlanGeneration plan = plan(
                List.of(legacyService("Venue", "VENUE", List.of("Unknown Service"))),
                List.of(new PlanningPlanGeneration.DependencyDef(
                        "Unknown Service", "Venue", "FS", "HIGH", "Unknown source")));

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        assertThat(normalized.effectiveServices().getFirst().serviceDependencies().dependsOn()).isEmpty();
        assertThat(normalized.dependencies()).isEmpty();
        assertThat(normalized.validationWarnings())
                .contains(
                        "Venue references unknown dependency service: Unknown Service",
                        "Dropped dependency with unresolved endpoint: Unknown Service -> Venue");
    }

    @Test
    void marksInferredServicesWithNeedsHumanReview() {
        PlanningPlanGeneration.ServiceDef service = new PlanningPlanGeneration.ServiceDef(
                null, "Security", "SECURITY_AND_ACCESS_CONTROL", "REQUIRED", "LOW",
                "PLANNING", "HYBRID", "Security access control",
                null, null, null, null, List.of(), List.of(), null, null,
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                null, null, null, List.of(), null, null);

        PlanningPlanGeneration normalized = normalizer.normalize(plan(List.of(service), List.of()));

        PlanningPlanGeneration.ServiceDef normalizedService = normalized.effectiveServices().getFirst();
        assertThat(normalizedService.source()).isNotNull();
        assertThat(normalizedService.source().isInferred()).isTrue();
        assertThat(normalizedService.source().needsHumanReview()).isTrue();
        assertThat(normalizedService.source().inferenceReason()).isNotBlank();
    }

    @Test
    void generatesStableSlugIdsForServices() {
        PlanningPlanGeneration plan = plan(
                List.of(
                        legacyService("Venue & Space Planning", "VENUE_AND_SPACE", List.of()),
                        legacyService("Catering & Hospitality", "CATERING_AND_HOSPITALITY", List.of()),
                        legacyService("AV Production", "AV_AND_PRODUCTION", List.of())),
                List.of());

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        assertThat(normalized.effectiveServices())
                .extracting(PlanningPlanGeneration.ServiceDef::id)
                .containsExactly("service-venue-space-planning", "service-catering-hospitality",
                        "service-av-production");
    }

    @Test
    void mapsLegacyCategoryNames() {
        PlanningPlanGeneration plan = plan(
                List.of(
                        legacyService("Venue", "VENUE", List.of()),
                        legacyService("Catering", "CATERING", List.of()),
                        legacyService("AV", "AV", List.of())),
                List.of());

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        assertThat(normalized.effectiveServices())
                .extracting(PlanningPlanGeneration.ServiceDef::category)
                .containsExactly("VENUE_AND_SPACE", "CATERING_AND_HOSPITALITY", "AV_AND_PRODUCTION");
    }

    @Test
    void providesDefaultRequirementsAndDeliverables() {
        PlanningPlanGeneration plan = plan(
                List.of(legacyService("Venue", "VENUE_AND_SPACE", List.of())),
                List.of());

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        PlanningPlanGeneration.ServiceDef service = normalized.effectiveServices().getFirst();
        assertThat(service.requirements()).isNotEmpty();
        assertThat(service.deliverables()).isNotEmpty();
    }

    @Test
    void preservesExplicitProviderDetails() {
        PlanningPlanGeneration.ServiceDef service = new PlanningPlanGeneration.ServiceDef(
                null, "Catering", "CATERING_AND_HOSPITALITY", "REQUIRED", "HIGH",
                "PLANNING", "EVENT_DAY", "Catering service",
                new PlanningPlanGeneration.ServiceSourceDef(true, "Brief", "Catering by InterContinental", 0.95, false,
                        null, false),
                null,
                new PlanningPlanGeneration.ServiceProviderDef(true, "InterContinental F&B", "VENUE_IN_HOUSE", "UNKNOWN",
                        "Jane", "jane@hotel.com", false),
                null, List.of(), List.of(), null, null, List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), null, null, null, List.of(), null, null);

        PlanningPlanGeneration normalized = normalizer.normalize(plan(List.of(service), List.of()));

        PlanningPlanGeneration.ServiceDef normalizedService = normalized.effectiveServices().getFirst();
        assertThat(normalizedService.provider().providerName()).isEqualTo("InterContinental F&B");
        assertThat(normalizedService.provider().providerType()).isEqualTo("VENUE_IN_HOUSE");
        assertThat(normalizedService.provider().contractStatus()).isEqualTo("UNKNOWN");
        assertThat(normalizedService.provider().contactName()).isEqualTo("Jane");
    }

    @Test
    void assignsDefaultLifecycleAndReadiness() {
        PlanningPlanGeneration plan = plan(
                List.of(legacyService("Venue", "VENUE_AND_SPACE", List.of())),
                List.of());

        PlanningPlanGeneration normalized = normalizer.normalize(plan);

        PlanningPlanGeneration.ServiceDef service = normalized.effectiveServices().getFirst();
        assertThat(service.lifecycle()).isNotNull();
        assertThat(service.lifecycle().currentPhase()).isEqualTo("PLANNING");
        assertThat(service.lifecycle().currentStatus()).isEqualTo("REQUIRED");
        assertThat(service.readiness()).isNotNull();
        assertThat(service.readiness().planning()).isEqualTo("PARTIALLY_READY");
        assertThat(service.readiness().coordination()).isEqualTo("NOT_READY");
        assertThat(service.readiness().execution()).isEqualTo("NOT_READY");
    }

    @Test
    void acceptsEmptyPlanWithNoServices() {
        PlanningPlanGeneration empty = plan(List.of(), List.of());
        PlanningPlanGeneration normalized = normalizer.normalize(empty);
        assertThat(normalized.effectiveServices()).isEmpty();
        assertThat(normalized.dependencies()).isEmpty();
        assertThat(normalized.validationWarnings()).isEmpty();
    }

    private PlanningPlanGeneration.ServiceDef legacyService(
            String name,
            String category,
            List<String> dependencies) {
        return new PlanningPlanGeneration.ServiceDef(
                name,
                category,
                "REQUIRED",
                "PLANNING",
                "HYBRID",
                name + " service",
                dependencies,
                null,
                name + " Owner");
    }

    private PlanningPlanGeneration plan(
            List<PlanningPlanGeneration.ServiceDef> services,
            List<PlanningPlanGeneration.DependencyDef> dependencies) {
        return new PlanningPlanGeneration(
                "Executive summary",
                List.of("Deliver a corporate event"),
                "Corporate attendees",
                List.of(),
                List.of(),
                services,
                services,
                null,
                null,
                List.of(),
                dependencies,
                List.of(),
                null,
                null,
                List.of(),
                List.of(),
                null,
                List.of());
    }
}
