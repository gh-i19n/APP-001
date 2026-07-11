package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Applies a planner's edit to a Brief Understanding section and keeps the
 * canonical Event consistent with it: derived audience values are recomputed
 * through the canonical calculator, and edited values that map onto canonical
 * event fields run through {@link EventProjectionService} with the same
 * fill / confirm / conflict semantics as brief ingestion. A value that
 * differs from a non-empty event field never overwrites it silently — it
 * raises a CONFLICTING_INFORMATION open question instead.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ApplyBriefUnderstandingEditService {

    /** Sections whose fields map onto canonical Event fields. */
    private static final Set<String> PROJECTED_SECTIONS =
        Set.of("eventIdentity", "objectives", "audience", "budget");

    private static final String EDIT_SOURCE_SECTION = "Planner edit to the Brief Understanding";

    /** Canonical Event fields with a Brief Understanding counterpart. */
    private static final Map<String, String> EVENT_FIELD_TO_AI_PATH = Map.ofEntries(
        Map.entry("name", "eventIdentity.eventName"),
        Map.entry("corporateClient", "eventIdentity.hostOrganisation"),
        Map.entry("timezone", "eventIdentity.timezone"),
        Map.entry("description", "objectives.primaryObjective"),
        Map.entry("attendeeCount", "audience.onsitePlanningCount"),
        Map.entry("planningBudget", "budget.total"),
        Map.entry("planningCurrency", "budget.currency"),
        Map.entry("venueName", "venueAndSpaces.venueName"),
        Map.entry("venueAddress", "venueAndSpaces.venueAddress")
    );

    private final BriefUnderstandingService briefUnderstandingService;
    private final BriefUnderstandingPort understandingRepository;
    private final EventProjectionService eventProjectionService;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final PlanningIssueAnswerSchemaFactory planningIssueAnswerSchemaFactory;

    @Transactional
    public BriefUnderstandingResponse patchDraftSection(
        UUID planId,
        String sectionKey,
        Map<String, JsonNode> fields
    ) {
        briefUnderstandingService.patchDraftSection(planId, sectionKey, fields);

        if ("audience".equals(sectionKey)) {
            briefUnderstandingService.reconcileAudienceDerivedFields(planId, fields.keySet());
        }

        if (PROJECTED_SECTIONS.contains(sectionKey)) {
            projectEditedSectionOntoEvent(planId, sectionKey, fields.keySet());
        }

        return briefUnderstandingService.get(planId);
    }

    private void projectEditedSectionOntoEvent(
        UUID planId,
        String sectionKey,
        Set<String> editedFields
    ) {
        BriefUnderstanding understanding =
            understandingRepository.findByPlanId(planId).orElse(null);
        if (understanding == null || understanding.getEventId() == null) return;

        Event event = eventRepository.findById(understanding.getEventId()).orElse(null);
        if (event == null || event.isGraphLocked()) return;

        CorporateEventNormalization normalization =
            briefUnderstandingService.deserializeSnapshot(understanding.getDraftJson());
        List<BriefExtractionResult.ExtractedField> fields =
            mappedFieldsFor(sectionKey, editedFields, normalization);
        if (fields.isEmpty()) return;

        EventProjectionService.ProjectionResult projection =
            eventProjectionService.apply(event, fields);
        eventRepository.save(event);

        List<PlanningIssue> newIssues =
            withoutDuplicateOpenIssues(projection.newIssues(), event.getId());
        for (PlanningIssue issue : newIssues) {
            planningIssueAnswerSchemaFactory.applyTo(issue);
            planningIssueRepository.save(issue);
        }
        briefUnderstandingService.appendConflictContradictions(planId, newIssues);
    }

    /**
     * The reverse direction: after the planner edits event details, compare
     * the changed canonical fields against the Brief Understanding facts.
     * A differing brief fact raises the same CONFLICTING_INFORMATION open
     * question as brief ingestion (never silently rewritten); a fact that now
     * agrees with the event settles any lingering open conflict question for
     * that field and cleans the UOB contradiction through the resolution
     * merge.
     */
    @Transactional
    public void reconcileAfterEventDetailsUpdate(
        UUID eventId,
        Set<String> updatedEventFields
    ) {
        if (updatedEventFields == null || updatedEventFields.isEmpty()) return;

        BriefUnderstanding understanding =
            understandingRepository.findByEventId(eventId).orElse(null);
        if (understanding == null) return;

        Event event = eventRepository.findById(eventId).orElse(null);
        if (event == null) return;

        CorporateEventNormalization normalization =
            briefUnderstandingService.deserializeSnapshot(understanding.getDraftJson());
        if (normalization == null) return;

        Map<String, String> uobValuesByEventField = new LinkedHashMap<>();
        List<BriefExtractionResult.ExtractedField> fields = new ArrayList<>();
        for (String eventField : updatedEventFields) {
            String aiPath = EVENT_FIELD_TO_AI_PATH.get(eventField);
            if (aiPath == null) continue;
            String uobValue = normalizationValue(normalization, aiPath);
            if (uobValue == null || uobValue.isBlank()) continue;
            uobValuesByEventField.put(eventField, uobValue);
            fields.add(BriefExtractionResult.ExtractedField.explicitField(
                aiPath, uobValue, BigDecimal.ONE,
                "Event details edit", null
            ));
        }
        if (fields.isEmpty()) return;

        EventProjectionService.ProjectionResult projection =
            eventProjectionService.apply(event, fields);
        eventRepository.save(event);

        List<PlanningIssue> newIssues =
            withoutDuplicateOpenIssues(projection.newIssues(), eventId);
        for (PlanningIssue issue : newIssues) {
            planningIssueAnswerSchemaFactory.applyTo(issue);
            planningIssueRepository.save(issue);
        }
        briefUnderstandingService.appendConflictContradictions(
            understanding.getPlanId(), newIssues);

        Set<String> conflictedFields = projection.newIssues().stream()
            .map(PlanningIssue::getFieldPath)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
        settleAgreedConflicts(eventId, uobValuesByEventField, conflictedFields);
    }

    /**
     * Open conflict questions whose event field and brief fact now hold the
     * same value are settled with that agreed value; the resolution merge
     * then removes the matching UOB contradiction.
     */
    private void settleAgreedConflicts(
        UUID eventId,
        Map<String, String> uobValuesByEventField,
        Set<String> conflictedFields
    ) {
        List<String> agreedFields = uobValuesByEventField.keySet().stream()
            .filter(field -> !conflictedFields.contains(field))
            .toList();
        if (agreedFields.isEmpty()) return;

        List<PlanningIssue> openConflicts = planningIssueRepository
            .findByEventIdAndSourceAndStatusAndFieldPathIn(
                eventId,
                PlanningIssue.PlanningIssueSource.AI_INFERRED,
                PlanningIssue.PlanningIssueStatus.OPEN,
                agreedFields
            ).stream()
            .filter(issue -> issue.getResolutionItemType()
                == ResolutionItemType.CONFLICTING_INFORMATION)
            .toList();
        if (openConflicts.isEmpty()) return;

        Instant now = Instant.now();
        for (PlanningIssue issue : openConflicts) {
            String agreedValue = uobValuesByEventField.get(issue.getFieldPath());
            issue.setAnswerJson("{\"value\":" + jsonValue(agreedValue) + "}");
            issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
            issue.setResolvedBy("system:event-details-update");
            issue.setResolvedAt(now);
            planningIssueRepository.save(issue);
        }
        briefUnderstandingService.applyResolvedClarifications(eventId);
        log.info("Settled {} agreed conflict question(s) for event {} after details update",
            openConflicts.size(), eventId);
    }

    private String jsonValue(String value) {
        if (value == null) return "null";
        if (value.matches("-?\\d+(\\.\\d+)?")) return value;
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }

    /** String form of the Brief Understanding fact behind an AI path. */
    private String normalizationValue(
        CorporateEventNormalization normalization,
        String aiPath
    ) {
        return switch (aiPath) {
            case "eventIdentity.eventName" -> normalization.eventIdentity() != null
                ? normalization.eventIdentity().eventName() : null;
            case "eventIdentity.hostOrganisation" -> normalization.eventIdentity() != null
                ? normalization.eventIdentity().hostOrganisation() : null;
            case "eventIdentity.timezone" -> normalization.eventIdentity() != null
                ? normalization.eventIdentity().timezone() : null;
            case "objectives.primaryObjective" -> normalization.objectives() != null
                ? normalization.objectives().primaryObjective() : null;
            case "audience.onsitePlanningCount" -> normalization.audience() != null
                && normalization.audience().planningAttendance() != null
                ? String.valueOf(normalization.audience().planningAttendance()) : null;
            case "budget.total" -> normalization.budget() != null
                && normalization.budget().total() != null
                ? BigDecimal.valueOf(normalization.budget().total()).toPlainString() : null;
            case "budget.currency" -> normalization.budget() != null
                ? normalization.budget().currency() : null;
            case "venueAndSpaces.venueName" -> normalization.venueAndSpaces() != null
                ? normalization.venueAndSpaces().venueName() : null;
            case "venueAndSpaces.venueAddress" -> normalization.venueAndSpaces() != null
                ? normalization.venueAndSpaces().venueAddress() : null;
            default -> null;
        };
    }

    /**
     * The edited section's values expressed as explicit extraction fields for
     * the projection engine — only fields the planner actually submitted, and
     * only those with a canonical Event mapping.
     */
    private List<BriefExtractionResult.ExtractedField> mappedFieldsFor(
        String sectionKey,
        Set<String> editedFields,
        CorporateEventNormalization normalization
    ) {
        List<BriefExtractionResult.ExtractedField> fields = new ArrayList<>();
        if (normalization == null) return fields;

        switch (sectionKey) {
            case "eventIdentity" -> {
                CorporateEventNormalization.EventIdentity identity = normalization.eventIdentity();
                if (identity == null) break;
                addEdited(fields, editedFields, "eventName",
                    "eventIdentity.eventName", identity.eventName());
                addEdited(fields, editedFields, "hostOrganisation",
                    "eventIdentity.hostOrganisation", identity.hostOrganisation());
                addEdited(fields, editedFields, "timezone",
                    "eventIdentity.timezone", identity.timezone());
            }
            case "objectives" -> {
                CorporateEventNormalization.Objectives objectives = normalization.objectives();
                if (objectives == null) break;
                addEdited(fields, editedFields, "primaryObjective",
                    "objectives.primaryObjective", objectives.primaryObjective());
            }
            case "audience" -> {
                CorporateEventNormalization.Audience audience = normalization.audience();
                if (audience == null) break;
                // attendeeCount mirrors the total on-site headcount. It changes
                // whether the planner edits the flat on-site count OR the segmented
                // breakdown (the breakdown editor sends "breakdown", the flat
                // editor sends "onsitePlanningCount"), so gate on either and
                // project the reconciled on-site total.
                boolean attendanceEdited = editedFields.contains("onsitePlanningCount")
                    || editedFields.contains("breakdown");
                if (attendanceEdited && audience.planningAttendance() != null) {
                    fields.add(BriefExtractionResult.ExtractedField.explicitField(
                        "audience.onsitePlanningCount",
                        String.valueOf(audience.planningAttendance()),
                        BigDecimal.ONE, EDIT_SOURCE_SECTION, null));
                }
            }
            case "budget" -> {
                CorporateEventNormalization.Budget budget = normalization.budget();
                if (budget == null) break;
                addEdited(fields, editedFields, "total",
                    "budget.total",
                    budget.total() != null ? BigDecimal.valueOf(budget.total()).toPlainString() : null);
                addEdited(fields, editedFields, "currency",
                    "budget.currency", budget.currency());
            }
            default -> { }
        }
        return fields;
    }

    private void addEdited(
        List<BriefExtractionResult.ExtractedField> collector,
        Set<String> editedFields,
        String sectionField,
        String aiPath,
        String value
    ) {
        if (!editedFields.contains(sectionField)) return;
        if (value == null || value.isBlank()) return;
        collector.add(BriefExtractionResult.ExtractedField.explicitField(
            aiPath, value, BigDecimal.ONE, EDIT_SOURCE_SECTION, null
        ));
    }

    /**
     * Duplicate suppression matching brief ingestion: an unresolved
     * AI-inferred open question for the same event/field path is not created
     * twice.
     */
    private List<PlanningIssue> withoutDuplicateOpenIssues(
        List<PlanningIssue> candidates,
        UUID eventId
    ) {
        if (candidates == null || candidates.isEmpty()) return List.of();

        Map<String, PlanningIssue> byFieldPath = candidates.stream()
            .filter(issue -> issue.getFieldPath() != null && !issue.getFieldPath().isBlank())
            .collect(Collectors.toMap(
                PlanningIssue::getFieldPath,
                Function.identity(),
                (first, ignored) -> first,
                LinkedHashMap::new
            ));
        if (byFieldPath.isEmpty()) return candidates;

        planningIssueRepository
            .findByEventIdAndSourceAndStatusAndFieldPathIn(
                eventId,
                PlanningIssue.PlanningIssueSource.AI_INFERRED,
                PlanningIssue.PlanningIssueStatus.OPEN,
                byFieldPath.keySet()
            )
            .stream()
            .map(PlanningIssue::getFieldPath)
            .filter(Objects::nonNull)
            .forEach(byFieldPath::remove);

        List<PlanningIssue> result = new ArrayList<>(candidates.stream()
            .filter(issue -> issue.getFieldPath() == null || issue.getFieldPath().isBlank())
            .toList());
        result.addAll(byFieldPath.values());
        return result;
    }
}
