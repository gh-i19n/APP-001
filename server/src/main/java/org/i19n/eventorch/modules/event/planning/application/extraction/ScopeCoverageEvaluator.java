package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

/**
 * Finds the brief's own answers that the estimate did not act on.
 *
 * <p>Selection has no mandatory service baseline (ADR-019): every service on a
 * plan is there because something in the Understanding put it there. That
 * removed the one thing a floor was good for — catching a service the model
 * simply forgot. This is that safety net, inverted.
 *
 * <p>A floor could only ever <em>add</em> a service, which is why an
 * unconditional venue entry gave a fully virtual event a venue line. This works
 * the other way round: it never proposes anything, it only points out that the
 * brief said something the estimate appears to have ignored — an
 * {@code accommodation} section describing a room block, with nothing
 * accommodation-shaped selected.
 *
 * <p><strong>Advisory, not a gate.</strong> There are legitimate reasons for a
 * populated section to yield no service: the client books their own rooms, the
 * venue includes AV in its hire fee. Blocking on it would train planners to
 * work around it. Unresolved <em>uncatalogued</em> scope blocks acceptance
 * because that is money with nowhere to go; this is a question worth asking.
 *
 * <p>Stateless subsystem component — callers pass the loaded Understanding and
 * the slugs that were selected; it reads nothing itself.
 */
@Component
public class ScopeCoverageEvaluator {

    /**
     * A section of the brief that carries real content, and the services that
     * would normally answer it.
     */
    public record CoverageGap(
        String section,
        String question,
        List<String> expectedServiceSlugs) {
    }

    /** What a populated section means, and which services would answer it. */
    private record Expectation(
        String section,
        String question,
        Predicate<CorporateEventNormalization> populated,
        List<String> expectedServiceSlugs) {
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static boolean hasItems(List<String> values) {
        return values != null && !values.isEmpty();
    }

    /**
     * Whether a section is really populated.
     *
     * <p>Most sections are largely primitive booleans, which default to
     * {@code false} when the AI leaves them alone. A generic "any non-null
     * field" test would therefore report every absent section as present, so
     * each expectation states explicitly what evidence counts as the brief
     * having said something.
     */
    private static final List<Expectation> EXPECTATIONS = List.of(
        new Expectation("venueAndSpaces",
            "The brief describes a venue, but no venue service is on the estimate.",
            n -> n.venueAndSpaces() != null
                && (hasText(n.venueAndSpaces().venueName())
                    || hasItems(n.venueAndSpaces().requiredSpaces())),
            List.of("venue")),

        new Expectation("catering",
            "The brief describes catering, but no catering service is on the estimate.",
            n -> n.catering() != null
                && (hasText(n.catering().style())
                    || hasItems(n.catering().meals())
                    || Boolean.TRUE.equals(n.catering().requiresExternalCaterer())),
            List.of("catering", "private-dining")),

        new Expectation("accommodation",
            "The brief describes accommodation, but no accommodation service is on the estimate.",
            n -> n.accommodation() != null
                && (n.accommodation().roomsRequired() > 0
                    || hasText(n.accommodation().preferredHotel())
                    || Boolean.TRUE.equals(n.accommodation().requiresBlockBooking())),
            List.of("accommodation")),

        new Expectation("transportAndLogistics",
            "The brief describes delegate transport, but no transport service is on the estimate.",
            n -> n.transportAndLogistics() != null
                && (Boolean.TRUE.equals(n.transportAndLogistics().requiresAirportTransfers())
                    || Boolean.TRUE.equals(n.transportAndLogistics().requiresShuttleService())
                    || hasText(n.transportAndLogistics().logisticsNotes())),
            List.of("transport-logistics")),

        new Expectation("avProductionAndTechnology",
            "The brief describes production or technology needs, but no AV or event-technology service is on the estimate.",
            n -> n.avProductionAndTechnology() != null
                && (Boolean.TRUE.equals(n.avProductionAndTechnology().requiresStage())
                    || Boolean.TRUE.equals(n.avProductionAndTechnology().requiresSoundSystem())
                    || Boolean.TRUE.equals(n.avProductionAndTechnology().requiresLighting())
                    || Boolean.TRUE.equals(n.avProductionAndTechnology().requiresProjection())
                    || Boolean.TRUE.equals(n.avProductionAndTechnology().requiresStreaming())
                    || Boolean.TRUE.equals(n.avProductionAndTechnology().requiresRecording())
                    || hasText(n.avProductionAndTechnology().technicalNotes())),
            List.of("av-production", "event-tech", "internal-streaming", "breakout-rooms")),

        new Expectation("registration",
            "The brief describes registration, but no registration service is on the estimate.",
            n -> n.registration() != null
                && (hasText(n.registration().platform())
                    || (n.registration().expectedRegistrations() != null
                        && n.registration().expectedRegistrations() > 0)),
            List.of("registration", "visitor-mgmt", "name-badges")),

        new Expectation("brandingAndSignage",
            "The brief describes branding or signage, but no branding service is on the estimate.",
            n -> n.brandingAndSignage() != null
                && (Boolean.TRUE.equals(n.brandingAndSignage().requiresEventBranding())
                    || Boolean.TRUE.equals(n.brandingAndSignage().requiresWayfinding())
                    || Boolean.TRUE.equals(n.brandingAndSignage().requiresPrintMaterials())
                    || hasItems(n.brandingAndSignage().brandingAssets())),
            List.of("branding-signage", "delegate-packs")),

        new Expectation("communications",
            "The brief describes communications, but no communications service is on the estimate.",
            n -> n.communications() != null
                && (hasText(n.communications().externalStrategy())
                    || hasItems(n.communications().channels())),
            List.of("communications", "photography-videography")),

        new Expectation("sustainability",
            "The brief describes sustainability commitments, but no sustainability service is on the estimate.",
            n -> n.sustainability() != null
                && (Boolean.TRUE.equals(n.sustainability().requiresCarbonReporting())
                    || Boolean.TRUE.equals(n.sustainability().hasSustainabilityPolicy())
                    || hasText(n.sustainability().sustainabilityNotes())),
            List.of("sustainability-reporting")),

        new Expectation("complianceAndGovernance",
            "The brief describes compliance or safety obligations, but no compliance or security service is on the estimate.",
            n -> n.complianceAndGovernance() != null
                && (Boolean.TRUE.equals(n.complianceAndGovernance().requiresInsurance())
                    || Boolean.TRUE.equals(n.complianceAndGovernance().requiresHealthAndSafety())
                    || Boolean.TRUE.equals(n.complianceAndGovernance().requiresRiskAssessment())
                    || Boolean.TRUE.equals(n.complianceAndGovernance().requiresLicensing())),
            List.of("insurance-compliance", "security")),

        new Expectation("programme",
            "The brief describes a programme, but no programme or speaker service is on the estimate.",
            n -> n.programme() != null
                && (hasText(n.programme().format())
                    || hasItems(n.programme().sessions())
                    || hasItems(n.programme().speakers())),
            List.of("event-programme-management", "speaker-management"))
    );

    /**
     * Returns one gap per populated section that no selected service answers.
     *
     * <p>A section counts as answered when <em>any</em> of its expected
     * services was selected — a plan with AV production but no separate event
     * technology platform has not ignored the technology section.
     *
     * @param normalization the confirmed Understanding, may be null
     * @param selectedServiceSlugs catalog slugs on the estimate; a slug that is
     *                             not in the event type's catalog simply never
     *                             matches, which is correct
     */
    public List<CoverageGap> evaluate(
            CorporateEventNormalization normalization,
            Set<String> selectedServiceSlugs) {
        if (normalization == null) {
            return List.of();
        }
        Set<String> selected = selectedServiceSlugs != null ? selectedServiceSlugs : Set.of();
        List<CoverageGap> gaps = new ArrayList<>();
        for (Expectation expectation : EXPECTATIONS) {
            if (!expectation.populated().test(normalization)) {
                continue;
            }
            boolean answered = expectation.expectedServiceSlugs().stream().anyMatch(selected::contains);
            if (!answered) {
                gaps.add(new CoverageGap(
                    expectation.section(),
                    expectation.question(),
                    expectation.expectedServiceSlugs()));
            }
        }
        return List.copyOf(gaps);
    }

    /** The sections this evaluator knows how to check, for documentation and diagnostics. */
    public Map<String, List<String>> coveredSections() {
        Map<String, List<String>> sections = new LinkedHashMap<>();
        for (Expectation expectation : EXPECTATIONS) {
            sections.put(expectation.section(), expectation.expectedServiceSlugs());
        }
        return Map.copyOf(sections);
    }
}
