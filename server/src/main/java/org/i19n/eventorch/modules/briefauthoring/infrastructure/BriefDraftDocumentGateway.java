package org.i19n.eventorch.modules.briefauthoring.infrastructure;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService.Snapshot;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftExportPort;
import org.i19n.eventorch.modules.briefauthoring.domain.*;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.*;
import org.springframework.stereotype.Component;
import java.nio.charset.StandardCharsets;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Component
@RequiredArgsConstructor
public class BriefDraftDocumentGateway implements BriefDraftExportPort {
    private final SectionDocumentExportService renderer;

    public Document export(Snapshot snapshot, String format) {
        BriefContent content = snapshot.content().upgraded();
        List<ExportSectionsModel.Section> sections = new ArrayList<>();
        for (BriefSection section : BriefSection.values()) {
            List<ExportSectionsModel.Item> items = new ArrayList<>();
            List<String> undecided = new ArrayList<>();
            for (BriefField key : section.fields) {
                var field = content.field(key).orElseThrow();
                if (key == BriefField.CONFLICTS && field.value() == null) continue;
                if (field.disposition() == BriefContent.Disposition.NOT_APPLICABLE) continue;
                String label = documentLabel(key);
                // Readers and the intake engine need the decision status, not AI provenance.
                if (field.disposition() == BriefContent.Disposition.PROPOSED) label = "Proposed: " + label;
                if (field.value() == null || field.value().isBlank()) {
                    undecided.add(label);
                    continue;
                }
                String value = documentValue(content, key, field.value());
                items.addAll(documentItems(key, label.equals(section.title) ? null : label, value));
            }
            if (!undecided.isEmpty()) items.add(0, ExportSectionsModel.Item.field("Details to confirm", String.join("; ", undecided) + "."));
            if (!items.isEmpty()) sections.add(new ExportSectionsModel.Section(section.title, items));
        }
        // Saved exports are reader-facing documents. The canonical snapshot retains provenance for planning.
        var model = new ExportSectionsModel("Event brief", content.title(), "Revision " + snapshot.revision(),
            null, null, "For review", sections, overview(content));
        if (format.equals("txt")) return new Document(plainText(model).getBytes(StandardCharsets.UTF_8), "text/plain;charset=UTF-8", "txt");
        var document = renderer.render(model, format);
        return new Document(document.bytes(), document.contentType(), document.extension());
    }

    private static ExportSectionsModel.Overview overview(BriefContent content) {
        List<ExportSectionsModel.Fact> facts = new ArrayList<>();
        for (BriefField key : List.of(BriefField.START_DATE, BriefField.VENUE, BriefField.ONSITE_COUNT, BriefField.BUDGET)) {
            var field = content.field(key).orElseThrow();
            String value = field.value();
            String display = field.disposition() == BriefContent.Disposition.NOT_APPLICABLE ? "Not applicable"
                : value == null ? "To be confirmed" : (field.usable() ? "" : "Proposed: ") + documentValue(content, key, value);
            facts.add(new ExportSectionsModel.Fact(documentLabel(key), excerpt(display, 180)));
        }
        String purpose = content.field(BriefField.PURPOSE).map(BriefContent.Field::value).orElse(null);
        // A source excerpt, never an independently generated assertion. Full wording remains in the body.
        String summary = purpose == null ? "The event purpose is awaiting confirmation." : openingParagraph(purpose);
        List<String> pending = new ArrayList<>();
        for (BriefField key : List.of(BriefField.START_DATE, BriefField.VENUE, BriefField.ONSITE_COUNT, BriefField.BUDGET, BriefField.CURRENCY)) {
            var field = content.field(key).orElseThrow();
            if (field.disposition() != BriefContent.Disposition.NOT_APPLICABLE && !field.usable()) pending.add(documentLabel(key).toLowerCase(Locale.ROOT));
        }
        String organization = content.supplied(BriefField.HOST);
        String title = content.title();
        if (organization != null && title.startsWith(organization + " ")) title = title.substring(organization.length()).strip();
        return new ExportSectionsModel.Overview(organization, title, summary, facts,
            pending.isEmpty() ? "Review the proposed scope, delivery responsibilities and open decisions before authorising commitments."
                : "Confirm " + String.join(", ", pending) + ". Review the proposed scope and responsibilities before authorising commitments.");
    }

    private static String openingParagraph(String value) {
        String paragraph = value.strip().split("\\R\\s*\\R", 2)[0].replace('\n', ' ').replace('\r', ' ');
        if (paragraph.length() <= 600) return paragraph;
        int end = paragraph.lastIndexOf(". ", 600);
        return end > 150 ? paragraph.substring(0, end + 1) : excerpt(paragraph, 570);
    }

    private static String excerpt(String value, int limit) {
        if (value.length() <= limit) return value;
        int word = value.lastIndexOf(' ', limit);
        return value.substring(0, word > 0 ? word : limit) + "…";
    }

    /** Preserve prose as prose and turn only recognised repeated records into tables. */
    private static List<ExportSectionsModel.Item> documentItems(BriefField key, String label, String value) {
        List<ExportSectionsModel.Item> items = new ArrayList<>();
        List<String> prose = new ArrayList<>(), bullets = new ArrayList<>();
        List<List<String>> rows = new ArrayList<>();
        for (String raw : value.split("\\R", -1)) {
            String line = raw.strip();
            boolean bullet = line.matches("^(?:[-*•]\\s+|\\d+[.)]\\s+).*" );
            String clean = line.replaceFirst("^(?:[-*•]\\s+|\\d+[.)]\\s+)", "");
            List<String> cells = Arrays.stream(clean.split("\\|", -1)).map(String::strip).toList();
            var row = tableRow(key, cells);
            if (row != null) {
                flushText(items, prose, bullets);
                rows.add(row);
            } else {
                if (!rows.isEmpty()) { items.add(ExportSectionsModel.Item.table(null, table(key, rows))); rows = new ArrayList<>(); }
                if (bullet) {
                    if (!prose.isEmpty()) flushText(items, prose, bullets);
                    bullets.add(clean);
                } else {
                    if (!bullets.isEmpty()) flushText(items, prose, bullets);
                    prose.add(raw);
                }
            }
        }
        flushText(items, prose, bullets);
        if (!rows.isEmpty()) items.add(ExportSectionsModel.Item.table(null, table(key, rows)));
        if (!items.isEmpty()) {
            var first = items.getFirst();
            items.set(0, new ExportSectionsModel.Item(label, first.text(), first.bullets(), first.table()));
        }
        return items;
    }

    private static void flushText(List<ExportSectionsModel.Item> items, List<String> prose, List<String> bullets) {
        String text = String.join("\n", prose).strip();
        if (!text.isBlank()) items.add(ExportSectionsModel.Item.paragraph(text));
        if (!bullets.isEmpty()) items.add(ExportSectionsModel.Item.bullets(null, List.copyOf(bullets)));
        prose.clear(); bullets.clear();
    }

    private static List<String> tableRow(BriefField key, List<String> c) {
        return switch (key) {
            case SUCCESS -> c.size() == 6 ? List.of(c.get(0) + "\nMeasure: " + c.get(1), c.get(2) + "\nEvidence: " + c.get(3), c.get(4) + "\nTiming: " + c.get(5)) : null;
            case PROGRAMME -> c.size() == 4 ? List.of(c.get(0), c.get(1) + "\nOutcome: " + c.get(2), c.get(3)) : null;
            case DELIVERABLES -> c.size() == 4 ? List.of(c.get(0), c.get(1) + "\nMilestone: " + c.get(2), c.get(3)) : null;
            case RISKS -> c.size() == 5 ? List.of(c.get(0) + "\nImpact: " + c.get(1), c.get(2), c.get(3) + "\n" + c.get(4)) : null;
            case OPEN_DECISIONS -> c.size() == 4 ? List.of(c.get(0), c.get(1) + "\nTiming: " + c.get(2), c.get(3)) : null;
            case DEADLINES -> c.size() == 2 ? c : null;
            default -> null;
        };
    }

    private static ExportSectionsModel.Table table(BriefField key, List<List<String>> rows) {
        List<String> headers = switch (key) {
            case SUCCESS -> List.of("Outcome and measure", "Target and evidence", "Responsibility and timing");
            case PROGRAMME -> List.of("Phase", "Session and intended outcome", "Proposed lead");
            case DELIVERABLES -> List.of("Deliverable", "Owner and milestone", "Acceptance evidence");
            case RISKS -> List.of("Risk and impact", "Prevention", "Owner and escalation");
            case OPEN_DECISIONS -> List.of("Decision", "Responsibility and timing", "Dependencies");
            case DEADLINES -> List.of("Milestone", "Timing and dependency");
            default -> throw new IllegalArgumentException("Unsupported document table");
        };
        List<Integer> widths = key == BriefField.DEADLINES ? List.of(46, 54)
            : key == BriefField.PROGRAMME ? List.of(22, 50, 28) : List.of(35, 35, 30);
        return new ExportSectionsModel.Table(headers, widths, rows);
    }

    private static String documentLabel(BriefField key) {
        return switch (key) {
            case EVENT_NAME -> "Event name";
            case START_DATE -> "Start date";
            case END_DATE -> "End date";
            case TIMEZONE -> "Timezone";
            case VENUE -> "Venue";
            case ONSITE_COUNT -> "Expected onsite attendees";
            case ONLINE_COUNT -> "Expected online attendees";
            case BUDGET -> "Planning budget";
            case CURRENCY -> "Budget currency";
            default -> key.label;
        };
    }

    private static String documentValue(BriefContent content, BriefField key, String value) {
        try {
            if (key == BriefField.START_DATE || key == BriefField.END_DATE)
                return LocalDate.parse(value).format(DateTimeFormatter.ofPattern("d MMMM uuuu", Locale.UK));
            if (key == BriefField.BUDGET) {
                BigDecimal amount = new BigDecimal(value);
                NumberFormat number = NumberFormat.getNumberInstance(Locale.UK);
                number.setMaximumFractionDigits(Math.max(2, amount.scale()));
                String currency = content.supplied(BriefField.CURRENCY);
                return (currency == null ? "" : currency + " ") + number.format(amount);
            }
        } catch (IllegalArgumentException | java.time.format.DateTimeParseException ignored) {
            // Preserve non-normalized historical values rather than changing their meaning.
        }
        return value;
    }

    private static String plainText(ExportSectionsModel model) {
        StringBuilder text = new StringBuilder(model.eventName()).append("\n")
            .append(model.documentTitle()).append(" | ").append(model.eventCode()).append(" | ").append(model.statusChip()).append("\n");
        int number = 0;
        for (var section : model.sections()) {
            text.append("\n").append(++number).append(". ").append(section.title()).append("\n\n");
            for (var item : section.items()) {
                if (item.label() != null) text.append(item.label()).append("\n");
                if (item.table() != null) {
                    text.append(String.join(" | ", item.table().columns())).append("\n");
                    item.table().rows().forEach(row -> text.append(String.join(" | ", row)).append("\n"));
                } else if (item.bullets() != null) item.bullets().forEach(line -> text.append("- ").append(line).append("\n"));
                else text.append(item.text()).append("\n");
                text.append("\n");
            }
        }
        return text.toString();
    }
}
