package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class FieldImpactRegistry {

    private static final Map<String, FieldImpact> FIELD_MAP = Map.ofEntries(
        entry("attendeeCount", Set.of(
            ServiceCategory.VENUE_AND_SPACE,
            ServiceCategory.CATERING_AND_HOSPITALITY,
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT,
            ServiceCategory.SECURITY_AND_ACCESS_CONTROL,
            ServiceCategory.ACCOMMODATION,
            ServiceCategory.TRANSPORT_AND_LOGISTICS
        ), "recalculateCapacity", "Attendee count change affects capacity requirements"),

        entry("startDate", Set.of(
            ServiceCategory.VENUE_AND_SPACE,
            ServiceCategory.ACCOMMODATION,
            ServiceCategory.TRANSPORT_AND_LOGISTICS,
            ServiceCategory.PROGRAMME_AND_CONTENT
        ), "reschedule", "Date change affects scheduling and booking"),

        entry("endDate", Set.of(
            ServiceCategory.VENUE_AND_SPACE,
            ServiceCategory.ACCOMMODATION,
            ServiceCategory.TRANSPORT_AND_LOGISTICS,
            ServiceCategory.PROGRAMME_AND_CONTENT
        ), "reschedule", "Date change affects scheduling and booking"),

        entry("planningBudget", Set.of(
            ServiceCategory.VENUE_AND_SPACE,
            ServiceCategory.CATERING_AND_HOSPITALITY,
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT,
            ServiceCategory.SECURITY_AND_ACCESS_CONTROL,
            ServiceCategory.ACCOMMODATION,
            ServiceCategory.TRANSPORT_AND_LOGISTICS,
            ServiceCategory.AV_AND_PRODUCTION,
            ServiceCategory.BRANDING_AND_SIGNAGE
        ), "recalculateBudget", "Budget change affects all procurement decisions"),

        entry("venueName", Set.of(
            ServiceCategory.VENUE_AND_SPACE,
            ServiceCategory.CATERING_AND_HOSPITALITY,
            ServiceCategory.BRANDING_AND_SIGNAGE,
            ServiceCategory.TRANSPORT_AND_LOGISTICS
        ), "flagForReview", "Venue change requires re-evaluation of logistics and branding")
    );

    public FieldImpact forField(String fieldPath) {
        return FIELD_MAP.getOrDefault(fieldPath, FieldImpact.NONE);
    }

    public Set<String> allTrackedFields() {
        return FIELD_MAP.keySet();
    }

    public record FieldImpact(
        Set<ServiceCategory> affectedCategories,
        String reEvaluationStrategy,
        String description
    ) {
        public static final FieldImpact NONE = new FieldImpact(
            Set.of(), "none", "No downstream impact");

        public boolean hasImpact() {
            return !affectedCategories.isEmpty();
        }
    }

    private static Map.Entry<String, FieldImpact> entry(
        String fieldPath,
        Set<ServiceCategory> categories,
        String strategy,
        String description
    ) {
        return Map.entry(fieldPath, new FieldImpact(categories, strategy, description));
    }
}
