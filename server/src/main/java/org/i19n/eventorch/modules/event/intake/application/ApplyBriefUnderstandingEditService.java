package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.DietaryAccommodationText;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Applies a planner's edit to a Brief Understanding section and keeps the
 * canonical Event consistent with it: derived audience values are recomputed
 * through the canonical calculator, and edited values that map onto canonical
 * event fields are projected onto the Event through {@link EventProjectionService}
 * in {@code AUTHORITATIVE} mode. The Brief Understanding is the single source of
 * truth for brief-derived fields, so the mapped event field is overwritten to
 * match — the data flows one way (brief → UOB → event) and a planner edit never
 * raises a form-vs-UOB contradiction.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ApplyBriefUnderstandingEditService {

    /** Sections whose fields map onto canonical Event fields. */
    private static final Set<String> PROJECTED_SECTIONS =
        Set.of("eventIdentity", "objectives", "audience", "budget");

    private static final String EDIT_SOURCE_SECTION = "Planner edit to the Brief Understanding";

    /** Still-open statuses a direct UOB edit can settle. */
    private static final Set<PlanningIssue.PlanningIssueStatus> UNRESOLVED_STATUSES = Set.of(
        PlanningIssue.PlanningIssueStatus.OPEN,
        PlanningIssue.PlanningIssueStatus.REOPENED,
        PlanningIssue.PlanningIssueStatus.ESCALATED
    );

    private final BriefUnderstandingService briefUnderstandingService;
    private final BriefUnderstandingPort understandingRepository;
    private final EventProjectionService eventProjectionService;
    private final EventRepository eventRepository;
    private final PlanningIssuePort planningIssuePort;
    private final PlanningIssueResolutionService planningIssueResolutionService;

    /**
     * Whether a Brief Understanding owns the given event. When true, the event
     * form treats brief-derived fields as read-only projections of the UOB.
     */
    @Transactional(readOnly = true)
    public boolean hasUnderstanding(UUID eventId) {
        return understandingRepository.findByEventId(eventId).isPresent();
    }

    @Transactional
    public BriefUnderstandingResponse patchDraftSection(
        UUID planId,
        String sectionKey,
        Map<String, JsonNode> fields
    ) {
        validateDietaryAccommodation(sectionKey, fields);
        // The concept is a controlled baseline once the client approves it —
        // editing it in place would silently change what they signed off on.
        // A planner must explicitly reopen the concept for amendment first.
        understandingRepository.findByPlanId(planId)
            .map(BriefUnderstanding::getEventId)
            .flatMap(eventRepository::findById)
            .filter(Event::isConceptLocked)
            .ifPresent(event -> {
                throw new IllegalStateException(
                    "The concept is client-approved and locked. Reopen it for amendment to make changes.");
            });

        briefUnderstandingService.patchDraftSection(planId, sectionKey, fields);

        if ("audience".equals(sectionKey)) {
            briefUnderstandingService.reconcileAudienceDerivedFields(planId, fields.keySet());
        }

        if (PROJECTED_SECTIONS.contains(sectionKey)) {
            projectEditedSectionOntoEvent(planId, sectionKey, fields.keySet());
        }

        return briefUnderstandingService.get(planId);
    }

    private void validateDietaryAccommodation(String sectionKey, Map<String, JsonNode> fields) {
        if (!"accessibilityAndInclusion".equals(sectionKey)
                || !fields.containsKey("dietaryAccommodation")) return;

        JsonNode detail = fields.get("dietaryAccommodation");
        if (detail == null || detail.isNull()) return;
        if (!detail.isString() || detail.asString().isBlank()
                || DietaryAccommodationText.needsClarification(detail.asString())) {
            throw new IllegalArgumentException(
                "Describe the dietary needs, or leave the field empty if the brief gives no details.");
        }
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

        // The planner's UOB edit is the source of truth: project it onto the
        // downstream event field authoritatively, overwriting rather than
        // raising a form-vs-UOB contradiction.
        EventProjectionService.ProjectionResult result = eventProjectionService.apply(
            event, fields, EventProjectionService.ProjectionMode.AUTHORITATIVE);
        eventRepository.save(event);

        resolveStaleFieldConflicts(understanding.getEventId(), result.appliedFields(), fields);
    }

    /**
     * A direct UOB edit that overwrites a canonical event field also answers
     * any brief-drift conflict still open on that same field — without this,
     * the conflict's decision card goes stale: both of its choices end up
     * reading the field's new (already-applied) value, and neither button
     * can restore the value the conflict actually asked about.
     */
    private void resolveStaleFieldConflicts(
        UUID eventId,
        List<String> appliedEventFields,
        List<BriefExtractionResult.ExtractedField> editedFields
    ) {
        if (appliedEventFields.isEmpty()) return;

        Map<String, String> valueByEventField = new HashMap<>();
        for (BriefExtractionResult.ExtractedField field : editedFields) {
            String eventField = eventProjectionService.normalizeFieldPath(field.fieldPath());
            if (eventField != null) {
                valueByEventField.put(eventField, field.value());
            }
        }

        for (String eventField : appliedEventFields) {
            String newValue = valueByEventField.get(eventField);
            if (newValue == null) continue;

            List<PlanningIssue> staleConflicts = planningIssuePort
                .findByEventIdAndSourceAndResolutionItemTypeAndFieldPathAndStatusIn(
                    eventId,
                    PlanningIssue.PlanningIssueSource.AI_INFERRED,
                    ResolutionItemType.CONFLICTING_INFORMATION,
                    eventField,
                    UNRESOLVED_STATUSES);
            for (PlanningIssue issue : staleConflicts) {
                planningIssueResolutionService.resolveIssue(
                    eventId, issue.getId(), Map.of("value", newValue), null);
                log.debug(
                    "Auto-resolved stale brief-drift conflict {} on field {} after a direct UOB edit",
                    issue.getId(), eventField);
            }
        }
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
}
