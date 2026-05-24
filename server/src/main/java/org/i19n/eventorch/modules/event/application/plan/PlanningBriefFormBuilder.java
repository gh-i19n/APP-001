package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefField;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefForm;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefSection;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedRisk;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedService;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public final class PlanningBriefFormBuilder {

    private static final Pattern NUMBERED_SECTION = Pattern.compile("^\\d+\\.\\s+(.+)$");
    private static final Pattern SECTION_DIVIDER = Pattern.compile("^-{3,}$");
    private static final Pattern BULLET_LINE = Pattern.compile("^[-*]\\s+.+$");
    private static final Pattern AGENDA_TIME_LINE = Pattern.compile(
        "^\\d{1,2}:\\d{2}\\s*(?:AM|PM|am|pm)?\\s*[\\u2013\\u2014-]\\s+.+$"
    );
    private static final Set<String> REQUIRED_SUMMARY_FIELDS = Set.of(
        "event_name",
        "event_type",
        "attendee_count",
        "planning_budget"
    );

    private PlanningBriefFormBuilder() {
    }

    public static PlanningBriefForm from(PlanProposal proposal) {
        List<PlanningBriefSection> sections = new ArrayList<>();
        sections.add(summarySection(proposal.briefData()));
        sections.addAll(sourceSections(proposal.rawBrief()));
        sections.add(outputSection(proposal.services(), proposal.risks()));
        return new PlanningBriefForm("PLANNING", sections.stream()
            .filter(section -> !section.fields().isEmpty())
            .toList());
    }

    public static PlanningBriefForm fromEvent(Event event, List<Service> services) {
        String rawBrief = event.getBrief() == null ? null : event.getBrief().getRawText();
        BriefInterpretation brief = new BriefInterpretation(
            event.getName(),
            event.getEventType(),
            event.getStartDate(),
            event.getEndDate(),
            event.getVenueName(),
            event.getVenueAddress(),
            event.getAttendeeCount(),
            event.getPlanningBudget(),
            event.getTimezone(),
            null,
            List.of(),
            List.of(),
            List.of(),
            rawBrief
        ).withDefaults();
        List<ProposedService> proposedServices = services == null ? List.of() : services.stream()
            .map(service -> new ProposedService(
                service.getName(),
                service.getTiming(),
                service.getBudgetPlanned(),
                service.getScheduleStart(),
                service.getScheduleEnd(),
                service.getNotes(),
                "Current planning services"
            ))
            .toList();
        return from(new PlanProposal(rawBrief, brief, proposedServices, List.of(), List.of(), List.of()));
    }

    private static PlanningBriefSection summarySection(BriefInterpretation brief) {
        List<PlanningBriefField> fields = new ArrayList<>();
        addSummaryField(fields, "event_name", "Event name", brief.eventName(), "TEXT");
        addSummaryField(fields, "event_type", "Event type", enumValue(brief.eventType()), "TEXT");
        addSummaryField(fields, "start_date", "Start date", dateValue(brief.startDate()), "DATE");
        addSummaryField(fields, "end_date", "End date", dateValue(brief.endDate()), "DATE");
        addSummaryField(fields, "venue_name", "Venue", brief.venueName(), "TEXT");
        addSummaryField(fields, "venue_address", "Venue address", brief.venueAddress(), "LONG_TEXT");
        addSummaryField(fields, "attendee_count", "Attendees", numberValue(brief.attendeeCount()), "NUMBER");
        addSummaryField(fields, "planning_budget", "Planning budget", moneyValue(brief.planningBudget()), "MONEY");
        addSummaryField(fields, "timezone", "Timezone", brief.timezone(), "TEXT");
        if (brief.description() == null || !brief.description().equals(brief.rawBrief())) {
            addSummaryField(fields, "description", "Description", brief.description(), "LONG_TEXT");
        }
        return new PlanningBriefSection(
            "planning_summary",
            "Planning summary",
            "Canonical facts interpreted from the brief for planning review.",
            fields
        );
    }

    private static List<PlanningBriefSection> sourceSections(String rawBrief) {
        return parseSections(rawBrief).stream()
            .map(PlanningBriefFormBuilder::toPlanningSection)
            .filter(section -> !section.fields().isEmpty())
            .toList();
    }

    private static PlanningBriefSection outputSection(
        List<ProposedService> services,
        List<ProposedRisk> risks
    ) {
        List<PlanningBriefField> fields = new ArrayList<>();
        if (services != null && !services.isEmpty()) {
            fields.add(new PlanningBriefField(
                "proposed_services",
                "Proposed services",
                String.join("\n", services.stream().map(ProposedService::name).toList()),
                "LIST",
                true,
                "Plan proposal",
                "Services proposed from the brief for planning review."
            ));
        }
        if (risks != null && !risks.isEmpty()) {
            fields.add(new PlanningBriefField(
                "planning_risks",
                "Planning risks",
                String.join("\n", risks.stream().map(ProposedRisk::description).toList()),
                "LIST",
                false,
                "Plan proposal",
                "Risks proposed from the brief for planning review."
            ));
        }
        return new PlanningBriefSection(
            "planning_outputs",
            "Planning outputs",
            "Planner-facing outputs generated from the brief.",
            fields
        );
    }

    private static PlanningBriefSection toPlanningSection(SectionDraft section) {
        String key = "brief_" + keyFrom(section.title());
        List<PlanningBriefField> fields = new ArrayList<>();
        List<LabeledValue> values = labeledValues(section.lines());
        for (LabeledValue value : values) {
            fields.add(new PlanningBriefField(
                key + "_" + keyFrom(value.label()),
                value.label(),
                value.value(),
                fieldTypeFor(value.label(), value.value()),
                requiredFor(value.label()),
                section.title(),
                value.sourceText()
            ));
        }

        List<String> looseContent = section.lines().stream()
            .map(String::trim)
            .filter(line -> !line.isBlank())
            .filter(line -> !SECTION_DIVIDER.matcher(line).matches())
            .filter(line -> values.stream().noneMatch(value -> value.sourceText().equals(line)))
            .filter(line -> values.stream().noneMatch(value -> line.equals(value.label() + ":")))
            .toList();
        if (!looseContent.isEmpty()) {
            fields.add(new PlanningBriefField(
                key + "_notes",
                section.title(),
                String.join("\n", looseContent),
                contentTypeFor(looseContent),
                false,
                section.title(),
                String.join("\n", looseContent)
            ));
        }

        return new PlanningBriefSection(
            key,
            titleCase(section.title()),
            descriptionFor(section.title()),
            fields
        );
    }

    private static List<SectionDraft> parseSections(String rawBrief) {
        if (rawBrief == null || rawBrief.isBlank()) {
            return List.of();
        }
        List<SectionDraft> sections = new ArrayList<>();
        SectionDraft current = new SectionDraft("Brief header", new ArrayList<>());
        for (String rawLine : rawBrief.split("\\R")) {
            String line = rawLine.trim();
            if (line.isBlank() || SECTION_DIVIDER.matcher(line).matches()) {
                continue;
            }
            String heading = headingFrom(line);
            if (heading != null) {
                if (!current.lines().isEmpty()) {
                    sections.add(current);
                }
                current = new SectionDraft(heading, new ArrayList<>());
                continue;
            }
            current.lines().add(line);
        }
        if (!current.lines().isEmpty()) {
            sections.add(current);
        }
        return List.copyOf(sections);
    }

    private static String headingFrom(String line) {
        java.util.regex.Matcher numbered = NUMBERED_SECTION.matcher(line);
        if (numbered.matches()) {
            return numbered.group(1).trim();
        }
        if (line.endsWith(":")) {
            return null;
        }
        if (line.matches(".*\\d.*")) {
            return null;
        }
        String lettersOnly = line.replaceAll("[^A-Za-z]", "");
        if (lettersOnly.length() < 4) {
            return null;
        }
        return lettersOnly.equals(lettersOnly.toUpperCase(Locale.ROOT))
            ? line
            : null;
    }

    private static List<LabeledValue> labeledValues(List<String> lines) {
        List<LabeledValue> values = new ArrayList<>();
        Set<Integer> consumedValueLines = new HashSet<>();
        for (int index = 0; index < lines.size(); index++) {
            if (consumedValueLines.contains(index)) {
                continue;
            }
            String line = lines.get(index).trim();
            if (AGENDA_TIME_LINE.matcher(line).matches()) {
                continue;
            }
            int colonIndex = line.indexOf(':');
            if (colonIndex <= 0) {
                continue;
            }
            String label = line.substring(0, colonIndex).trim();
            String value = line.substring(colonIndex + 1).trim();
            String sourceText = line;
            if (value.isBlank()) {
                ValueLookup lookup = nextValue(lines, index + 1);
                value = lookup.value();
                sourceText = lookup.sourceText();
                consumedValueLines.addAll(lookup.consumedIndexes());
            }
            if (!value.isBlank()) {
                values.add(new LabeledValue(label, value, sourceText));
            }
        }
        return List.copyOf(values);
    }

    private static ValueLookup nextValue(List<String> lines, int startIndex) {
        List<String> values = new ArrayList<>();
        List<Integer> consumedIndexes = new ArrayList<>();
        for (int index = startIndex; index < lines.size(); index++) {
            String candidate = lines.get(index).trim();
            if (candidate.isBlank()) {
                continue;
            }
            if (isStandaloneLabel(candidate)) {
                break;
            }
            values.add(candidate);
            consumedIndexes.add(index);
            if (!candidate.startsWith("-")) {
                break;
            }
        }
        return new ValueLookup(
            String.join("\n", values),
            String.join("\n", values),
            consumedIndexes
        );
    }

    private static boolean isStandaloneLabel(String value) {
        int colonIndex = value.indexOf(':');
        return colonIndex > 0 && value.substring(colonIndex + 1).trim().isBlank();
    }

    private static String descriptionFor(String title) {
        String normalized = normalize(title);
        if (normalized.contains("budget")) {
            return "Budget facts and budget-source context extracted from the brief.";
        }
        if (normalized.contains("agenda") || normalized.contains("format")) {
            return "Schedule and format inputs extracted for planning review.";
        }
        if (normalized.contains("venue") || normalized.contains("technical")) {
            return "Venue and technical planning requirements extracted from the brief.";
        }
        if (normalized.contains("risk") || normalized.contains("approval")) {
            return "Planning governance items to review before handoff.";
        }
        if (normalized.contains("deliverable") || normalized.contains("content") || normalized.contains("marketing")) {
            return "Planning deliverables and launch-support requirements extracted from the brief.";
        }
        return "Brief section content converted into reviewable planning fields.";
    }

    private static String fieldTypeFor(String label, String value) {
        String normalized = normalize(label + " " + value);
        if (normalized.contains("budget") || normalized.contains("cost") || normalized.contains("total")) {
            return "MONEY";
        }
        if (normalized.contains("attendance") || normalized.contains("capacity") || normalized.contains("count")) {
            return "NUMBER";
        }
        if (normalized.contains("date")) {
            return "DATE";
        }
        if (value.contains("\n") || value.length() > 160) {
            return "LONG_TEXT";
        }
        return "TEXT";
    }

    private static String contentTypeFor(List<String> lines) {
        boolean allListLike = lines.stream()
            .allMatch(line -> BULLET_LINE.matcher(line).matches() || AGENDA_TIME_LINE.matcher(line).matches());
        return allListLike ? "LIST" : "LONG_TEXT";
    }

    private static boolean requiredFor(String label) {
        String key = keyFrom(label);
        return REQUIRED_SUMMARY_FIELDS.contains(key)
            || key.contains("event_name")
            || key.contains("event_type")
            || key.contains("attendance")
            || key.contains("budget");
    }

    private static void addSummaryField(
        List<PlanningBriefField> fields,
        String key,
        String label,
        String value,
        String fieldType
    ) {
        if (value == null || value.isBlank()) {
            return;
        }
        fields.add(new PlanningBriefField(
            key,
            label,
            value,
            fieldType,
            REQUIRED_SUMMARY_FIELDS.contains(key),
            "Brief interpretation",
            value
        ));
    }

    private static String keyFrom(String value) {
        String normalized = normalize(value)
            .replaceAll("[^a-z0-9]+", "_")
            .replaceAll("^_+|_+$", "");
        return normalized.isBlank() ? "field" : normalized;
    }

    private static String titleCase(String value) {
        String normalized = value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
        if (normalized.isBlank()) {
            return "Brief section";
        }
        List<String> words = new ArrayList<>();
        for (String word : normalized.split("\\s+")) {
            if (word.isBlank()) {
                continue;
            }
            words.add(word.substring(0, 1).toUpperCase(Locale.ROOT) + word.substring(1));
        }
        return String.join(" ", words);
    }

    private static String normalize(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }

    private static String enumValue(Enum<?> value) {
        return value == null ? null : value.name();
    }

    private static String dateValue(LocalDate value) {
        return value == null ? null : value.toString();
    }

    private static String numberValue(Integer value) {
        return value == null ? null : value.toString();
    }

    private static String moneyValue(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }

    private record SectionDraft(String title, List<String> lines) {
    }

    private record LabeledValue(String label, String value, String sourceText) {
    }

    private record ValueLookup(String value, String sourceText, List<Integer> consumedIndexes) {
    }
}
