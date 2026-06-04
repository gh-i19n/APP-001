package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaGenerationService {

    private final CorporateEventAIPort aiPort;
    private final CorporateEventPlanRepository planRepository;
    private final CorporateEventNormalizationService normalizationService;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public BigIdea generateBigIdea(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        CorporateEventNormalization norm = normalizationService.getNormalization(planId);
        CorporateEventAIPort.BigIdeaPrompt prompt = buildPrompt(plan, norm);

        BigIdea bigIdea = aiPort.generateBigIdea(prompt);
        if (bigIdea == null) {
            throw new IllegalStateException("AI provider returned no Big Idea. Check configuration.");
        }

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(bigIdea));
        } catch (Exception e) {
            log.warn("Failed to serialise Big Idea for plan {}: {}", planId, e.getMessage());
            throw new IllegalStateException("Failed to store Big Idea.", e);
        }
        planRepository.save(plan);
        return bigIdea;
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
