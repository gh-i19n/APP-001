package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefField;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefForm;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefSection;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

public final class PlanningBriefFormBuilder {

    private static final Set<String> REQUIRED_SUMMARY_FIELDS = Set.of(
        "event_name", "event_type", "attendee_count", "planning_budget"
    );

    private PlanningBriefFormBuilder() {
    }

    public static PlanningBriefForm fromEvent(Event event, List<Service> services) {
        List<PlanningBriefSection> sections = new ArrayList<>();
        sections.add(summarySection(event));
        return new PlanningBriefForm("PLANNING", sections);
    }

    private static PlanningBriefSection summarySection(Event event) {
        List<PlanningBriefField> fields = new ArrayList<>();
        addField(fields, "event_name", "Event name", event.getName(), "TEXT");
        addField(fields, "event_type", "Event type",
            event.getEventType() != null ? event.getEventType().name() : null, "TEXT");
        addField(fields, "start_date", "Start date", dateValue(event.getStartDate()), "DATE");
        addField(fields, "end_date", "End date", dateValue(event.getEndDate()), "DATE");
        addField(fields, "venue_name", "Venue", event.getVenueName(), "TEXT");
        addField(fields, "venue_address", "Venue address", event.getVenueAddress(), "LONG_TEXT");
        addField(fields, "attendee_count", "Attendees",
            event.getAttendeeCount() != null ? event.getAttendeeCount().toString() : null, "NUMBER");
        addField(fields, "planning_budget", "Planning budget",
            event.getPlanningBudget() != null ? event.getPlanningBudget().toPlainString() : null, "MONEY");
        addField(fields, "timezone", "Timezone", event.getTimezone(), "TEXT");
        addField(fields, "description", "Description", event.getDescription(), "LONG_TEXT");
        return new PlanningBriefSection(
            "planning_summary",
            "Planning summary",
            "Canonical facts from the event for planning review.",
            fields
        );
    }

    private static void addField(
        List<PlanningBriefField> fields, String key, String label, String value, String fieldType
    ) {
        if (value == null || value.isBlank()) return;
        fields.add(new PlanningBriefField(
            key, label, value, fieldType,
            REQUIRED_SUMMARY_FIELDS.contains(key),
            "Event record", value
        ));
    }

    private static String dateValue(LocalDate value) {
        return value == null ? null : value.toString();
    }
}
