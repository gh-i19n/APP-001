package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefTimezoneInference;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingVersionPort;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.event.UnderstandingConfirmedEvent;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.modules.event.planning.application.extraction.EventTypeClassifier;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BriefUnderstandingService {

    private final BriefUnderstandingPort understandingRepository;
    private final org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore attempts;
    private final BriefUnderstandingVersionPort versionRepository;
    private final BriefUnderstandingAnswerMergeService answerMergeService;
    private final BriefTimezoneInference timezoneInference;
    private final ApplicationEventPublisher events;
    private final ConceptBaselineService conceptBaselineService;
    private final EventTypeClassifier eventTypeClassifier;
    private final EventCollaborationPort eventPort;
    private final EventProjectionService eventProjectionService;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public BriefUnderstandingResponse createOrReplaceDraft(
            UUID planId,
            UUID eventId,
            UUID sourceDocumentId,
            CorporateEventNormalization normalization,
            UUID userId,
            boolean firstIngest) {
        conceptBaselineService.requireEditableEvent(eventId);
        BriefUnderstanding understanding = understandingRepository.findByPlanId(planId)
                .orElseGet(BriefUnderstanding::new);

        if (understanding.getId() == null) {
            understanding.setPlanId(planId);
            understanding.setEventId(eventId);
            understanding.setCreatedBy(userId);
        }

        understanding.setCurrentDocumentId(sourceDocumentId);
        understanding.setDraftJson(serialize(normalization));
        understanding.setStatus(BriefUnderstandingStatus.DRAFT);
        understanding.setConfirmedBy(null);
        understanding.setConfirmedAt(null);
        // A re-uploaded brief is a fresh document — planner chapter review
        // must start over rather than carry stale confirmations forward.
        understanding.setConfirmedChaptersJson(null);

        if (firstIngest) {
            stampEventType(eventId, normalization);
        }

        return response(understandingRepository.saveUnderstanding(understanding));
    }

    /**
     * Records whether this is a corporate or a social event, from what the brief
     * says it is.
     *
     * <p>Generating the Understanding is the one moment the answer is actually
     * known: before it, nobody has read the brief, and the event form's picker
     * was a guess made at creation time. Because the type selects which catalog
     * the event plans against, that guess could silently plan an event against
     * the wrong vocabulary — so the field is derived here and shown read-only
     * afterwards.
     *
     * <p>Runs only when the first brief seeds the event. Later brief versions
     * update shared event details, but do not silently switch the event's
     * structural catalog type.
     */
    private void stampEventType(UUID eventId, CorporateEventNormalization normalization) {
        if (eventId == null || normalization == null || normalization.eventIdentity() == null) {
            return;
        }
        EventType derived = eventTypeClassifier.classify(normalization.eventIdentity().eventType());
        eventPort.findEventById(eventId)
            .filter(event -> event.getEventType() != derived)
            .ifPresent(event -> {
                event.setEventType(derived);
                eventPort.saveEvent(event);
            });
    }

    /** Marks a contradiction as brief-version drift (new brief vs current UOB). */
    private static final String BRIEF_DRIFT_PREFIX = "brief.";
    /** Legacy marker from an older form-vs-UOB conflict flow; filtered on read. */
    private static final String LEGACY_FORM_PREFIX = "eventForm.";

    /**
     * Appends unresolved extraction contradictions to the current Understanding.
     * Direct Event detail edits now update matching structured fields instead of
     * creating a parallel Event-vs-Understanding conflict.
     */
    @Transactional
    public BriefUnderstandingResponse appendConflictContradictions(
            UUID planId,
            List<PlanningIssue> issues) {
        conceptBaselineService.requireEditablePlan(planId);
        List<PlanningIssue> conflicts = issues == null
                ? List.of()
                : issues.stream()
                        .filter(issue -> issue.getResolutionItemType() == ResolutionItemType.CONFLICTING_INFORMATION)
                        .filter(issue -> issue.getQuestion() != null && !issue.getQuestion().isBlank())
                        .toList();
        if (conflicts.isEmpty()) {
            return get(planId);
        }

        BriefUnderstanding understanding = requireUnderstanding(planId);
        ObjectNode root;
        try {
            root = (ObjectNode) objectMapper.readTree(understanding.getDraftJson());
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to read the Understanding of the Brief.", exception);
        }

        JsonNode contradictionsNode = root.get("contradictions");
        ArrayNode contradictions;
        if (contradictionsNode != null && contradictionsNode.isArray()) {
            contradictions = (ArrayNode) contradictionsNode;
        } else {
            contradictions = objectMapper.createArrayNode();
            root.set("contradictions", contradictions);
        }

        for (PlanningIssue issue : conflicts) {
            if (hasContradictionResolution(contradictions, issue.getQuestion())) {
                continue;
            }
            ObjectNode contradiction = objectMapper.createObjectNode();
            if (issue.getFieldPath() != null && !issue.getFieldPath().isBlank()) {
                contradiction.put("field1", issue.getFieldPath());
                contradiction.put("field2", BRIEF_DRIFT_PREFIX + issue.getFieldPath());
            }
            contradiction.put("resolution", issue.getQuestion());
            contradictions.add(contradiction);
        }

        try {
            understanding.setDraftJson(objectMapper.writeValueAsString(root));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to store the Understanding of the Brief.", exception);
        }

        return response(understandingRepository.saveUnderstanding(understanding));
    }

    @Transactional(readOnly = true)
    public BriefUnderstandingResponse get(UUID planId) {
        return understandingRepository.findByPlanId(planId)
                .map(this::response)
                .orElse(null);
    }

    @Transactional
    public BriefUnderstandingResponse applyResolvedClarifications(UUID eventId) {
        conceptBaselineService.requireEditableEvent(eventId);
        BriefUnderstanding understanding = understandingRepository.findByEventId(eventId)
                .orElse(null);
        if (understanding == null) {
            return null;
        }

        CorporateEventNormalization current = deserialize(understanding.getDraftJson());
        CorporateEventNormalization merged = answerMergeService.mergeResolvedAnswers(eventId, current);
        understanding.setDraftJson(serialize(merged));
        if (understanding.getStatus() == BriefUnderstandingStatus.CONFIRMED) {
            understanding.setStatus(resolveStatusAfterEdit(understanding));
        }
        BriefUnderstanding saved = understandingRepository.saveUnderstanding(understanding);
        synchronizeEventFromUnderstanding(saved);
        return response(saved);
    }

    @Transactional
    public BriefUnderstandingResponse confirm(UUID planId, UUID userId) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (!org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.reviewable(
                deserialize(understanding.getDraftJson()))) {
            throw new IllegalStateException("This brief has no reliable analysis. Reprocess its saved source before confirming it.");
        }
        ensureReviewItemsHandled(understanding);

        if (understanding.getStatus() == BriefUnderstandingStatus.CONFIRMED) {
            return response(understanding);
        }

        CorporateEventNormalization normalization = deserialize(understanding.getDraftJson());
        CorporateEventNormalization merged = answerMergeService.mergeResolvedAnswers(
                understanding.getEventId(),
                normalization);

        understanding.setDraftJson(serialize(merged));
        Instant confirmedAt = Instant.now();
        int versionNumber = understanding.getLatestVersionNumber() + 1;

        BriefUnderstandingVersion version = new BriefUnderstandingVersion();
        version.setUnderstandingId(understanding.getId());
        version.setSourceDocumentId(understanding.getCurrentDocumentId());
        version.setVersionNumber(versionNumber);
        version.setSnapshotJson(serialize(merged));
        version.setConfirmedBy(userId);
        version.setConfirmedAt(confirmedAt);
        versionRepository.saveVersion(version);

        understanding.setStatus(BriefUnderstandingStatus.CONFIRMED);
        understanding.setLatestVersionNumber(versionNumber);
        understanding.setLatestConfirmedVersionId(version.getId());
        understanding.setConfirmedBy(userId);
        understanding.setConfirmedAt(confirmedAt);

        BriefUnderstanding saved = understandingRepository.saveUnderstanding(understanding);
        synchronizeEventFromUnderstanding(saved);
        BriefUnderstandingResponse result = response(saved);
        events.publishEvent(new UnderstandingConfirmedEvent(planId));
        return result;
    }

    @Transactional
    public BriefUnderstandingResponse markUnderReview(UUID planId) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        understanding.setStatus(BriefUnderstandingStatus.UNDER_REVIEW);
        return response(understandingRepository.saveUnderstanding(understanding));
    }

    @Transactional
    public BriefUnderstandingResponse markChangesRequested(UUID planId) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        understanding.setStatus(BriefUnderstandingStatus.CHANGES_REQUESTED);
        return response(understandingRepository.saveUnderstanding(understanding));
    }

    @Transactional
    public BriefUnderstandingResponse confirmReviewedSnapshot(
            UUID planId,
            String snapshotJson,
            UUID userId) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (!understanding.getDraftJson().equals(snapshotJson)) {
            throw new IllegalStateException(
                    "The brief understanding changed after this review was sent. Send the latest version for review.");
        }
        return confirm(planId, userId);
    }

    private boolean hasContradictionResolution(
            ArrayNode contradictions,
            String resolution) {
        for (JsonNode item : contradictions) {
            JsonNode existing = item.get("resolution");
            if (existing != null && resolution.equals(existing.asString())) {
                return true;
            }
        }
        return false;
    }

    /**
     * Dismisses an intra-document contradiction — the AI's own draft
     * disagreeing with itself (e.g. two sections implying different event
     * durations), as opposed to a brief-drift contradiction (a re-uploaded
     * brief disagreeing with the already-confirmed UOB, marked by a
     * {@code field2} starting with {@link #BRIEF_DRIFT_PREFIX}). Brief-drift
     * contradictions have a backing {@code PlanningIssue} and are resolved
     * through Open Questions instead; this method rejects them so that path
     * stays the single source of truth for that kind.
     *
     * <p>Matched by full field equality rather than an index, since the
     * planner-facing list is a filtered display view
     * ({@link #deserializeForDisplay}) whose positions can differ from the
     * raw stored array. Removing at most one matching entry is idempotent —
     * dismissing an already-removed contradiction is a harmless no-op.
     */
    @Transactional
    public BriefUnderstandingResponse dismissContradiction(
            UUID planId,
            CorporateEventNormalization.ContradictionItem target) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);

        if (target.field2() != null && target.field2().startsWith(BRIEF_DRIFT_PREFIX)) {
            throw new IllegalArgumentException(
                    "This contradiction reflects a brief change and is resolved from Open Questions.");
        }

        ObjectNode root;
        try {
            root = (ObjectNode) objectMapper.readTree(understanding.getDraftJson());
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to read the Understanding of the Brief.", exception);
        }

        JsonNode contradictionsNode = root.get("contradictions");
        if (contradictionsNode instanceof ArrayNode contradictions) {
            ArrayNode retained = objectMapper.createArrayNode();
            boolean removed = false;
            for (JsonNode item : contradictions) {
                if (!removed && matchesContradiction(item, target)) {
                    removed = true;
                    continue;
                }
                retained.add(item);
            }
            root.set("contradictions", retained);
        }

        try {
            understanding.setDraftJson(objectMapper.writeValueAsString(root));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to store the Understanding of the Brief.", exception);
        }
        return response(understandingRepository.saveUnderstanding(understanding));
    }

    private boolean matchesContradiction(
            JsonNode item,
            CorporateEventNormalization.ContradictionItem target) {
        return Objects.equals(textOrNull(item.get("field1")), target.field1())
                && Objects.equals(textOrNull(item.get("value1")), target.value1())
                && Objects.equals(textOrNull(item.get("field2")), target.field2())
                && Objects.equals(textOrNull(item.get("value2")), target.value2())
                && Objects.equals(textOrNull(item.get("resolution")), target.resolution());
    }

    /** Applies the review note's proposed canonical value and records the planner's approval. */
    @Transactional
    public BriefUnderstandingResponse acknowledgeAssumption(
            UUID planId,
            CorporateEventNormalization.AssumptionItem target) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);

        ObjectNode root;
        try {
            root = (ObjectNode) objectMapper.readTree(understanding.getDraftJson());
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to read the Understanding of the Brief.", exception);
        }

        JsonNode assumptionsNode = root.get("assumptions");
        boolean found = false;
        if (assumptionsNode instanceof ArrayNode assumptions) {
            for (JsonNode item : assumptions) {
                if (item instanceof ObjectNode assumptionNode
                        && Objects.equals(textOrNull(assumptionNode.get("assumption")), target.assumption())
                        && Objects.equals(textOrNull(assumptionNode.get("basis")), target.basis())) {
                    applyAssumptionProposal(root, assumptionNode);
                    assumptionNode.put("needsReview", false);
                    reopenEditedChapter(understanding, textOrNull(assumptionNode.get("fieldPath")));
                    found = true;
                    break;
                }
            }
        }
        if (!found) {
            throw new NoSuchElementException("This review note has changed. Refresh the Brief and try again.");
        }

        try {
            understanding.setDraftJson(objectMapper.writeValueAsString(root));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to store the Understanding of the Brief.", exception);
        }
        understanding.setStatus(resolveStatusAfterEdit(understanding));
        BriefUnderstanding saved = understandingRepository.saveUnderstanding(understanding);
        synchronizeEventFromUnderstanding(saved);
        return response(saved);
    }

    /** Applies a planner-approved, scalar proposal to an existing canonical field. */
    private void applyAssumptionProposal(ObjectNode root, ObjectNode assumption) {
        if (!materializeLegacyProposal(root, assumption)) {
            throw new IllegalStateException(
                    "This review note has no source-backed value to apply. Upload an updated brief with the correction.");
        }
        String fieldPath = textOrNull(assumption.get("fieldPath"));
        String proposedValue = textOrNull(assumption.get("proposedValue"));
        String[] path = fieldPath.split("\\.");
        if (path.length < 2 || path.length > 4
                || !fieldPath.matches("[A-Za-z][A-Za-z0-9]*(\\.[A-Za-z][A-Za-z0-9]*){1,3}")) {
            throw new IllegalStateException("This review note points to an invalid Brief Understanding field.");
        }
        JsonNode proposed;
        try {
            proposed = objectMapper.readTree(proposedValue);
        } catch (Exception exception) {
            throw new IllegalStateException("This review note contains an invalid proposed value.", exception);
        }
        if (proposed == null || proposed.isNull() || !proposed.isValueNode()) {
            throw new IllegalStateException("This review note must propose a single value for the Brief Understanding.");
        }

        JsonNode current = root;
        for (int index = 0; index < path.length - 1; index++) {
            current = current.get(path[index]);
            if (current == null || !current.isObject()) {
                throw new IllegalStateException("This review note points to a field that is no longer available.");
            }
        }
        ObjectNode section = (ObjectNode) current;
        String fieldName = path[path.length - 1];
        JsonNode existing = section.get(fieldName);
        if (existing == null || existing.isObject() || existing.isArray()) {
            throw new IllegalStateException("This review note points to a field that cannot be updated safely.");
        }
        if (!existing.isNull() && existing.isBoolean() != proposed.isBoolean()
                || !existing.isNull() && existing.isNumber() != proposed.isNumber()
                || !existing.isNull() && existing.isTextual() != proposed.isTextual()) {
            throw new IllegalStateException("The proposed value does not match the field type.");
        }
        section.set(fieldName, proposed);
    }

    /** Gives legacy notes a deterministic proposal, or removes them from the actionable review queue. */
    private boolean materializeLegacyProposal(ObjectNode root, ObjectNode assumption) {
        String fieldPath = textOrNull(assumption.get("fieldPath"));
        String proposedValue = textOrNull(assumption.get("proposedValue"));
        if (fieldPath != null && proposedValue != null) return true;

        String note = textOrNull(assumption.get("assumption"));
        String basis = textOrNull(assumption.get("basis"));
        String normalizedNote = note == null ? "" : note.toLowerCase(java.util.Locale.ROOT);
        if (normalizedNote.contains("timezone")) {
            String country = root.path("venueAndSpaces").path("country").asString(null);
            if (country == null && basis != null) {
                java.util.regex.Matcher countryAtEnd = java.util.regex.Pattern
                        .compile(",\\s*([A-Z][A-Za-z ]+)[.]?$")
                        .matcher(basis);
                if (countryAtEnd.find()) country = countryAtEnd.group(1).strip();
            }
            String timezone = timezoneInference.inferUniqueCountryZone(country).orElse(null);
            if (timezone == null && basis != null) {
                java.util.regex.Matcher namedZone = java.util.regex.Pattern
                        .compile("single timezone is ([A-Za-z0-9_+./-]+)")
                        .matcher(basis);
                if (namedZone.find()) timezone = namedZone.group(1);
            }
            if (timezone == null && normalizedNote.contains("china standard time")) {
                timezone = "Asia/Shanghai";
            }
            if (timezone != null) {
                assumption.put("fieldPath", "eventIdentity.timezone");
                assumption.put("proposedValue", "\"" + timezone + "\"");
                return true;
            }
        }
        if (normalizedNote.contains("budget") && normalizedNote.contains("inclusive of vat")) {
            assumption.put("fieldPath", "budget.isInclusiveOfVat");
            assumption.put("proposedValue", "true");
            return true;
        }
        if (normalizedNote.contains("no online attendance")) {
            assumption.put("fieldPath", "audience.onlinePlanningCount");
            assumption.put("proposedValue", "0");
            return true;
        }
        assumption.put("needsReview", false);
        return false;
    }

    private void reopenEditedChapter(BriefUnderstanding understanding, String fieldPath) {
        if (fieldPath == null) return;
        String section = fieldPath.substring(0, fieldPath.indexOf('.'));
        String chapter = SECTION_TO_CHAPTER.get(section);
        if (chapter == null) return;
        Set<String> confirmed = readConfirmedChapters(understanding);
        if (confirmed.remove(chapter)) writeConfirmedChapters(understanding, confirmed);
    }

    /** Keep the current structured Understanding aligned with edits to Event details. */
    @Transactional
    public void synchronizeFromEventDetails(Event event, Set<String> changedFields) {
        if (changedFields == null || changedFields.isEmpty()) return;
        BriefUnderstanding understanding = understandingRepository.findByEventId(event.getId()).orElse(null);
        if (understanding == null) return;

        ObjectNode root;
        try {
            root = (ObjectNode) objectMapper.readTree(understanding.getDraftJson());
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to read the Understanding of the Brief.", exception);
        }

        boolean changed = false;
        for (String field : changedFields) {
            String path = switch (field) {
                case "name" -> "eventIdentity.eventName";
                case "corporateClient" -> "eventIdentity.hostOrganisation";
                case "timezone" -> "eventIdentity.timezone";
                case "description" -> "objectives.primaryObjective";
                case "venueName" -> "venueAndSpaces.venueName";
                case "venueAddress" -> "venueAndSpaces.venueAddress";
                case "attendeeCount" -> "audience.onsitePlanningCount";
                case "planningBudget" -> "budget.total";
                case "planningCurrency" -> "budget.currency";
                case "startDate", "endDate" -> "eventIdentity.dates";
                default -> null;
            };
            if (path == null) continue;

            JsonNode value = switch (field) {
                case "name" -> objectMapper.valueToTree(event.getName());
                case "corporateClient" -> objectMapper.valueToTree(event.getCorporateClient());
                case "timezone" -> objectMapper.valueToTree(event.getTimezone());
                case "description" -> objectMapper.valueToTree(event.getDescription());
                case "venueName" -> objectMapper.valueToTree(event.getVenueName());
                case "venueAddress" -> objectMapper.valueToTree(event.getVenueAddress());
                case "attendeeCount" -> objectMapper.valueToTree(event.getAttendeeCount());
                case "planningBudget" -> objectMapper.valueToTree(event.getPlanningBudget());
                case "planningCurrency" -> objectMapper.valueToTree(event.getPlanningCurrency());
                case "startDate", "endDate" -> eventDates(root, event);
                default -> null;
            };
            String[] parts = path.split("\\.");
            ObjectNode section = root.get(parts[0]) instanceof ObjectNode existing
                    ? existing : root.putObject(parts[0]);
            if (Objects.equals(section.get(parts[1]), value)) continue;
            JsonNode previous = section.get(parts[1]);
            section.set(parts[1], value);
            reopenEditedChapter(understanding, path);
            if ("venueName".equals(field)) {
                updateLinkedValue(root, understanding, "accommodation", "preferredHotel", previous, value);
            } else if ("attendeeCount".equals(field)) {
                updateLinkedValue(root, understanding, "registration", "expectedRegistrations", previous, value);
            } else if ("corporateClient".equals(field) && previous != null && !previous.isNull()) {
                JsonNode stakeholders = root.get("stakeholders");
                if (stakeholders instanceof ArrayNode groups) {
                    for (JsonNode group : groups) {
                        if (group instanceof ObjectNode stakeholder
                                && Objects.equals(stakeholder.get("organisation"), previous)) {
                            stakeholder.set("organisation", value);
                            reopenEditedChapter(understanding, "stakeholders.organisation");
                        }
                    }
                }
            }
            changed = true;
        }
        if (!changed) return;
        try {
            understanding.setDraftJson(objectMapper.writeValueAsString(root));
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to store the Understanding of the Brief.", exception);
        }
        understanding.setStatus(resolveStatusAfterEdit(understanding));
        understandingRepository.saveUnderstanding(understanding);
    }

    private void updateLinkedValue(ObjectNode root, BriefUnderstanding understanding,
            String sectionName, String fieldName, JsonNode previous, JsonNode value) {
        if (previous == null || previous.isNull()) return;
        if (!(root.get(sectionName) instanceof ObjectNode section)) return;
        if (!Objects.equals(section.get(fieldName), previous)) return;
        section.set(fieldName, value);
        reopenEditedChapter(understanding, sectionName + "." + fieldName);
    }

    private ArrayNode eventDates(ObjectNode root, Event event) {
        List<String> dates = new ArrayList<>();
        JsonNode existing = root.path("eventIdentity").path("dates");
        if (existing.isArray()) existing.forEach(date -> dates.add(date.asString()));
        if (event.getStartDate() != null) {
            if (dates.isEmpty()) dates.add(event.getStartDate().toString());
            else dates.set(0, event.getStartDate().toString());
        }
        if (event.getEndDate() != null) {
            if (dates.isEmpty()) dates.add(event.getEndDate().toString());
            else if (dates.size() == 1 && !dates.getFirst().equals(event.getEndDate().toString()))
                dates.add(event.getEndDate().toString());
            else dates.set(dates.size() - 1, event.getEndDate().toString());
        }
        ArrayNode result = objectMapper.createArrayNode();
        dates.forEach(result::add);
        return result;
    }

    private void synchronizeEventFromUnderstanding(BriefUnderstanding understanding) {
        eventPort.findEventById(understanding.getEventId()).ifPresent(event -> {
            eventProjectionService.synchronize(event, deserialize(understanding.getDraftJson()));
            eventPort.saveEvent(event);
        });
    }

    private String textOrNull(JsonNode node) {
        return node == null || node.isNull() ? null : node.asString();
    }

    private BriefUnderstandingStatus resolveStatusAfterEdit(BriefUnderstanding understanding) {
        if (understanding.getLatestConfirmedVersionId() == null) {
            return BriefUnderstandingStatus.DRAFT;
        }
        BriefUnderstandingVersion confirmedVersion = versionRepository
                .findVersionById(understanding.getLatestConfirmedVersionId())
                .orElse(null);
        if (confirmedVersion == null) {
            return BriefUnderstandingStatus.DRAFT;
        }
        CorporateEventNormalization draft = deserialize(understanding.getDraftJson());
        CorporateEventNormalization confirmed = deserialize(confirmedVersion.getSnapshotJson());
        return editableSectionsEqual(draft, confirmed)
                ? BriefUnderstandingStatus.CONFIRMED
                : BriefUnderstandingStatus.DRAFT;
    }

    private boolean editableSectionsEqual(
            CorporateEventNormalization draft,
            CorporateEventNormalization confirmed) {
        return Objects.equals(draft.eventIdentity(), confirmed.eventIdentity())
                && Objects.equals(draft.objectives(), confirmed.objectives())
                && Objects.equals(draft.audience(), confirmed.audience())
                && Objects.equals(draft.venueAndSpaces(), confirmed.venueAndSpaces())
                && Objects.equals(draft.scope(), confirmed.scope())
                && Objects.equals(draft.budget(), confirmed.budget());
    }

    @Transactional(readOnly = true)
    public String getDraftJson(UUID planId) {
        return requireUnderstanding(planId).getDraftJson();
    }

    public CorporateEventNormalization deserializeSnapshot(String snapshotJson) {
        return deserialize(snapshotJson);
    }

    @Transactional(readOnly = true)
    public boolean exists(UUID planId) {
        return understandingRepository.findByPlanId(planId).isPresent();
    }

    @Transactional(readOnly = true)
    public Optional<CorporateEventNormalization> confirmedNormalization(UUID planId) {
        Optional<BriefUnderstanding> optional = understandingRepository.findByPlanId(planId);
        if (optional.isEmpty()) {
            return Optional.empty();
        }

        BriefUnderstanding understanding = optional.get();
        if (understanding.getLatestConfirmedVersionId() == null) {
            throw new IllegalStateException(
                    "Confirm the Understanding of the Brief before generating the Big Idea.");
        }

        BriefUnderstandingVersion version = versionRepository
                .findVersionById(understanding.getLatestConfirmedVersionId())
                .orElseThrow(() -> new IllegalStateException(
                        "The confirmed Understanding version could not be found."));
        return Optional.of(deserialize(version.getSnapshotJson()));
    }

    @Transactional(readOnly = true)
    public Optional<CorporateEventNormalization> currentDraftNormalization(UUID planId) {
        return understandingRepository.findByPlanId(planId)
                .map(BriefUnderstanding::getDraftJson)
                .filter(json -> json != null && !json.isBlank())
                .map(this::deserialize);
    }

    /**
     * When the Understanding of the Brief was last modified — used by downstream
     * artifacts (e.g. the budget estimate) to detect that they were generated
     * from an older version of the brief and are now out of date.
     */
    @Transactional(readOnly = true)
    public Optional<Instant> currentDraftUpdatedAt(UUID planId) {
        return understandingRepository.findByPlanId(planId)
                .map(BriefUnderstanding::getUpdatedAt);
    }

    /**
     * Returns the current draft normalization, but only after requiring that at
     * least one confirmed
     * version exists. This ensures the planner has reviewed the brief at least once
     * while still
     * allowing accepted source updates and planner-approved flagged values to be
     * reflected immediately in big idea
     * generation.
     */
    @Transactional(readOnly = true)
    public Optional<CorporateEventNormalization> currentDraftNormalizationGated(UUID planId) {
        Optional<BriefUnderstanding> optional = understandingRepository.findByPlanId(planId);
        if (optional.isEmpty()) {
            return Optional.empty();
        }

        BriefUnderstanding understanding = optional.get();
        if (understanding.getLatestConfirmedVersionId() == null) {
            throw new IllegalStateException(
                    "Confirm the Understanding of the Brief before generating the Big Idea.");
        }

        if (attempts.latest(understanding.getEventId()).filter(org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore.Attempt::active).isPresent())
            throw new IllegalStateException("Wait for brief analysis to finish before generating a Big Idea.");
        if (!org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.reviewable(deserialize(understanding.getDraftJson())))
            throw new IllegalStateException("Reprocess the saved source before generating a Big Idea.");
        return Optional.of(deserialize(understanding.getDraftJson()));
    }

    /** The document's canonical chapters (mirrored by the frontend). */
    public static final List<String> UNDERSTANDING_CHAPTERS = List.of(
            "uob-identity",
            "uob-audience",
            "uob-requirements",
            "uob-constraints",
            "uob-confirmation");

    private static final Map<String, String> SECTION_TO_CHAPTER = Map.ofEntries(
            Map.entry("eventIdentity", "uob-identity"),
            Map.entry("objectives", "uob-identity"),
            Map.entry("audience", "uob-audience"),
            Map.entry("stakeholders", "uob-audience"),
            Map.entry("brandingAndSignage", "uob-audience"),
            Map.entry("programme", "uob-requirements"),
            Map.entry("scope", "uob-requirements"),
            Map.entry("venueAndSpaces", "uob-requirements"),
            Map.entry("avProductionAndTechnology", "uob-requirements"),
            Map.entry("communications", "uob-requirements"),
            Map.entry("registration", "uob-requirements"),
            Map.entry("budget", "uob-constraints"),
            Map.entry("complianceAndGovernance", "uob-constraints"),
            Map.entry("accessibilityAndInclusion", "uob-constraints"),
            Map.entry("catering", "uob-constraints"),
            Map.entry("accommodation", "uob-constraints"),
            Map.entry("transportAndLogistics", "uob-constraints"),
            Map.entry("sustainability", "uob-constraints"),
            Map.entry("assumptions", "uob-confirmation"),
            Map.entry("contradictions", "uob-confirmation"));

    /**
     * Per-chapter confirmation is the PLANNER'S internal review only: it
     * gates sending the document to the client, and CONFIRMED status comes
     * exclusively from the client's review decision — never from here.
     */
    @Transactional
    public BriefUnderstandingResponse confirmChapter(UUID planId, String chapterId, UUID userId) {
        if (!UNDERSTANDING_CHAPTERS.contains(chapterId)) {
            throw new IllegalArgumentException("Unknown understanding chapter: " + chapterId);
        }
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (!org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.reviewable(
                deserialize(understanding.getDraftJson()))) {
            throw new IllegalStateException("This brief has no reliable analysis. Reprocess its saved source before confirming it.");
        }
        if ("uob-confirmation".equals(chapterId)) {
            ensureReviewItemsHandled(understanding);
        }

        Set<String> confirmed = readConfirmedChapters(understanding);
        confirmed.add(chapterId);
        writeConfirmedChapters(understanding, confirmed);
        return response(understandingRepository.saveUnderstanding(understanding));
    }

    private void ensureReviewItemsHandled(BriefUnderstanding understanding) {
        ObjectNode draft;
        try {
            draft = (ObjectNode) objectMapper.readTree(understanding.getDraftJson());
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to read the Understanding of the Brief.", exception);
        }
        JsonNode itemsNode = draft.get("assumptions");
        boolean assumptionsRemain = false;
        if (itemsNode instanceof ArrayNode items) {
            for (JsonNode item : items) {
                if (item instanceof ObjectNode assumption
                        && assumption.path("needsReview").asBoolean(false)
                        && !org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler
                                .GENERIC_FACT_REVIEW_ASSUMPTION.equals(assumption.path("assumption").asString())
                        && materializeLegacyProposal(draft, assumption)) {
                    assumptionsRemain = true;
                    break;
                }
            }
        }
        if (assumptionsRemain) {
            throw new IllegalStateException("Apply the proposed values to the Brief Understanding before confirming this check.");
        }
    }

    /** Records the planner's review of every canonical chapter in one action. */
    @Transactional
    public BriefUnderstandingResponse confirmAllChapters(UUID planId, UUID userId) {
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (!org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.reviewable(
                deserialize(understanding.getDraftJson()))) {
            throw new IllegalStateException("This brief has no reliable analysis. Reprocess its saved source before confirming it.");
        }
        ensureReviewItemsHandled(understanding);

        Set<String> confirmed = readConfirmedChapters(understanding);
        confirmed.addAll(UNDERSTANDING_CHAPTERS);
        writeConfirmedChapters(understanding, confirmed);
        return response(understandingRepository.saveUnderstanding(understanding));
    }

    /** All chapters planner-reviewed — the precondition for client review. */
    @Transactional(readOnly = true)
    public boolean allChaptersConfirmed(UUID planId) {
        return understandingRepository.findByPlanId(planId)
                .map(understanding -> org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.reviewable(deserialize(understanding.getDraftJson()))
                    && readConfirmedChapters(understanding).containsAll(UNDERSTANDING_CHAPTERS))
                .orElse(false);
    }

    /**
     * Reopens a chapter. A fully confirmed document drops back to draft —
     * the confirmed snapshot version is kept as history.
     */
    @Transactional
    public BriefUnderstandingResponse unconfirmChapter(UUID planId, String chapterId) {
        if (!UNDERSTANDING_CHAPTERS.contains(chapterId)) {
            throw new IllegalArgumentException("Unknown understanding chapter: " + chapterId);
        }
        conceptBaselineService.requireEditablePlan(planId);
        BriefUnderstanding understanding = requireUnderstanding(planId);
        Set<String> confirmed = readConfirmedChapters(understanding);
        if (confirmed.remove(chapterId)) {
            writeConfirmedChapters(understanding, confirmed);
            if (understanding.getStatus() == BriefUnderstandingStatus.CONFIRMED) {
                understanding.setStatus(BriefUnderstandingStatus.DRAFT);
            }
            understandingRepository.saveUnderstanding(understanding);
        }
        return response(understanding);
    }

    private Set<String> readConfirmedChapters(BriefUnderstanding understanding) {
        Set<String> chapters = new LinkedHashSet<>();
        String json = understanding.getConfirmedChaptersJson();
        if (json == null || json.isBlank())
            return chapters;
        try {
            JsonNode node = objectMapper.readTree(json);
            if (node.isArray()) {
                node.forEach(entry -> {
                    if (entry.isString())
                        chapters.add(entry.asString());
                });
            }
        } catch (Exception exception) {
            // A malformed set is treated as empty rather than blocking review.
        }
        return chapters;
    }

    private void writeConfirmedChapters(BriefUnderstanding understanding, Set<String> chapters) {
        ArrayNode array = objectMapper.createArrayNode();
        chapters.forEach(array::add);
        understanding.setConfirmedChaptersJson(array.toString());
    }

    private BriefUnderstanding requireUnderstanding(UUID planId) {
        return understandingRepository.findByPlanId(planId)
                .orElseThrow(() -> new NoSuchElementException(
                        "Understanding of the Brief not found for plan: " + planId));
    }

    private BriefUnderstandingResponse response(BriefUnderstanding understanding) {
        return BriefUnderstandingResponse.from(
                understanding,
                List.copyOf(readConfirmedChapters(understanding)),
                deserializeForDisplay(understanding.getDraftJson()));
    }

    /**
     * Deserialize the draft for display, dropping legacy form-vs-UOB
     * contradictions. The reverse form-to-UOB sync that produced
     * {@code eventForm.*} contradictions has been retired — the event form is
     * now a one-way projection of the UOB — so any such entry left in stored
     * drafts is stale noise and is filtered out on read. Genuine within-brief
     * and brief-drift ({@code brief.*}) contradictions are preserved.
     */
    private CorporateEventNormalization deserializeForDisplay(String json) {
        try {
            JsonNode rootNode = objectMapper.readTree(json);
            JsonNode contradictionsNode = rootNode.get("contradictions");
            if (rootNode instanceof ObjectNode root) {
                if (contradictionsNode != null && contradictionsNode.isArray()) {
                ArrayNode kept = objectMapper.createArrayNode();
                for (JsonNode entry : contradictionsNode) {
                    JsonNode field2 = entry.get("field2");
                    if (field2 != null && field2.isString()
                            && field2.asString().startsWith(LEGACY_FORM_PREFIX)) {
                        continue;
                    }
                    kept.add(entry);
                }
                root.set("contradictions", kept);
                }
                JsonNode assumptionsNode = root.get("assumptions");
                if (assumptionsNode instanceof ArrayNode assumptions) {
                    for (JsonNode entry : assumptions) {
                        if (entry instanceof ObjectNode assumption
                                && assumption.path("needsReview").asBoolean(false)
                                && !org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler
                                        .GENERIC_FACT_REVIEW_ASSUMPTION.equals(assumption.path("assumption").asString())
                                && !materializeLegacyProposal(root, assumption)) {
                            assumption.put("needsReview", false);
                        }
                    }
                }
                return objectMapper.treeToValue(root, CorporateEventNormalization.class);
            }
        } catch (Exception exception) {
            // Fall back to the plain read if the contradiction surgery fails.
        }
        return deserialize(json);
    }

    private String serialize(CorporateEventNormalization normalization) {
        try {
            return objectMapper.writeValueAsString(
                    normalization != null ? normalization : CorporateEventNormalization.empty());
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Failed to store the Understanding of the Brief.",
                    exception);
        }
    }

    private CorporateEventNormalization deserialize(String json) {
        try {
            return objectMapper.readValue(json, CorporateEventNormalization.class);
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Failed to read the Understanding of the Brief.",
                    exception);
        }
    }
}
