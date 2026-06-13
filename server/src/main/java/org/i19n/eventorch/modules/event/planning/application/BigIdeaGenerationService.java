package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.BriefAnalysisService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaGenerationService {

    private final CorporateEventAIPort aiPort;
    private final CorporateEventPlanRepository planRepository;
    private final BriefAnalysisService briefAnalysisService;
    private final BriefUnderstandingService briefUnderstandingService;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public BigIdea generateBigIdea(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        ensureRegenerationAllowed(getBigIdea(planId));

        CorporateEventNormalization norm = normalizationForBigIdea(planId);
        CorporateEventAIPort.BigIdeaPrompt prompt = buildPrompt(plan, norm);

        BigIdea generated = aiPort.generateBigIdea(prompt);
        if (generated == null) {
            throw new IllegalStateException("AI provider returned no Big Idea. Check configuration.");
        }
        if (generated.bigIdea() == null && generated.businessObjective() == null && generated.theme() == null) {
            throw new IllegalStateException(
                "AI returned an empty Big Idea — all critical fields are null. " +
                "Check that the event brief has sufficient content and the AI provider is responsive.");
        }

        BigIdea bigIdea = new BigIdea(
            "GENERATED",
            1,
            Instant.now().toString(),
            generated.lockedSections(),
            generated.businessObjective(),
            generated.businessContext(),
            generated.strategicPriority(),
            generated.primaryAudience(),
            generated.currentAudienceState(),
            generated.desiredAudienceState(),
            generated.strategicTension(),
            generated.audienceInsight(),
            generated.singleMindedProposition(),
            generated.bigIdea(),
            generated.theme(),
            generated.tagline(),
            generated.keyMessage(),
            generated.rationale(),
            generated.organizationalRelevance(),
            generated.distinctiveness(),
            generated.audienceTransformation(),
            generated.experiencePrinciples(),
            generated.applicationGuide(),
            generated.visualDirection(),
            generated.aiMetadata()
        );

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(bigIdea));
        } catch (Exception e) {
            log.warn("Failed to serialise Big Idea for plan {}: {}", planId, e.getMessage());
            throw new IllegalStateException("Failed to store Big Idea.", e);
        }
        planRepository.save(plan);
        return bigIdea;
    }

    @Transactional
    public BigIdea regenerateSection(UUID planId, String sectionKey) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new IllegalStateException("No Big Idea found for plan: " + planId);
        }
        ensureRegenerationAllowed(existing);

        CorporateEventNormalization norm = normalizationForBigIdea(planId);
        CorporateEventAIPort.BigIdeaPrompt context = buildPrompt(plan, norm);

        String existingJson;
        try {
            existingJson = objectMapper.writeValueAsString(existing);
        } catch (Exception e) {
            log.warn("Failed to serialise existing Big Idea for plan {}: {}", planId, e.getMessage());
            existingJson = null;
        }

        CorporateEventAIPort.BigIdeaSectionPrompt sectionPrompt =
            new CorporateEventAIPort.BigIdeaSectionPrompt(sectionKey, context, existingJson, null);

        BigIdea partial = aiPort.regenerateBigIdeaSection(sectionPrompt);
        if (partial == null) {
            throw new IllegalStateException("AI provider returned no partial Big Idea for section: " + sectionKey);
        }

        BigIdea merged = mergeSection(existing, partial, sectionKey);
        int newVersion = existing.version() != null ? existing.version() + 1 : 2;
        BigIdea updated = new BigIdea(
            merged.status(),
            newVersion,
            merged.generatedAt(),
            merged.lockedSections(),
            merged.businessObjective(),
            merged.businessContext(),
            merged.strategicPriority(),
            merged.primaryAudience(),
            merged.currentAudienceState(),
            merged.desiredAudienceState(),
            merged.strategicTension(),
            merged.audienceInsight(),
            merged.singleMindedProposition(),
            merged.bigIdea(),
            merged.theme(),
            merged.tagline(),
            merged.keyMessage(),
            merged.rationale(),
            merged.organizationalRelevance(),
            merged.distinctiveness(),
            merged.audienceTransformation(),
            merged.experiencePrinciples(),
            merged.applicationGuide(),
            merged.visualDirection(),
            merged.aiMetadata()
        );

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(updated));
        } catch (Exception e) {
            log.warn("Failed to serialise updated Big Idea for plan {}: {}", planId, e.getMessage());
            throw new IllegalStateException("Failed to store updated Big Idea.", e);
        }
        planRepository.save(plan);
        return updated;
    }

    private void ensureRegenerationAllowed(BigIdea bigIdea) {
        if (bigIdea != null && "APPROVED".equals(bigIdea.status())) {
            throw new IllegalStateException("Approved Big Idea blueprints cannot be regenerated.");
        }
    }

    private BigIdea mergeSection(BigIdea existing, BigIdea partial, String sectionKey) {
        return switch (sectionKey) {
            case "strategic-foundation" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                partial.strategicTension(), partial.audienceInsight(), partial.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "big-idea" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                partial.bigIdea(), partial.theme(), partial.tagline(), partial.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "rationale" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                partial.rationale(), partial.organizationalRelevance(), partial.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "audience" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                partial.primaryAudience(), partial.currentAudienceState(), partial.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                partial.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "experience-principles" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), partial.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "application-guide" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                partial.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "visual-direction" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), partial.visualDirection(), existing.aiMetadata()
            );
            default -> throw new IllegalArgumentException("Unknown section key: " + sectionKey);
        };
    }

    public BigIdea getBigIdea(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        if (plan.getBigIdeaJson() == null || plan.getBigIdeaJson().isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(plan.getBigIdeaJson(), BigIdea.class);
        } catch (Exception e) {
            log.warn("Failed to deserialise Big Idea for plan {}: {}", planId, e.getMessage());
            return null;
        }
    }

    @Transactional
    public BigIdea approveBigIdea(UUID planId) {
        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new NoSuchElementException("No Big Idea found for plan: " + planId);
        }
        BigIdea approved = new BigIdea(
            "APPROVED", existing.version(), existing.generatedAt(), existing.lockedSections(),
            existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
            existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
            existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
            existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
            existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
            existing.audienceTransformation(), existing.experiencePrinciples(),
            existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
        );
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(approved));
            planRepository.save(plan);
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist Big Idea approval", e);
        }
        return approved;
    }

    private CorporateEventNormalization normalizationForBigIdea(UUID planId) {
        return briefUnderstandingService.confirmedNormalization(planId)
            .orElseGet(() -> briefAnalysisService.getNormalization(planId));
    }

    @Transactional
    public BigIdea updateStatus(UUID planId, String newStatus) {
        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new NoSuchElementException("No Big Idea found for plan: " + planId);
        }
        BigIdea updated = new BigIdea(
            newStatus, existing.version(), existing.generatedAt(), existing.lockedSections(),
            existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
            existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
            existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
            existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
            existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
            existing.audienceTransformation(), existing.experiencePrinciples(),
            existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
        );
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(updated));
            planRepository.save(plan);
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist Big Idea status update", e);
        }
        return updated;
    }

    private CorporateEventAIPort.BigIdeaPrompt buildPrompt(
            CorporateEventPlan plan, CorporateEventNormalization norm) {
        String eventName = null;
        String hostOrg = null;
        String primaryObjective = null;
        List<String> secondaryObjectives = List.of();
        String successCriteria = null;
        String audienceProfile = null;
        Integer expectedAttendance = null;
        String demographics = null;
        String venueName = null;
        String venueCity = null;
        String venueCountry = null;
        Double budgetTotal = null;
        String budgetCurrency = null;
        String budgetNotes = null;
        String programmeFormat = null;
        String agendaSummary = null;
        List<String> sessions = List.of();

        if (norm != null) {
            if (norm.eventIdentity() != null) {
                eventName = norm.eventIdentity().eventName();
                hostOrg = norm.eventIdentity().hostOrganisation();
            }
            if (norm.objectives() != null) {
                primaryObjective = norm.objectives().primaryObjective();
                secondaryObjectives = norm.objectives().secondaryObjectives() != null
                    ? norm.objectives().secondaryObjectives() : List.of();
                successCriteria = norm.objectives().successCriteria();
            }
            if (norm.audience() != null) {
                audienceProfile = norm.audience().audienceProfile();
                expectedAttendance = norm.audience().expectedAttendance();
                demographics = norm.audience().demographics();
            }
            if (norm.venueAndSpaces() != null) {
                venueName = norm.venueAndSpaces().venueName();
                venueCity = norm.venueAndSpaces().city();
                venueCountry = norm.venueAndSpaces().country();
            }
            if (norm.budget() != null) {
                budgetTotal = norm.budget().total();
                budgetCurrency = norm.budget().currency();
                budgetNotes = norm.budget().notes();
            }
            if (norm.programme() != null) {
                programmeFormat = norm.programme().format();
                agendaSummary = norm.programme().agendaSummary();
                sessions = norm.programme().sessions() != null
                    ? norm.programme().sessions() : List.of();
            }
        }

        if (eventName == null) eventName = plan.getEventName();
        String subtype = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;

        return new CorporateEventAIPort.BigIdeaPrompt(
            eventName, hostOrg, subtype,
            primaryObjective, secondaryObjectives, successCriteria,
            audienceProfile, expectedAttendance, demographics,
            venueName, venueCity, venueCountry,
            budgetTotal, budgetCurrency, budgetNotes,
            programmeFormat, agendaSummary, sessions
        );
    }
}
