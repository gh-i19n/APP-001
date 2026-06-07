package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.BriefAnalysis;
import org.i19n.eventorch.modules.event.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannerAssumptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefIngestionService {

    private final BriefAnalysisPipeline briefAnalysisPipeline;
    private final BriefDocumentRepository documentRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record BriefIngestionResult(UUID planId, UUID documentId, UUID analysisId, int versionNumber) {}

    @Transactional
    public BriefIngestionResult ingest(
        UUID eventId,
        UUID organizationId,
        UUID userId,
        String rawText,
        String source
    ) {
        int nextVersion = (int) documentRepository.countByEventId(eventId) + 1;

        BriefDocument document = new BriefDocument();
        document.setEventId(eventId);
        document.setOrganizationId(organizationId);
        document.setVersionNumber(nextVersion);
        document.setRawText(rawText);
        document.setSource(source != null ? source : "PASTED");
        document.setCreatedBy(userId);
        documentRepository.save(document);

        BriefAnalysis analysis = new BriefAnalysis();
        analysis.setDocumentId(document.getId());
        analysis.setPipelineVersion("v1");
        analysis.setStatus("PENDING");
        analysis.setStartedAt(Instant.now());
        analysisRepository.save(analysis);

        BriefAnalysisPipeline.BriefAnalysisResult result;
        try {
            result = briefAnalysisPipeline.analyze(
                new BriefAnalysisPipeline.BriefAnalysisRequest(rawText, source));
        } catch (Exception e) {
            log.error("Brief analysis pipeline failed for document {}: {}",
                document.getId(), e.getMessage(), e);
            analysis.setStatus("FAILED");
            analysis.setCompletedAt(Instant.now());
            analysis.setUpdatedAt(Instant.now());
            analysisRepository.save(analysis);
            throw e;
        }

        analysis.setClassificationJson(serialize(result.classification()));
        analysis.setNormalizationJson(serialize(result.normalization()));
        analysis.setAssumptionsJson(serialize(result.assumptions()));
        analysis.setMissingFieldsJson(serialize(result.missingFields()));
        analysis.setStatus("COMPLETE");
        analysis.setCompletedAt(Instant.now());
        analysisRepository.save(analysis);

        CorporateEventPlan plan = planRepository
            .findFirstByEventIdOrderByCreatedAtDesc(eventId)
            .orElseGet(() -> createPlan(eventId, userId));

        applyClassification(plan, result.classification());
        plan.setAnalysisId(analysis.getId());

        if (result.classification() != null && !result.classification().isCorporateEvent()) {
            plan.setStatus(EventPlanStatus.UNSUPPORTED_EVENT_TYPE);
            plan.setUpdatedAt(Instant.now());
            planRepository.save(plan);
            throw new IllegalStateException(
                result.classification().rejectionMessage() != null
                    ? result.classification().rejectionMessage()
                    : "This event type is not supported for corporate planning."
            );
        }

        plan.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        plan.setUpdatedAt(Instant.now());

        CorporateEventNormalization normalization = result.normalization();
        if (normalization != null && normalization.eventIdentity() != null
            && normalization.eventIdentity().eventName() != null
            && !normalization.eventIdentity().eventName().isBlank()) {
            plan.setEventName(normalization.eventIdentity().eventName().trim());
        }

        planRepository.save(plan);

        persistAssumptions(plan.getId(), result.assumptions());
        persistMissingFields(plan.getId(), result.missingFields());
        syncEventFromNormalization(eventId, rawText, normalization);

        return new BriefIngestionResult(plan.getId(), document.getId(), analysis.getId(), nextVersion);
    }

    private CorporateEventPlan createPlan(UUID eventId, UUID createdBy) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setEventId(eventId);
        plan.setCategory("CORPORATE_EVENT");
        plan.setCreatedBy(createdBy);
        plan.setStatus(EventPlanStatus.DRAFT);
        return planRepository.save(plan);
    }

    private void applyClassification(CorporateEventPlan plan, CorporateEventClassification c) {
        if (c == null) return;
        if (c.category() != null) plan.setCategory(c.category());
        if (c.primarySubtype() != null) {
            try {
                plan.setPrimarySubtype(CorporateEventSubtype.valueOf(c.primarySubtype()));
            } catch (IllegalArgumentException e) {
                log.warn("Unknown primary subtype: {}", c.primarySubtype());
            }
        }
        plan.setSecondarySubtypes(serialize(c.secondarySubtypes()));
        plan.setClassificationConfidence(c.confidence());
        plan.setClassificationReason(c.reason());
    }

    private void syncEventFromNormalization(
        UUID eventId,
        String rawText,
        CorporateEventNormalization normalization
    ) {
        if (eventId == null || normalization == null) return;
        Event event = eventRepository.findById(eventId).orElse(null);
        if (event == null || event.isGraphLocked()) return;

        CorporateEventNormalization.EventIdentity identity = normalization.eventIdentity();
        CorporateEventNormalization.VenueAndSpaces venue = normalization.venueAndSpaces();
        CorporateEventNormalization.Audience audience = normalization.audience();
        CorporateEventNormalization.Budget budget = normalization.budget();

        List<LocalDate> dates = parseDates(identity != null ? identity.dates() : null);
        LocalDate startDate = dates.isEmpty() ? null : dates.getFirst();
        LocalDate endDate = dates.size() > 1 ? dates.getLast() : null;

        event.applyBrief(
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
            .filter(Objects::nonNull)
            .sorted()
            .toList();
    }

    private LocalDate tryParseDate(String value) {
        try { return LocalDate.parse(value.trim()); }
        catch (DateTimeParseException e) { return null; }
    }

    private String buildVenueAddress(CorporateEventNormalization.VenueAndSpaces venue) {
        if (venue == null) return null;
        StringBuilder sb = new StringBuilder();
        if (venue.venueAddress() != null && !venue.venueAddress().isBlank())
            sb.append(venue.venueAddress().trim());
        if (venue.city() != null && !venue.city().isBlank()) {
            if (!sb.isEmpty()) sb.append(", ");
            sb.append(venue.city().trim());
        }
        if (venue.country() != null && !venue.country().isBlank()) {
            if (!sb.isEmpty()) sb.append(", ");
            sb.append(venue.country().trim());
        }
        return sb.isEmpty() ? null : sb.toString();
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
        Map<String, MissingField> existingByPath = new HashMap<>();
        for (MissingField field : missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId)) {
            existingByPath.putIfAbsent(field.getFieldPath(), field);
        }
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
            copyAssignment(existingByPath.get(item.fieldPath()), mf);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private void copyAssignment(MissingField source, MissingField target) {
        if (source == null) return;
        target.setAssignedTo(source.getAssignedTo());
        target.setAssignedBy(source.getAssignedBy());
        target.setAssignedAt(source.getAssignedAt());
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
}
