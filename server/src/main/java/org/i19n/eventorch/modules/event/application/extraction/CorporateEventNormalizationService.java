package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.model.BriefVersion;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefVersionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningBriefRepository;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class CorporateEventNormalizationService {

    private final CorporateEventAIPort aiPort;
    private final PlanningBriefRepository briefRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final BriefExtractionService extractionService;
    private final EventClassificationService classificationService;
    private final BriefVersionRepository briefVersionRepository;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public CorporateEventNormalization normalizeBrief(UUID briefId) {
        PlanningBrief brief = briefRepository.findById(briefId)
            .orElseThrow(() -> new IllegalArgumentException("Brief not found: " + briefId));

        CorporateEventPlan plan = planRepository.findByBriefId(briefId)
            .orElseThrow(() -> new IllegalStateException(
                "No plan exists for brief " + briefId + ". Run classification first."));

        BriefExtractionResult extraction = extractionService.getExtractionData(briefId);
        CorporateEventClassification classification = classificationService.classifyBrief(briefId);

        if (!classification.isCorporateEvent()) {
            return CorporateEventNormalization.empty();
        }

        CorporateEventAIPort.NormalizationPrompt prompt =
            new CorporateEventAIPort.NormalizationPrompt(
                brief.getRawText(), extraction, classification);

        CorporateEventNormalization normalization = aiPort.normalize(prompt);

        if (normalization.overallConfidence() == null
            || normalization.overallConfidence().compareTo(BigDecimal.ZERO) == 0) {
            normalization = deterministicNormalization(brief, extraction, classification);
        }

        plan.setNormalizedSchemaJson(serialize(normalization));
        plan.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        if (normalization.eventIdentity() != null
            && normalization.eventIdentity().eventName() != null
            && !normalization.eventIdentity().eventName().isBlank()) {
            plan.setEventName(normalization.eventIdentity().eventName().trim());
        }
        plan.setUpdatedAt(Instant.now());
        planRepository.save(plan);

        syncEventFromNormalization(brief, normalization);

        persistAssumptions(plan.getId(), normalization.assumptions());
        persistMissingFields(plan.getId(), normalization.missingFields());

        brief.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        brief.setUpdatedAt(Instant.now());
        briefRepository.save(brief);

        return normalization;
    }

    private void syncEventFromNormalization(
        PlanningBrief brief,
        CorporateEventNormalization normalization
    ) {
        if (brief.getEventId() == null) return;
        Event event = eventRepository.findById(brief.getEventId()).orElse(null);
        if (event == null) return;
        if (event.isGraphLocked()) return;

        CorporateEventNormalization.EventIdentity identity = normalization.eventIdentity();
        CorporateEventNormalization.VenueAndSpaces venue = normalization.venueAndSpaces();
        CorporateEventNormalization.Audience audience = normalization.audience();
        CorporateEventNormalization.Budget budget = normalization.budget();

        List<LocalDate> parsedDates = parseDates(identity != null ? identity.dates() : null);
        LocalDate startDate = parsedDates.isEmpty() ? null : parsedDates.getFirst();
        LocalDate endDate = parsedDates.size() > 1 ? parsedDates.getLast() : null;

        UUID eventId = event.getId();
        String newRawText = brief.getRawText();
        String existingText = event.getBrief() != null ? event.getBrief().getRawText() : null;

        // Snapshot existing brief text before overwriting
        if (existingText != null && !existingText.isBlank()
            && (newRawText == null || !newRawText.equals(existingText))) {
            int nextVersion = briefVersionRepository.countByEventId(eventId) + 1;
            BriefVersion version = new BriefVersion();
            version.setId(UUID.randomUUID());
            version.setEventId(eventId);
            version.setVersionNumber(nextVersion);
            version.setRawText(existingText);
            version.setCreatedBy(tenantContext.getUserId());
            briefVersionRepository.save(version);
        }

        event.applyBrief(
            brief.getRawText(),
            identity != null ? identity.eventName() : null,
            EventType.CORPORATE_EVENT,
            startDate,
            endDate,
            venue != null ? venue.venueName() : null,
            buildVenueAddress(venue),
            audience != null ? audience.expectedAttendance() : null,
            budget != null && budget.total() != null
                ? BigDecimal.valueOf(budget.total())
                : null
        );
        eventRepository.save(event);
    }

    private List<LocalDate> parseDates(List<String> rawDates) {
        if (rawDates == null || rawDates.isEmpty()) return List.of();
        return rawDates.stream()
            .filter(s -> s != null && !s.isBlank())
            .map(this::tryParseDate)
            .filter(java.util.Objects::nonNull)
            .sorted()
            .toList();
    }

    private LocalDate tryParseDate(String value) {
        try { return LocalDate.parse(value.trim()); }
        catch (DateTimeParseException e) { return null; }
    }

    private String buildVenueAddress(CorporateEventNormalization.VenueAndSpaces venue) {
        if (venue == null) return null;
        StringBuilder builder = new StringBuilder();
        if (venue.venueAddress() != null && !venue.venueAddress().isBlank()) {
            builder.append(venue.venueAddress().trim());
        }
        if (venue.city() != null && !venue.city().isBlank()) {
            if (builder.length() > 0) builder.append(", ");
            builder.append(venue.city().trim());
        }
        if (venue.country() != null && !venue.country().isBlank()) {
            if (builder.length() > 0) builder.append(", ");
            builder.append(venue.country().trim());
        }
        return builder.length() == 0 ? null : builder.toString();
    }

    @Transactional
    public MissingFieldDetection detectMissingFields(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        CorporateEventNormalization normalization = deserialize(
            plan.getNormalizedSchemaJson(), CorporateEventNormalization.class);
        if (normalization == null) {
            return MissingFieldDetection.empty();
        }

        CorporateEventAIPort.MissingFieldPrompt prompt =
            new CorporateEventAIPort.MissingFieldPrompt(normalization);

        MissingFieldDetection detection = aiPort.detectMissingFields(prompt);

        refreshMissingFields(planId, detection);

        return detection;
    }

    public CorporateEventNormalization getNormalization(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || plan.getNormalizedSchemaJson() == null) return null;
        return deserialize(plan.getNormalizedSchemaJson(), CorporateEventNormalization.class);
    }

    public List<MissingField> getMissingFields(UUID planId) {
        return missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
    }

    public List<PlannerAssumption> getAssumptions(UUID planId) {
        return assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId);
    }

    @Transactional
    public void updateField(UUID planId, String fieldPath, String resolvedValue) {
        List<MissingField> fields = missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
        fields.stream()
            .filter(f -> f.getFieldPath().equals(fieldPath)
                && f.getStatus() == MissingField.MissingFieldStatus.OPEN)
            .findFirst()
            .ifPresent(f -> {
                f.setResolvedValue(resolvedValue);
                f.setStatus(MissingField.MissingFieldStatus.RESOLVED);
                f.setUpdatedAt(Instant.now());
                missingFieldRepository.save(f);
            });
    }

    private void persistAssumptions(UUID planId,
                                     List<CorporateEventNormalization.AssumptionItem> items) {
        assumptionRepository.deleteByPlanId(planId);
        for (CorporateEventNormalization.AssumptionItem item : items) {
            PlannerAssumption pa = new PlannerAssumption();
            pa.setId(UUID.randomUUID());
            pa.setPlanId(planId);
            pa.setAssumption(item.assumption());
            pa.setBasis(item.basis());
            pa.setNeedsReview(item.needsReview());
            pa.setCreatedAt(Instant.now());
            pa.setUpdatedAt(Instant.now());
            assumptionRepository.save(pa);
        }
    }

    private void persistMissingFields(UUID planId,
                                       List<CorporateEventNormalization.MissingFieldItem> items) {
        missingFieldRepository.deleteByPlanId(planId);
        for (CorporateEventNormalization.MissingFieldItem item : items) {
            MissingField mf = new MissingField();
            mf.setId(UUID.randomUUID());
            mf.setPlanId(planId);
            mf.setFieldPath(item.fieldPath());
            mf.setPhase(parsePhase(item.phase()));
            mf.setSeverity(parseSeverity(item.severity()));
            mf.setQuestion(item.question());
            mf.setStatus(MissingField.MissingFieldStatus.OPEN);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private void refreshMissingFields(UUID planId, MissingFieldDetection detection) {
        missingFieldRepository.deleteByPlanId(planId);
        for (MissingFieldDetection.MissingFieldEntry entry : detection.missingFields()) {
            MissingField mf = new MissingField();
            mf.setId(UUID.randomUUID());
            mf.setPlanId(planId);
            mf.setFieldPath(entry.fieldPath());
            mf.setPhase(parsePhase(entry.phase()));
            mf.setSeverity(parseSeverity(entry.severity()));
            mf.setQuestion(entry.question());
            mf.setStatus(MissingField.MissingFieldStatus.OPEN);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private CorporateEventNormalization deterministicNormalization(
        PlanningBrief brief,
        BriefExtractionResult extraction,
        CorporateEventClassification classification
    ) {
        log.warn("Normalize stage produced no AI result for brief {} — falling back to "
            + "deterministic mapping of extracted fields. Check earlier logs for "
            + "finish_reason=length or parse errors.", brief.getId());

        Map<String, List<String>> byPath = indexExtractionFields(extraction);

        String eventName = firstOrDefault(byPath, "eventIdentity.eventName", extraction.eventName());
        String hostOrganisation = firstOrDefault(byPath, "eventIdentity.hostOrganisation",
            extraction.hostOrganisation());
        List<String> dates = byPath.getOrDefault("eventIdentity.dates", List.of());
        Integer attendance = parseIntOrNull(firstOrNull(byPath, "audience.expectedAttendance"));
        Double budgetTotal = parseDoubleOrNull(firstOrNull(byPath, "budget.total"));

        CorporateEventNormalization.EventIdentity identity =
            new CorporateEventNormalization.EventIdentity(
                eventName, hostOrganisation, dates,
                firstOrNull(byPath, "eventIdentity.duration"),
                "CORPORATE_EVENT",
                firstOrNull(byPath, "eventIdentity.timezone"));

        CorporateEventNormalization.Audience audience =
            new CorporateEventNormalization.Audience(
                attendance,
                attendance == null ? firstOrNull(byPath, "audience.attendanceRange") : null,
                firstOrNull(byPath, "audience.audienceProfile"),
                byPath.getOrDefault("audience.audienceSegments", List.of()),
                null, null);

        CorporateEventNormalization.VenueAndSpaces venue = buildDeterministicVenue(byPath);
        CorporateEventNormalization.Budget budget = buildDeterministicBudget(byPath, budgetTotal);

        List<CorporateEventNormalization.MissingFieldItem> missingFields =
            buildDeterministicPlanningGaps(eventName, dates, attendance, venue, budget);

        return new CorporateEventNormalization(
            identity, null, audience, List.of(), venue, null, budget, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), missingFields,
            missingFields.isEmpty()
                ? List.of()
                : List.of("Please provide more details about your corporate event to improve the plan."),
            List.of(), BigDecimal.ZERO
        );
    }

    private Map<String, List<String>> indexExtractionFields(BriefExtractionResult extraction) {
        Map<String, List<String>> byPath = new HashMap<>();
        for (BriefExtractionResult.ExtractedField field : extraction.fields()) {
            if (field.fieldPath() == null || field.value() == null) continue;
            byPath.computeIfAbsent(field.fieldPath(), k -> new ArrayList<>()).add(field.value());
        }
        return byPath;
    }

    private String firstOrNull(Map<String, List<String>> byPath, String path) {
        List<String> values = byPath.get(path);
        return values == null || values.isEmpty() ? null : values.getFirst();
    }

    private String firstOrDefault(Map<String, List<String>> byPath, String path, String fallback) {
        String first = firstOrNull(byPath, path);
        return first != null ? first : fallback;
    }

    private Integer parseIntOrNull(String value) {
        if (value == null) return null;
        String digits = value.replaceAll("[^0-9-]", "").trim();
        if (digits.isEmpty() || "-".equals(digits)) return null;
        try { return Integer.parseInt(digits); }
        catch (NumberFormatException e) { return null; }
    }

    private Double parseDoubleOrNull(String value) {
        if (value == null) return null;
        String number = value.replaceAll("[^0-9.\\-]", "").trim();
        if (number.isEmpty() || "-".equals(number) || ".".equals(number)) return null;
        try { return Double.parseDouble(number); }
        catch (NumberFormatException e) { return null; }
    }

    private CorporateEventNormalization.VenueAndSpaces buildDeterministicVenue(
        Map<String, List<String>> byPath
    ) {
        String name = firstOrNull(byPath, "venueAndSpaces.venueName");
        String address = firstOrNull(byPath, "venueAndSpaces.venueAddress");
        String city = firstOrNull(byPath, "venueAndSpaces.city");
        String country = firstOrNull(byPath, "venueAndSpaces.country");
        String capacity = firstOrNull(byPath, "venueAndSpaces.capacity");
        if (name == null && address == null && city == null && country == null && capacity == null) {
            return null;
        }
        return new CorporateEventNormalization.VenueAndSpaces(
            name, address, city, country, List.of(), capacity, false, null);
    }

    private CorporateEventNormalization.Budget buildDeterministicBudget(
        Map<String, List<String>> byPath, Double total
    ) {
        String currency = firstOrNull(byPath, "budget.currency");
        String notes = firstOrNull(byPath, "budget.notes");
        List<String> categories = byPath.getOrDefault("budget.categories", List.of());
        if (total == null && currency == null && notes == null && categories.isEmpty()) {
            return null;
        }
        return new CorporateEventNormalization.Budget(
            total, currency, categories, notes, false, null);
    }

    private List<CorporateEventNormalization.MissingFieldItem> buildDeterministicPlanningGaps(
        String eventName,
        List<String> dates,
        Integer attendance,
        CorporateEventNormalization.VenueAndSpaces venue,
        CorporateEventNormalization.Budget budget
    ) {
        List<CorporateEventNormalization.MissingFieldItem> gaps = new ArrayList<>();
        if (eventName == null || eventName.isBlank()) {
            gaps.add(new CorporateEventNormalization.MissingFieldItem(
                "eventIdentity.eventName", "PLANNING", "CRITICAL",
                "What is the name of this corporate event?"));
        }
        if (dates.isEmpty()) {
            gaps.add(new CorporateEventNormalization.MissingFieldItem(
                "eventIdentity.dates", "PLANNING", "CRITICAL",
                "When will this event take place?"));
        }
        if (attendance == null) {
            gaps.add(new CorporateEventNormalization.MissingFieldItem(
                "audience.expectedAttendance", "PLANNING", "HIGH",
                "How many attendees are expected?"));
        }
        if (venue == null || venue.venueName() == null) {
            gaps.add(new CorporateEventNormalization.MissingFieldItem(
                "venueAndSpaces.venueName", "PLANNING", "HIGH",
                "Where will the event take place?"));
        }
        if (budget == null || budget.total() == null) {
            gaps.add(new CorporateEventNormalization.MissingFieldItem(
                "budget.total", "PLANNING", "HIGH",
                "What is the planning budget for this event?"));
        }
        return List.copyOf(gaps);
    }

    private PhaseScope parsePhase(String phase) {
        if (phase == null) return PhaseScope.PLANNING;
        try { return PhaseScope.valueOf(phase.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return PhaseScope.PLANNING; }
    }

    private MissingFieldSeverity parseSeverity(String severity) {
        if (severity == null) return MissingFieldSeverity.MEDIUM;
        try { return MissingFieldSeverity.valueOf(severity.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return MissingFieldSeverity.MEDIUM; }
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "{}"; }
    }

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }
}
