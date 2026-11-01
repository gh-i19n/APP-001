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
    private static final Set<BriefField> LIST_FIELDS = EnumSet.of(BriefField.SUCCESS, BriefField.CORE_MESSAGES,
        BriefField.PROGRAMME, BriefField.SPEAKERS, BriefField.DELIVERABLES, BriefField.BUDGET_BREAKDOWN,
        BriefField.DEADLINES, BriefField.RISKS, BriefField.CONTINGENCIES, BriefField.ASSUMPTIONS,
        BriefField.OPEN_DECISIONS, BriefField.CONFLICTS);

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
                if (field.value() == null || field.value().isBlank()) {
                    undecided.add(label);
                    continue;
                }
                String value = documentValue(content, key, field.value());
                List<String> lines = value.lines().filter(line -> !line.isBlank())
                    .map(line -> line.replaceFirst("^\\s*(?:[-*•]\\s+|\\d+[.)]\\s+)", "")).toList();
                items.add(LIST_FIELDS.contains(key) && lines.size() > 1
                    ? ExportSectionsModel.Item.bullets(label, lines) : ExportSectionsModel.Item.field(label, value));
            }
            if (!undecided.isEmpty()) items.add(ExportSectionsModel.Item.field("Details to confirm", String.join("; ", undecided) + "."));
            if (!items.isEmpty()) sections.add(new ExportSectionsModel.Section(section.title, items));
        }
        // Saved exports are reader-facing documents. The canonical snapshot retains provenance for planning.
        var model = new ExportSectionsModel("Event brief", content.title(), "Revision " + snapshot.revision(),
            null, null, "Working brief", sections);
        if (format.equals("txt")) return new Document(plainText(model).getBytes(StandardCharsets.UTF_8), "text/plain;charset=UTF-8", "txt");
        var document = renderer.render(model, format);
        return new Document(document.bytes(), document.contentType(), document.extension());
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
                if (item.bullets() != null) item.bullets().forEach(line -> text.append("- ").append(line).append("\n"));
                else text.append(item.text()).append("\n");
                text.append("\n");
            }
        }
        return text.toString();
    }
}
