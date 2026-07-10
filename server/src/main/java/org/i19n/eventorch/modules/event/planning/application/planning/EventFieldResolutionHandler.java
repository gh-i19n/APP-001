package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@Slf4j
public class EventFieldResolutionHandler implements ResolutionHandler {

    private static final Set<String> SUPPORTED_FIELDS = Set.of(
        "name",
        "attendeeCount",
        "planningBudget",
        "startDate",
        "endDate",
        "venueName",
        "venueAddress",
        "description",
        "corporateClient",
        "leadPlannerName",
        "timezone",
        "planningCurrency",
        "planningDeadline"
    );

    @Override
    public boolean supports(PlanningIssue issue) {
        return issue.getFieldPath() != null && SUPPORTED_FIELDS.contains(issue.getFieldPath());
    }

    @Override
    public ResolutionExecutionResult resolve(
        Event event,
        PlanningIssue issue,
        ResolutionAnswer answer
    ) {
        try {
            String fieldPath = issue.getFieldPath();
            Object value = answer.value();
            if ("startDate".equals(fieldPath) || "endDate".equals(fieldPath)) {
                return resolveEventDates(event, fieldPath, value);
            }
            boolean changed = switch (fieldPath) {
                case "name" -> applyString(value, event.getName(), event::rename);
                case "attendeeCount" -> applyInteger(value, event);
                case "planningBudget" -> applyMoney(value, event);
                case "venueName" -> applyString(value, event.getVenueName(), event::setVenueName);
                case "venueAddress" -> applyString(value, event.getVenueAddress(), event::setVenueAddress);
                case "description" -> applyString(value, event.getDescription(), event::setDescription);
                case "corporateClient" -> applyString(value, event.getCorporateClient(), event::setCorporateClient);
                case "leadPlannerName" -> applyString(value, event.getLeadPlannerName(), event::setLeadPlannerName);
                case "timezone" -> applyString(value, event.getTimezone(), event::setTimezone);
                case "planningCurrency" -> applyString(value, event.getPlanningCurrency(), event::setPlanningCurrency);
                case "planningDeadline" -> applyDate(value, event.getPlanningDeadline(), event::setPlanningDeadline);
                default -> false;
            };
            return changed
                ? new ResolutionExecutionResult(
                    List.of(fieldPath),
                    recalculationsFor(fieldPath),
                    List.of("event", "planningSnapshot", "briefUnderstanding"),
                    List.of()
                )
                : new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
        } catch (Exception exception) {
            log.warn("Failed to apply event field resolution for {}: {}",
                issue.getFieldPath(), exception.getMessage());
            return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
        }
    }

    private boolean applyInteger(Object value, Event event) {
        Integer count = coerceInteger(value);
        if (count == null || count <= 0 || count.equals(event.getAttendeeCount())) {
            return false;
        }
        event.setAttendeeCount(count);
        return true;
    }

    private boolean applyMoney(Object value, Event event) {
        BigDecimal budget = coerceBigDecimal(value);
        if (budget == null
            || budget.compareTo(BigDecimal.ZERO) <= 0
            || (event.getPlanningBudget() != null
                && event.getPlanningBudget().compareTo(budget) == 0)) {
            return false;
        }
        event.setPlanningBudget(budget);
        return true;
    }

    /**
     * Event dates are one fact (a range), not two independent fields. A date
     * decision may carry the whole range (e.g. the brief's
     * ["2027-09-15", "2027-09-17"]) — then both bounds are applied. A single
     * date that would invert the range clears the stale opposite bound and
     * asks for it again, instead of persisting an impossible schedule that
     * only the database chk_dates constraint would reject (as an opaque 409).
     */
    private ResolutionExecutionResult resolveEventDates(
        Event event,
        String fieldPath,
        Object value
    ) {
        List<LocalDate> dates = extractDates(value);
        if (dates.isEmpty()) {
            return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
        }
        boolean startSide = "startDate".equals(fieldPath);
        List<String> updated = new java.util.ArrayList<>();
        List<FollowUpIssue> followUps = new java.util.ArrayList<>();
        if (dates.size() > 1) {
            if (!dates.getFirst().equals(event.getStartDate())) {
                event.setStartDate(dates.getFirst());
                updated.add("startDate");
            }
            if (!dates.getLast().equals(event.getEndDate())) {
                event.setEndDate(dates.getLast());
                updated.add("endDate");
            }
        } else if (startSide) {
            if (dates.getFirst().equals(event.getStartDate())) {
                return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
            }
            event.setStartDate(dates.getFirst());
            updated.add("startDate");
        } else {
            if (dates.getFirst().equals(event.getEndDate())) {
                return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
            }
            event.setEndDate(dates.getFirst());
            updated.add("endDate");
        }
        if (event.datesInverted()) {
            if (startSide) {
                event.setEndDate(null);
                updated.add("endDate");
                followUps.add(new FollowUpIssue("endDate",
                    "The confirmed start date is after the previous end date. When does the event end?",
                    PlanningIssue.PlanningIssueSeverity.MEDIUM));
            } else {
                event.setStartDate(null);
                updated.add("startDate");
                followUps.add(new FollowUpIssue("startDate",
                    "The confirmed end date is before the previous start date. When does the event start?",
                    PlanningIssue.PlanningIssueSeverity.MEDIUM));
            }
        }
        if (updated.isEmpty()) {
            return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
        }
        return new ResolutionExecutionResult(
            List.copyOf(updated),
            recalculationsFor(fieldPath),
            List.of("event", "planningSnapshot", "briefUnderstanding"),
            List.copyOf(followUps)
        );
    }

    private static final java.util.regex.Pattern ISO_DATE =
        java.util.regex.Pattern.compile("\\d{4}-\\d{2}-\\d{2}");

    private List<LocalDate> extractDates(Object value) {
        if (value == null) return List.of();
        if (value instanceof LocalDate date) return List.of(date);
        java.util.regex.Matcher matcher = ISO_DATE.matcher(value.toString());
        java.util.TreeSet<LocalDate> found = new java.util.TreeSet<>();
        while (matcher.find()) {
            try {
                found.add(LocalDate.parse(matcher.group()));
            } catch (Exception ignored) {
                // non-date match, skip
            }
        }
        return List.copyOf(found);
    }

    private boolean applyDate(
        Object value,
        LocalDate existing,
        java.util.function.Consumer<LocalDate> setter
    ) {
        LocalDate date = coerceDate(value);
        if (date == null || date.equals(existing)) {
            return false;
        }
        setter.accept(date);
        return true;
    }

    private boolean applyString(
        Object value,
        String existing,
        java.util.function.Consumer<String> setter
    ) {
        String text = coerceString(value);
        if (text == null || text.isBlank()) {
            return false;
        }
        String trimmed = text.trim();
        if (trimmed.equals(existing)) {
            return false;
        }
        setter.accept(trimmed);
        return true;
    }

    private Integer coerceInteger(Object value) {
        if (value instanceof Integer integer) return integer;
        if (value instanceof Number number) return number.intValue();
        if (value instanceof String text) {
            try {
                return Integer.parseInt(text.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private BigDecimal coerceBigDecimal(Object value) {
        if (value instanceof BigDecimal decimal) return decimal;
        if (value instanceof Number number) return new BigDecimal(number.toString());
        if (value instanceof String text) {
            try {
                return new BigDecimal(text.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private LocalDate coerceDate(Object value) {
        if (value instanceof LocalDate date) return date;
        if (value instanceof String text) {
            String trimmed = text.trim();
            try {
                return LocalDate.parse(trimmed);
            } catch (Exception ignored) {
                if (trimmed.length() >= 10) {
                    try {
                        return LocalDate.parse(trimmed.substring(0, 10));
                    } catch (Exception nestedIgnored) {
                        return null;
                    }
                }
                return null;
            }
        }
        return null;
    }

    private String coerceString(Object value) {
        return value == null ? null : value.toString();
    }

    private List<String> recalculationsFor(String fieldPath) {
        return switch (fieldPath) {
            case "attendeeCount" ->
                List.of("venue", "catering", "registration", "security", "accommodation", "transport");
            case "planningBudget" -> List.of("allServices");
            case "startDate", "endDate", "planningDeadline" ->
                List.of("venue", "accommodation", "transport", "programme");
            case "venueName", "venueAddress" -> List.of("venue", "catering", "branding", "logistics");
            default -> List.of();
        };
    }
}
