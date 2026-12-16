package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.format.DateTimeFormatter;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaExportService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("MMM d, yyyy");
    private final CorporateEventPlanRepository planRepository;
    private final EventService eventService;
    private final DocxDocumentRenderer docxRenderer;
    private final PdfDocumentRenderer pdfRenderer;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public byte[] export(UUID planId, String format) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        BigIdea bigIdea = deserializeBigIdea(plan.getBigIdeaJson());
        BigIdeaDocumentModel model = buildModel(plan, bigIdea);
        DocumentRenderer renderer = resolveRenderer(format);
        return renderer.render(model);
    }

    /** Renders the immutable Big Idea captured when a review was sent. */
    public byte[] exportSnapshot(UUID planId, String snapshotJson, String format) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        BigIdeaDocumentModel model = buildModel(plan, deserializeBigIdea(snapshotJson));
        return resolveRenderer(format).render(model);
    }

    public String getFilename(UUID planId, String format) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        String baseName = plan != null && plan.getEventName() != null
            ? plan.getEventName().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "")
            : "big-idea";
        String ext = "docx".equalsIgnoreCase(format) ? "docx" : "pdf";
        return "big-idea-blueprint-" + baseName + "." + ext;
    }

    private BigIdeaDocumentModel buildModel(CorporateEventPlan plan, BigIdea bigIdea) {
        Event event = loadEvent(plan.getEventId());
        String dates = buildDates(event);
        String venue = event != null ? event.getVenueName() : null;
        String eventCode = event != null ? event.getEventCode() : null;
        return new BigIdeaDocumentModel(plan.getEventName(), eventCode, dates, venue, bigIdea);
    }

    private BigIdea deserializeBigIdea(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, BigIdea.class);
        } catch (Exception e) {
            log.warn("Failed to deserialize BigIdea JSON ({}).", e.getClass().getSimpleName());
            return null;
        }
    }

    private Event loadEvent(UUID eventId) {
        if (eventId == null) return null;
        try {
            return eventService.findEventById(eventId);
        } catch (Exception e) {
            log.warn("Could not load event {} for export ({}).", eventId, e.getClass().getSimpleName());
            return null;
        }
    }

    private static String buildDates(Event event) {
        if (event == null || event.getStartDate() == null) return null;
        String start = event.getStartDate().format(DATE_FMT);
        if (event.getEndDate() != null && !event.getEndDate().equals(event.getStartDate())) {
            return start + " – " + event.getEndDate().format(DATE_FMT);
        }
        return start;
    }

    private DocumentRenderer resolveRenderer(String format) {
        if ("docx".equalsIgnoreCase(format)) return docxRenderer;
        return pdfRenderer;
    }
}
