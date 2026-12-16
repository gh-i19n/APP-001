package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.DietaryAccommodationText;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Builds the Brief Understanding export from the current draft, mirroring
 * the document's chapter taxonomy, and renders it through the same engine
 * as the Big Idea blueprint.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BriefUnderstandingExportService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("MMM d, yyyy");

    private record ExportSection(String key, String title) {
    }

    private record ExportChapter(String title, List<ExportSection> sections) {
    }

    /**
     * Mirrors the frontend chapter/section taxonomy of the document.
     *
     * These titles are client-facing: they become the chapter headings in the
     * exported PDF/DOCX, so they must stay in sync with the `chapters` array in
     * the frontend's brief-understanding-document.tsx. Renaming a chapter in
     * one place without the other silently produces an export that disagrees
     * with what the planner and client saw on screen.
     *
     * The trailing "Assumptions and open points" chapter has no on-screen
     * chapter equivalent — the app surfaces that content as a standalone action
     * card rather than a document chapter — but it is deliberately kept here:
     * `assumptions` and `contradictions` are real top-level keys in the
     * normalization draft, and a client reading the exported document needs the
     * caveats attached to it. Chapters whose sections yield no content are
     * skipped when the model is built, so this stays absent when empty.
     */
    private static final List<ExportChapter> CHAPTERS = List.of(
            new ExportChapter("Event overview and objectives", List.of(
                    new ExportSection("eventIdentity", "Executive summary"),
                    new ExportSection("objectives", "Purpose, objectives and success"))),
            new ExportChapter("Audience and experience", List.of(
                    new ExportSection("audience", "Audience and desired response"),
                    new ExportSection("stakeholders", "Stakeholders and decision makers"),
                    new ExportSection("brandingAndSignage", "Experience, brand and creative requirements"))),
            new ExportChapter("Scope and requirements", List.of(
                    new ExportSection("programme", "Format, content and programme"),
                    new ExportSection("scope", "Scope: what's in and out"),
                    new ExportSection("venueAndSpaces", "Venue and environment"),
                    new ExportSection("avProductionAndTechnology", "Production and technology"),
                    new ExportSection("communications", "Communications"),
                    new ExportSection("registration", "Registration"))),
            new ExportChapter("Delivery and constraints", List.of(
                    new ExportSection("budget", "Budget understanding"),
                    new ExportSection("complianceAndGovernance", "Governance and compliance"),
                    new ExportSection("accessibilityAndInclusion", "Accessibility and inclusion"),
                    new ExportSection("catering", "Hospitality and catering"),
                    new ExportSection("accommodation", "Accommodation"),
                    new ExportSection("transportAndLogistics", "Transport and logistics"),
                    new ExportSection("sustainability", "Sustainability"))),
            new ExportChapter("Assumptions and open points", List.of(
                    new ExportSection("assumptions", "Assumptions"),
                    new ExportSection("contradictions", "Contradictions"))));

    private static final List<String> SUMMARY_KEYS = List.of(
            "text", "description", "question", "resolution", "name", "title", "label");

    private final BriefUnderstandingService understandingService;
    private final EventService eventService;
    private final DocxDocumentRenderer docxRenderer;
    private final PdfDocumentRenderer pdfRenderer;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public byte[] export(UUID planId, String format) {
        return resolveRenderer(format).render(buildModel(planId));
    }

    public String getContentType(String format) {
        return resolveRenderer(format).contentType();
    }

    public String getFilename(UUID planId, String format) {
        BriefUnderstandingResponse understanding = understandingService.get(planId);
        Event event = understanding != null ? loadEvent(understanding.eventId()) : null;
        String baseName = event != null && event.getName() != null
                ? event.getName().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "")
                : "event";
        return "brief-understanding-" + baseName + "." + resolveRenderer(format).fileExtension();
    }

    private ExportSectionsModel buildModel(UUID planId) {
        BriefUnderstandingResponse understanding = understandingService.get(planId);
        Event event = loadEvent(understanding.eventId());
        JsonNode draft = readDraft(planId);

        List<ExportSectionsModel.Section> sections = new ArrayList<>();
        for (ExportChapter chapter : CHAPTERS) {
            List<ExportSectionsModel.Item> items = new ArrayList<>();
            for (ExportSection section : chapter.sections()) {
                JsonNode node = draft != null ? draft.get(section.key()) : null;
                List<ExportSectionsModel.Item> sectionItems = new ArrayList<>();
                walk(node, "", sectionItems);
                if (!sectionItems.isEmpty()) {
                    items.add(ExportSectionsModel.Item.paragraph(""));
                    items.add(ExportSectionsModel.Item.field(section.title(), " "));
                    items.addAll(sectionItems);
                }
            }
            if (!items.isEmpty()) {
                sections.add(new ExportSectionsModel.Section(chapter.title(), items));
            }
        }

        return new ExportSectionsModel(
                "Brief Understanding",
                event != null ? event.getName() : null,
                event != null ? event.getEventCode() : null,
                buildDates(event),
                event != null ? event.getVenueName() : null,
                understanding.status() == BriefUnderstandingStatus.CONFIRMED ? "CONFIRMED" : null,
                sections);
    }

    /**
     * Generic walk of a section's draft JSON: scalars become field rows,
     * scalar arrays become bullet lists, object arrays become one bullet per
     * entry (summarised), nested objects flatten with a label prefix. The
     * export stays correct as the normalization schema evolves.
     */
    private void walk(JsonNode node, String prefix, List<ExportSectionsModel.Item> items) {
        if (node == null || node.isNull() || !node.isObject())
            return;
        for (Map.Entry<String, JsonNode> entry : node.properties()) {
            String key = entry.getKey();
            JsonNode value = entry.getValue();
            if (value == null || value.isNull() || key.endsWith("Json"))
                continue;
            String label = prefix.isEmpty()
                    ? humanize(key)
                    : prefix + " — " + humanize(key);
            if ("dietaryAccommodation".equals(key)) label = "Dietary needs";

            if (value.isArray()) {
                if (value.isEmpty())
                    continue;
                List<String> bullets = new ArrayList<>();
                value.forEach(element -> {
                    String bullet = element.isObject()
                            ? summarizeObject(element)
                            : element.asString();
                    if (bullet != null && !bullet.isBlank())
                        bullets.add(bullet);
                });
                if (!bullets.isEmpty()) {
                    items.add(ExportSectionsModel.Item.bullets(label, bullets));
                }
            } else if (value.isObject()) {
                walk(value, label, items);
            } else {
                String text = "dietaryAccommodation".equals(key)
                    ? DietaryAccommodationText.display(scalarText(value))
                    : scalarText(value);
                if (text != null && !text.isBlank()) {
                    items.add(ExportSectionsModel.Item.field(label, text));
                }
            }
        }
    }

    private String summarizeObject(JsonNode object) {
        for (String key : SUMMARY_KEYS) {
            JsonNode candidate = object.get(key);
            if (candidate != null && candidate.isString() && !candidate.asString().isBlank()) {
                return candidate.asString();
            }
        }
        List<String> parts = new ArrayList<>();
        for (Map.Entry<String, JsonNode> entry : object.properties()) {
            JsonNode value = entry.getValue();
            if (value == null || value.isNull() || value.isObject() || value.isArray())
                continue;
            String text = scalarText(value);
            if (text != null && !text.isBlank()) {
                parts.add(humanize(entry.getKey()) + ": " + text);
            }
        }
        return String.join("  ·  ", parts);
    }

    private String scalarText(JsonNode value) {
        if (value.isBoolean())
            return value.asBoolean() ? "Yes" : "No";
        return value.asString();
    }

    private static String humanize(String camelCase) {
        String spaced = camelCase
                .replaceAll("([a-z0-9])([A-Z])", "$1 $2")
                .replaceAll("([A-Z]+)([A-Z][a-z])", "$1 $2")
                .toLowerCase();
        return Character.toUpperCase(spaced.charAt(0)) + spaced.substring(1);
    }

    private Event loadEvent(UUID eventId) {
        if (eventId == null)
            return null;
        try {
            return eventService.findEventById(eventId);
        } catch (Exception e) {
            log.warn("Could not load event {} for export ({}).", eventId, e.getClass().getSimpleName());
            return null;
        }
    }

    private JsonNode readDraft(UUID planId) {
        try {
            String draftJson = understandingService.getDraftJson(planId);
            return draftJson != null ? objectMapper.readTree(draftJson) : null;
        } catch (Exception e) {
            log.warn("Could not read understanding draft for export ({}).", e.getClass().getSimpleName());
            return null;
        }
    }

    private static String buildDates(Event event) {
        if (event == null || event.getStartDate() == null)
            return null;
        String start = event.getStartDate().format(DATE_FMT);
        if (event.getEndDate() != null && !event.getEndDate().equals(event.getStartDate())) {
            return start + " – " + event.getEndDate().format(DATE_FMT);
        }
        return start;
    }

    private DocumentRenderer resolveRenderer(String format) {
        if ("docx".equalsIgnoreCase(format))
            return docxRenderer;
        return pdfRenderer;
    }
}
