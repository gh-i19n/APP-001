package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjectivesDraft;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanObjectivesDraftRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ObjectivePrioritiesService {

    private final ApplicationTime applicationTime;

    private final CorporateEventAIPort aiPort;
    private final BriefUnderstandingService briefUnderstandingService;
    private final PlanObjectivesDraftRepository draftRepository;
    private final PlanObjectiveService planObjectiveService;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record DraftDto(
        UUID planId, List<ObjectivePriorityDraft.Item> items, String generatedAt
    ) {}

    /**
     * Fired from the UOB-confirmed listener (its own REQUIRES_NEW transaction,
     * after the confirm transaction has committed). Failures here are logged
     * and swallowed rather than propagated — this is a best-effort background
     * draft, not something the client's confirm request should ever fail on.
     */
    @Transactional
    public void generateDraft(UUID planId) {
        CorporateEventNormalization norm;
        try {
            norm = briefUnderstandingService.confirmedNormalization(planId).orElse(null);
        } catch (IllegalStateException e) {
            log.warn("Skipping objective priorities draft for plan {} ({}).",
                planId, e.getClass().getSimpleName());
            return;
        }
        if (norm == null || norm.objectives() == null) {
            log.warn("Skipping objective priorities draft for plan {}: no confirmed objectives.", planId);
            return;
        }

        CorporateEventNormalization.Objectives objectives = norm.objectives();
        CorporateEventAIPort.ObjectivePrioritiesPrompt prompt = new CorporateEventAIPort.ObjectivePrioritiesPrompt(
            objectives.primaryObjective(),
            objectives.secondaryObjectives(),
            objectives.kpis(),
            objectives.successCriteria()
        );

        ObjectivePriorityDraft generated = aiPort.generateObjectivePriorities(prompt);
        if (generated == null || generated.items() == null || generated.items().isEmpty()) {
            log.warn("AI returned no objective priorities for plan {}.", planId);
            return;
        }

        PlanObjectivesDraft draft = draftRepository.findByPlanId(planId).orElseGet(PlanObjectivesDraft::new);
        draft.setPlanId(planId);
        draft.setItemsJson(serialize(generated));
        draft.setGeneratedAt(applicationTime.now());
        draft.setAppliedBy(null);
        draft.setAppliedAt(null);
        draft.setDismissedAt(null);
        draftRepository.save(draft);
    }

    @Transactional(readOnly = true)
    public Optional<DraftDto> getPendingDraft(UUID planId) {
        return draftRepository.findByPlanId(planId)
            .filter(d -> d.getAppliedAt() == null && d.getDismissedAt() == null)
            .map(d -> new DraftDto(planId, deserialize(d.getItemsJson()).items(), d.getGeneratedAt().toString()));
    }

    @Transactional
    public List<PlanObjectiveService.ObjectiveDto> applyDraft(UUID planId, UUID userId) {
        PlanObjectivesDraft draft = pendingDraftOrThrow(planId);
        List<ObjectivePriorityDraft.Item> items = deserialize(draft.getItemsJson()).items();

        List<PlanObjectiveService.ObjectiveDto> dtos = items.stream()
            .map(item -> new PlanObjectiveService.ObjectiveDto(
                null, 0, item.text(), item.metric(), item.target(),
                item.measurementMethod(), item.priority()
            ))
            .toList();
        List<PlanObjectiveService.ObjectiveDto> saved = planObjectiveService.saveObjectives(planId, dtos);

        draft.setAppliedBy(userId);
        draft.setAppliedAt(applicationTime.now());
        draftRepository.save(draft);
        return saved;
    }

    @Transactional
    public void dismissDraft(UUID planId, UUID userId) {
        PlanObjectivesDraft draft = pendingDraftOrThrow(planId);
        draft.setDismissedAt(applicationTime.now());
        draftRepository.save(draft);
    }

    private PlanObjectivesDraft pendingDraftOrThrow(UUID planId) {
        PlanObjectivesDraft draft = draftRepository.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException("No objective priorities draft for plan: " + planId));
        if (draft.getAppliedAt() != null || draft.getDismissedAt() != null) {
            throw new IllegalStateException("This objective priorities draft is no longer pending.");
        }
        return draft;
    }

    private String serialize(ObjectivePriorityDraft draft) {
        try {
            return objectMapper.writeValueAsString(draft);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize objective priorities draft", e);
        }
    }

    private ObjectivePriorityDraft deserialize(String json) {
        try {
            return objectMapper.readValue(json, ObjectivePriorityDraft.class);
        } catch (Exception e) {
            throw new RuntimeException("Failed to read objective priorities draft", e);
        }
    }
}
