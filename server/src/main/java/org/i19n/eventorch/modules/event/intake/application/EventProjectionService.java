package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefDateNormalizer;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.ExtractionStatus;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.UpdateRecommendation;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata;
import org.i19n.eventorch.modules.event.planning.domain.planning.GapType;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionMode;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class EventProjectionService {

    private final EventFieldMetadataRepository fieldMetadataRepository;
    private final BriefDateNormalizer dateNormalizer;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private static final Map<String, List<String>> FIELD_AFFECTED_SERVICES = Map.ofEntries(
        Map.entry("attendeeCount",   List.of("catering", "security", "registration", "venue", "accommodation", "transport")),
        Map.entry("planningBudget",  List.of("all")),
        Map.entry("startDate",       List.of("venue", "catering", "av_production", "entertainment", "accommodation")),
        Map.entry("endDate",         List.of("venue", "catering", "av_production", "entertainment", "accommodation")),
        Map.entry("venueName",       List.of("venue", "catering", "branding", "logistics")),
        Map.entry("venueAddress",    List.of("venue", "logistics", "accommodation"))
    );

    private static final List<String> CRITICAL_FIELDS = List.of(
        "attendeeCount", "planningBudget", "startDate", "endDate", "venueName",
        "projectTimeline", "audienceProfile"
    );

    private static final List<String> LOW_RISK_FIELDS = List.of(
        "description", "corporateClient", "timezone", "planningCurrency",
        "planningDeadline", "leadPlannerName", "venueAddress"
    );

    /**
     * How a brief-derived value is reconciled against a non-empty event field.
     *
     * <ul>
     *   <li>{@code RECONCILE} — brief ingestion: a differing, manually-set
     *       event value is preserved and a {@code CONFLICTING_INFORMATION}
     *       question is raised instead of overwriting.</li>
     *   <li>{@code AUTHORITATIVE} — the accepted brief value is the source of
     *       truth (first ingest): the downstream event field is overwritten to
     *       match and no contradiction is raised.</li>
     *   <li>{@code BRIEF_UPDATE} — an updated brief never writes event fields;
     *       differences become planner decisions.</li>
     * </ul>
     */
    public enum ProjectionMode {
        RECONCILE,
        AUTHORITATIVE,
        /** Update only the Brief Understanding and create decisions for changed event facts. */
        BRIEF_UPDATE
    }

    /**
     * Context for how the projection was triggered, used to generate
     * human-readable conflict messages.
     *
     * <ul>
     *   <li>{@code FIRST_INGEST} — brief v1 seeding the event (no conflicts
     *       expected, but if raised they compare brief vs event form).</li>
     *   <li>{@code RE_INGEST_DRIFT} — brief v2+ uploaded, comparing against
     *       current event details so a planner can decide whether to apply changes.</li>
     * </ul>
     */
    public enum ProjectionContext {
        FIRST_INGEST,
        RE_INGEST_DRIFT
    }

    @Transactional
    public ProjectionResult apply(Event event, List<BriefExtractionResult.ExtractedField> fields) {
        return apply(event, fields, ProjectionMode.RECONCILE, ProjectionContext.FIRST_INGEST);
    }

    @Transactional
    public ProjectionResult apply(
        Event event,
        List<BriefExtractionResult.ExtractedField> fields,
        ProjectionMode mode
    ) {
        return apply(event, fields, mode, ProjectionContext.FIRST_INGEST);
    }

    @Transactional
    public ProjectionResult apply(
        Event event,
        List<BriefExtractionResult.ExtractedField> fields,
        ProjectionMode mode,
        ProjectionContext context
    ) {
        if (fields == null || fields.isEmpty()) return new ProjectionResult(List.of(), List.of(), List.of());

        List<EventFieldMetadata> metadataUpdates = new ArrayList<>();
        List<PlanningIssue> newIssues = new ArrayList<>();
        List<String> appliedFields = new ArrayList<>();

        for (BriefExtractionResult.ExtractedField field : fields) {
            ExtractionStatus status = field.status();
            UpdateRecommendation recommendation = field.recommendation();
            String fieldPath = field.fieldPath();
            String value = field.value();

            if (fieldPath == null) continue;

            String eventField = normalizeFieldPath(fieldPath);
            if (eventField == null && recommendation != UpdateRecommendation.CREATE_RESOLUTION_ITEM) {
                continue;
            }

            switch (recommendation) {
                case AUTO_APPLY -> {
                    if (status == ExtractionStatus.EXPLICIT) {
                        if (mode == ProjectionMode.BRIEF_UPDATE) {
                            if (!eventFieldMatches(event, eventField, value)) {
                                newIssues.add(createIssue(
                                    event.getId(),
                                    conflictingEventField(event, eventField, field, context),
                                    ResolutionItemType.CONFLICTING_INFORMATION
                                ));
                            }
                        } else if (isEventFieldEmpty(event, eventField)) {
                            boolean changed = applyField(event, eventField, value);
                            if (changed) appliedFields.add(eventField);
                        } else if (!eventFieldMatches(event, eventField, value)) {
                            if (mode == ProjectionMode.AUTHORITATIVE) {
                                // The Brief Understanding is the source of truth:
                                // overwrite the downstream event field to match
                                // rather than raising a contradiction.
                                boolean changed = applyField(event, eventField, value);
                                if (changed) appliedFields.add(eventField);
                            } else {
                                newIssues.add(createIssue(
                                    event.getId(),
                                    conflictingEventField(event, eventField, field, context),
                                    ResolutionItemType.CONFLICTING_INFORMATION
                                ));
                            }
                        }
                    }
                    recordMetadata(event.getId(), field,
                        (mode == ProjectionMode.BRIEF_UPDATE || !isEventFieldEmpty(event, eventField))
                            && !eventFieldMatches(event, eventField, value)
                            ? EventFieldMetadata.ConfirmationStatus.DISPUTED
                            : EventFieldMetadata.ConfirmationStatus.CONFIRMED,
                        EventFieldMetadata.ValueSource.BRIEF_EXPLICIT,
                        metadataUpdates);
                }
                case REQUIRE_CONFIRMATION -> {
                    boolean canProvision = status == ExtractionStatus.INFERRED
                        && field.isInferred()
                        && field.confidence() != null
                        && field.confidence().compareTo(new BigDecimal("0.75")) >= 0;

                    if (mode == ProjectionMode.BRIEF_UPDATE) {
                        newIssues.add(createIssue(event.getId(), field,
                            ResolutionItemType.AMBIGUOUS_INFORMATION));
                        recordMetadata(event.getId(), field,
                            EventFieldMetadata.ConfirmationStatus.REQUIRES_CONFIRMATION,
                            EventFieldMetadata.ValueSource.AI_INFERENCE,
                            metadataUpdates);
                    } else if (canProvision && isLowRisk(eventField) && isEventFieldEmpty(event, eventField)) {
                        boolean changed = applyField(event, eventField, value);
                        if (changed) appliedFields.add(eventField);
                        recordMetadata(event.getId(), field,
                            EventFieldMetadata.ConfirmationStatus.PROVISIONAL,
                            EventFieldMetadata.ValueSource.AI_INFERENCE,
                            metadataUpdates);
                    } else if (canProvision && !isCritical(eventField)) {
                        recordMetadata(event.getId(), field,
                            EventFieldMetadata.ConfirmationStatus.REQUIRES_CONFIRMATION,
                            EventFieldMetadata.ValueSource.AI_INFERENCE,
                            metadataUpdates);
                    } else {
                        newIssues.add(createIssue(event.getId(), field,
                            ResolutionItemType.AMBIGUOUS_INFORMATION));
                        recordMetadata(event.getId(), field,
                            EventFieldMetadata.ConfirmationStatus.REQUIRES_CONFIRMATION,
                            EventFieldMetadata.ValueSource.AI_INFERENCE,
                            metadataUpdates);
                    }
                }
                case CREATE_RESOLUTION_ITEM -> {
                    ResolutionItemType itemType = switch (status) {
                        case AMBIGUOUS -> ResolutionItemType.AMBIGUOUS_INFORMATION;
                        case CONFLICTING -> ResolutionItemType.CONFLICTING_INFORMATION;
                        case INVALID -> ResolutionItemType.INVALID_INFORMATION;
                        default -> ResolutionItemType.PLANNER_DECISION;
                    };
                    newIssues.add(createIssue(event.getId(), field, itemType));
                    recordMetadata(event.getId(), field,
                        EventFieldMetadata.ConfirmationStatus.DISPUTED,
                        EventFieldMetadata.ValueSource.AI_INFERENCE,
                        metadataUpdates);
                }
                case IGNORE -> {
                    recordMetadata(event.getId(), field,
                        EventFieldMetadata.ConfirmationStatus.PROVISIONAL,
                        EventFieldMetadata.ValueSource.AI_INFERENCE,
                        metadataUpdates);
                }
            }
        }

        if (!metadataUpdates.isEmpty()) {
            fieldMetadataRepository.saveAll(metadataUpdates);
        }

        return new ProjectionResult(appliedFields, metadataUpdates, newIssues);
    }

    public void recordReplacementDecision(UUID eventId,String path,UUID documentId) {
        EventFieldMetadata metadata=new EventFieldMetadata();
        metadata.setEventId(eventId);
        metadata.setFieldPath(path);
        metadata.setSource(EventFieldMetadata.ValueSource.PLANNER_INPUT);
        metadata.setConfirmationStatus(EventFieldMetadata.ConfirmationStatus.CONFIRMED);
        metadata.setSourceBriefId(documentId);
        metadata.setSourceEvidence("Planner reviewed this value against the updated brief.");
        metadata.setUpdatedAtMeta(Instant.now());
        fieldMetadataRepository.save(metadata);
    }

    /** Project the accepted Understanding, including explicitly approved removals. */
    public void synchronize(Event event, org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization n) {
        var identity=n.eventIdentity(); var budget=n.budget(); var audience=n.audience(); var venue=n.venueAndSpaces();
        String title=identity==null || identity.eventName()==null || identity.eventName().isBlank()?"New event":identity.eventName();
        if(!title.equals(event.getName())) event.rename(title);
        event.setCorporateClient(identity==null?null:identity.hostOrganisation());
        if(identity!=null && identity.timezone()!=null) event.setTimezone(identity.timezone());
        var dates=identity==null || identity.dates()==null?List.<LocalDate>of():identity.dates().stream().flatMap(d->dateNormalizer.extractDates(d).stream()).sorted().distinct().toList();
        event.setStartDate(dates.isEmpty()?null:dates.getFirst());
        event.setEndDate(dates.size()<2?null:dates.getLast());
        event.setDescription(n.objectives()==null?null:n.objectives().primaryObjective());
        event.setVenueName(venue==null?null:venue.venueName());
        event.setVenueAddress(venue==null?null:venue.venueAddress());
        event.setAttendeeCount(audience==null?null:audience.onsitePlanningCount());
        event.setPlanningBudget(budget==null?null:budget.total());
        event.setPlanningCurrency(budget==null?null:budget.currency());
    }

    private boolean applyField(Event event, String fieldPath, String value) {
        try {
            if (value == null || value.isBlank()) return false;

            String existing = eventValue(event, fieldPath);
            if (existing != null && existing.equals(value)) return false;

            return switch (fieldPath) {
                case "name" -> applyIfDifferent(event.getName(), value, event::rename);
                case "attendeeCount" -> {
                    try {
                        int count = Integer.parseInt(value.trim());
                        if (event.getAttendeeCount() != null && event.getAttendeeCount() == count) yield false;
                        event.setAttendeeCount(count);
                        yield true;
                    } catch (NumberFormatException e) { yield false; }
                }
                case "planningBudget" -> {
                    BigDecimal budget = parseCurrencyAmount(value);
                    if (budget == null) yield false;
                    if (event.getPlanningBudget() != null
                        && event.getPlanningBudget().compareTo(budget) == 0) yield false;
                    event.setPlanningBudget(budget);
                    yield true;
                }
                case "startDate" -> {
                    LocalDate date = boundaryDate(value, true);
                    if (date == null || Objects.equals(event.getStartDate(), date)) yield false;
                    // Never fill a start after the form's end date — the
                    // disagreement surfaces on the endDate field instead of
                    // persisting an inverted range.
                    if (event.getEndDate() != null && date.isAfter(event.getEndDate())) yield false;
                    event.setStartDate(date);
                    yield true;
                }
                case "endDate" -> {
                    LocalDate date = boundaryDate(value, false);
                    if (date == null || Objects.equals(event.getEndDate(), date)) yield false;
                    if (event.getStartDate() != null && date.isBefore(event.getStartDate())) yield false;
                    event.setEndDate(date);
                    yield true;
                }
                case "venueName" -> applyIfDifferent(event.getVenueName(), value, v -> { event.setVenueName(v); });
                case "venueAddress" -> applyIfDifferent(event.getVenueAddress(), value, v -> { event.setVenueAddress(v); });
                case "description" -> applyIfDifferent(event.getDescription(), value, v -> { event.setDescription(v); });
                case "corporateClient" -> applyIfDifferent(event.getCorporateClient(), value, v -> { event.setCorporateClient(v); });
                case "leadPlannerName" -> applyIfDifferent(event.getLeadPlannerName(), value, v -> { event.setLeadPlannerName(v); });
                case "timezone" -> applyIfDifferent(event.getTimezone(), value, v -> { event.setTimezone(v); });
                case "planningCurrency" -> applyIfDifferent(event.getPlanningCurrency(), value, v -> { event.setPlanningCurrency(v); });
                case "planningDeadline" -> {
                    LocalDate date = boundaryDate(value, true);
                    if (date == null || Objects.equals(event.getPlanningDeadline(), date)) yield false;
                    event.setPlanningDeadline(date);
                    yield true;
                }
                default -> false;
            };
        } catch (Exception e) {
            log.warn("Failed to apply field {} with value {}: {}", fieldPath, value, e.getMessage());
            return false;
        }
    }

    private boolean applyIfDifferent(String existing, String newValue, java.util.function.Consumer<String> setter) {
        if (newValue == null || newValue.isBlank()) return false;
        String trimmed = newValue.trim();
        if (existing != null && existing.equals(trimmed)) return false;
        setter.accept(trimmed);
        return true;
    }

    private boolean eventFieldMatches(Event event, String fieldPath, String value) {
        if (value == null || value.isBlank()) {
            return isEventFieldEmpty(event, fieldPath);
        }
        try {
            return switch (fieldPath) {
                case "attendeeCount" ->
                    attendeeCountMatches(event.getAttendeeCount(), value);
                case "planningBudget" -> {
                    BigDecimal parsed = parseCurrencyAmount(value);
                    yield parsed != null
                        && event.getPlanningBudget() != null
                        && event.getPlanningBudget().compareTo(parsed) == 0;
                }
                case "startDate" ->
                    event.getStartDate() != null
                        && event.getStartDate().equals(boundaryDate(value, true));
                case "endDate" ->
                    event.getEndDate() != null
                        && event.getEndDate().equals(boundaryDate(value, false));
                case "planningDeadline" ->
                    event.getPlanningDeadline() != null
                        && event.getPlanningDeadline().equals(boundaryDate(value, true));
                case "venueAddress" -> venueAddressMatches(event.getVenueAddress(), value);
                default -> {
                    String existing = eventValue(event, fieldPath);
                    yield existing != null && existing.trim().equals(value.trim());
                }
            };
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Brief date facts may arrive as a single date or a whole range
     * (e.g. {@code ["2027-09-15", "2027-09-17"]}), in ISO-8601 or in whatever
     * natural-language format a provider fell back to despite being asked for
     * ISO — see {@link BriefDateNormalizer} for why prose alone can't be
     * trusted to bind a model. A range agrees with the event form when the
     * form's start date is the range's earliest day and the end date its
     * latest — a multi-day value must never read as a contradiction of its
     * own boundary dates.
     */
    private LocalDate boundaryDate(String value, boolean earliest) {
        if (value == null) return null;
        List<LocalDate> dates = dateNormalizer.extractDates(value);
        if (dates.isEmpty()) return null;
        return earliest ? dates.getFirst() : dates.getLast();
    }

    private BriefExtractionResult.ExtractedField conflictingEventField(
        Event event,
        String eventField,
        BriefExtractionResult.ExtractedField field,
        ProjectionContext context
    ) {
        String existing = eventValue(event, eventField);
        String label = humanLabel(eventField);
        if (existing == null || existing.isBlank()) {
            String question = "The uploaded brief says " + label + " is \""
                + field.value() + "\", but this value is not currently set in the event details. "
                + "Should the plan use the brief's value?";
            return BriefExtractionResult.ExtractedField.conflictingField(
                eventField,
                field.value(),
                field.sourceSection(),
                field.sourceText(),
                question
            );
        }
        String comparingAgainst = switch (context) {
            case FIRST_INGEST -> "the event form";
            case RE_INGEST_DRIFT -> "the current event details";
        };
        String question = "The uploaded brief says " + label + " is \""
            + field.value() + "\", but " + comparingAgainst + " currently says \""
            + existing + "\". Which value should the plan use?";
        return BriefExtractionResult.ExtractedField.conflictingField(
            eventField,
            field.value(),
            field.sourceSection(),
            field.sourceText(),
            question
        );
    }

    /**
     * Brief-extracted monetary values may include currency symbols and
     * thousands separators (e.g. "¥26,000,000"). Strip everything but the
     * digits, decimal point, and sign before comparing against or storing
     * into the event's BigDecimal amount — otherwise a formatted brief
     * value never matches an equal, unformatted event value.
     */
    private static BigDecimal parseCurrencyAmount(String raw) {
        return org.i19n.eventorch.modules.event.intake.application.extraction.BriefMoney.parse(raw);
    }

    private static String formatMoney(BigDecimal amount, String currencyCode) {
        NumberFormat formatter;
        try {
            Currency currency = currencyCode != null && !currencyCode.isBlank()
                ? Currency.getInstance(currencyCode)
                : null;
            formatter = NumberFormat.getCurrencyInstance(Locale.US);
            if (currency != null) {
                formatter.setCurrency(currency);
            }
        } catch (IllegalArgumentException e) {
            formatter = NumberFormat.getNumberInstance(Locale.US);
        }
        formatter.setMaximumFractionDigits(0);
        formatter.setMinimumFractionDigits(0);
        return formatter.format(amount);
    }

    private String eventValue(Event event, String fieldPath) {
        return switch (fieldPath) {
            case "name" -> event.getName();
            case "attendeeCount" -> event.getAttendeeCount() != null ? event.getAttendeeCount().toString() : null;
            case "planningBudget" -> event.getPlanningBudget() != null
                ? formatMoney(event.getPlanningBudget(), event.getPlanningCurrency())
                : null;
            case "startDate" -> event.getStartDate() != null ? event.getStartDate().toString() : null;
            case "endDate" -> event.getEndDate() != null ? event.getEndDate().toString() : null;
            case "venueName" -> event.getVenueName();
            case "venueAddress" -> event.getVenueAddress();
            case "description" -> event.getDescription();
            case "corporateClient" -> event.getCorporateClient();
            case "leadPlannerName" -> event.getLeadPlannerName();
            case "timezone" -> event.getTimezone();
            case "planningCurrency" -> event.getPlanningCurrency();
            case "planningDeadline" -> event.getPlanningDeadline() != null
                ? event.getPlanningDeadline().toString() : null;
            default -> null;
        };
    }

    private boolean attendeeCountMatches(Integer existing, String value) {
        if (existing == null || value == null || value.isBlank()) return false;
        String trimmed = value.trim();
        try {
            return existing.equals(Integer.parseInt(trimmed));
        } catch (NumberFormatException ignored) {
            return textContainsComparableAudienceCount(existing, trimmed);
        }
    }

    private boolean textContainsComparableAudienceCount(Integer existing, String value) {
        String normalized = value.toLowerCase();
        String count = existing.toString();
        if (!normalized.matches(".*\\b" + java.util.regex.Pattern.quote(count) + "\\b.*")) {
            return false;
        }
        return normalized.contains("in person")
            || normalized.contains("in-person")
            || normalized.contains("onsite")
            || normalized.contains("on-site")
            || normalized.contains("attendee")
            || normalized.contains("guest")
            || normalized.contains("participant");
    }

    private boolean venueAddressMatches(String existing, String value) {
        if (existing == null || existing.isBlank() || value == null || value.isBlank()) {
            return false;
        }
        String normalizedExisting = normalizeAddressText(existing);
        String normalizedValue = normalizeAddressText(value);
        if (normalizedExisting.equals(normalizedValue)) {
            return true;
        }
        if (normalizedValue.length() >= 4 && normalizedExisting.contains(normalizedValue)) {
            return true;
        }
        return normalizedValue.equals("united states")
            && (containsAddressWord(normalizedExisting, "usa")
                || normalizedExisting.contains("u s a")
                || containsAddressWord(normalizedExisting, "us")
                || normalizedExisting.contains("u s"));
    }

    private String normalizeAddressText(String value) {
        return value.toLowerCase()
            .replace("u.s.a.", "usa")
            .replace("u.s.", "us")
            .replaceAll("[^a-z0-9]+", " ")
            .trim()
            .replaceAll("\\s+", " ");
    }

    private boolean containsAddressWord(String haystack, String needle) {
        return haystack.matches(".*\\b" + java.util.regex.Pattern.quote(needle) + "\\b.*");
    }

    private static final Map<String, String> AI_PATH_TO_EVENT_FIELD = Map.ofEntries(
        Map.entry("eventIdentity.eventName", "name"),
        Map.entry("eventIdentity.dates", "startDate"),
        Map.entry("eventIdentity.timezone", "timezone"),
        Map.entry("eventIdentity.hostOrganisation", "corporateClient"),
        Map.entry("audience.onsitePlanningCount", "attendeeCount"),
        Map.entry("budget.total", "planningBudget"),
        Map.entry("budget.currency", "planningCurrency"),
        Map.entry("venueAndSpaces.venueName", "venueName"),
        Map.entry("venueAndSpaces.venueAddress", "venueAddress"),
        Map.entry("objectives.primaryObjective", "description")
    );

    /** The canonical Event field a given AI-schema path maps onto, if any. */
    public String normalizeFieldPath(String aiPath) {
        if (aiPath == null) return null;
        String mapped = AI_PATH_TO_EVENT_FIELD.get(aiPath);
        if (mapped != null) return mapped;
        if (aiPath.contains(".")) return null;
        return aiPath;
    }

    private boolean isEventFieldEmpty(Event event, String fieldPath) {
        return eventValue(event, fieldPath) == null;
    }

    private boolean isCritical(String fieldPath) {
        return EventProjectionService.CRITICAL_FIELDS.contains(fieldPath);
    }

    private boolean isLowRisk(String fieldPath) {
        return EventProjectionService.LOW_RISK_FIELDS.contains(fieldPath);
    }

    private void recordMetadata(
        UUID eventId,
        BriefExtractionResult.ExtractedField field,
        EventFieldMetadata.ConfirmationStatus confirmationStatus,
        EventFieldMetadata.ValueSource source,
        List<EventFieldMetadata> collector
    ) {
        EventFieldMetadata metadata = new EventFieldMetadata();
        metadata.setId(UUID.randomUUID());
        metadata.setEventId(eventId);
        metadata.setFieldPath(field.fieldPath());
        metadata.setSource(source);
        metadata.setConfirmationStatus(confirmationStatus);
        metadata.setConfidence(field.confidence());
        metadata.setSourceEvidence(field.sourceSection() != null
            ? field.sourceSection() + ": " + (field.sourceText() != null ? field.sourceText() : "")
            : field.sourceText());
        metadata.setUpdatedAtMeta(Instant.now());
        collector.add(metadata);
    }

    private PlanningIssue createIssue(
        UUID eventId,
        BriefExtractionResult.ExtractedField field,
        ResolutionItemType itemType
    ) {
        String eventField = normalizeFieldPath(field.fieldPath());
        String fieldPath = eventField != null ? eventField : field.fieldPath();
        PlanningIssue issue = new PlanningIssue();
        issue.setEventId(eventId);
        issue.setQuestion(buildQuestion(field));
        issue.setReason(buildReason(field, itemType));
        issue.setSeverity(PlanningIssue.PlanningIssueSeverity.MEDIUM);
        issue.setSource(PlanningIssue.PlanningIssueSource.AI_INFERRED);
        issue.setResolutionItemType(itemType);
        issue.setGapType(GapType.DECISION_GAP);
        issue.setResolutionMode(resolutionModeFor(fieldPath));
        issue.setAffectedObjectsJson(affectedObjectsJsonFor(fieldPath));
        issue.setFieldPath(fieldPath);
        issue.setProposedValue(
            field.value() != null && !field.value().isBlank() ? field.value() : null);
        issue.setReadinessWeight(5);
        return issue;
    }

    private static ResolutionMode resolutionModeFor(String fieldPath) {
        return switch (fieldPath) {
            case "attendeeCount" -> ResolutionMode.NUMBER;
            case "planningBudget" -> ResolutionMode.MONEY;
            case "startDate", "endDate", "planningDeadline" -> ResolutionMode.DATE;
            default -> ResolutionMode.TEXT;
        };
    }

    private String affectedObjectsJsonFor(String fieldPath) {
        List<String> categories = FIELD_AFFECTED_SERVICES.get(fieldPath);
        if (categories == null || categories.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(Map.of("serviceCategories", categories));
        } catch (Exception e) {
            log.warn("Failed to serialize affected objects for field {}", fieldPath);
            return null;
        }
    }

    private String buildQuestion(BriefExtractionResult.ExtractedField field) {
        if (field.question() != null && !field.question().isBlank()) {
            return field.question();
        }
        String eventField = normalizeFieldPath(field.fieldPath());
        String label = humanLabel(eventField != null ? eventField : field.fieldPath());
        return switch (field.status()) {
            case MISSING -> "What is the " + label + " for this event?";
            case AMBIGUOUS -> "The " + label + " is ambiguous in the brief. Please clarify.";
            case CONFLICTING -> "The " + label + " in the brief conflicts with existing event data. Which is correct?";
            case INVALID -> "The " + label + " in the brief appears invalid. Please provide a valid value.";
            default -> "Please confirm the " + label + " for this event.";
        };
    }

    private String buildReason(BriefExtractionResult.ExtractedField field, ResolutionItemType itemType) {
        if (field.sourceSection() != null && !field.sourceSection().isBlank()) {
            return "Detected in \"" + field.sourceSection() + "\" section of the brief.";
        }
        return "Detected during brief analysis.";
    }

    private String humanLabel(String fieldPath) {
        return switch (fieldPath) {
            case "name" -> "event name";
            case "attendeeCount" -> "attendee count";
            case "planningBudget" -> "planning budget";
            case "startDate" -> "start date";
            case "endDate" -> "end date";
            case "venueName" -> "venue name";
            case "venueAddress" -> "venue address";
            case "description" -> "description";
            case "corporateClient" -> "corporate client";
            case "leadPlannerName" -> "lead planner";
            case "timezone" -> "timezone";
            case "planningCurrency" -> "planning currency";
            case "planningDeadline" -> "planning deadline";
            default -> fieldPath;
        };
    }

    public record ProjectionResult(
        List<String> appliedFields,
        List<EventFieldMetadata> updatedMetadata,
        List<PlanningIssue> newIssues
    ) {}
}
