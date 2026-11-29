package org.i19n.eventorch.shared.util.time;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.DateTimeException;
import java.util.Objects;
import java.util.Optional;

/** Central source for server instants and event-local calendar rules. */
@Component
public final class ApplicationTime {

    private final Clock clock;

    public ApplicationTime(Clock clock) {
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    /** UTC-backed instance for legacy direct-construction callers outside Spring. */
    public static ApplicationTime systemUtc() {
        return new ApplicationTime(Clock.systemUTC());
    }

    /** Returns the current absolute instant from the configured application clock. */
    public Instant now() {
        return clock.instant();
    }

    /** Returns the current UTC calendar date for server-wide, non-event rules. */
    public LocalDate today() {
        return today(now());
    }

    /** Resolves the UTC calendar date for a captured application instant. */
    public LocalDate today(Instant asOf) {
        return LocalDate.ofInstant(Objects.requireNonNull(asOf, "asOf"), ZoneOffset.UTC);
    }

    /** Returns the current calendar date in an event's configured timezone. */
    public LocalDate todayForEvent(Event event) {
        return todayForEvent(event, now());
    }

    /** Resolves the event-local calendar date for a captured application instant. */
    public LocalDate todayForEvent(Event event, Instant asOf) {
        return LocalDate.ofInstant(Objects.requireNonNull(asOf, "asOf"), requireEventZone(event));
    }

    /** Returns no date when event-local evaluation cannot be made safely. */
    public Optional<LocalDate> todayForEventIfKnown(Event event) {
        return todayForEventIfKnown(event, now());
    }

    /** Returns no date when event-local evaluation cannot be made safely at this instant. */
    public Optional<LocalDate> todayForEventIfKnown(Event event, Instant asOf) {
        if (!hasValidEventTimezone(event)) {
            return Optional.empty();
        }
        return Optional.of(todayForEvent(event, asOf));
    }

    /** Whether the event has a usable IANA timezone for calendar-date rules. */
    public boolean hasValidEventTimezone(Event event) {
        if (event == null || event.getTimezone() == null || event.getTimezone().isBlank()) {
            return false;
        }
        try {
            requireEventZone(event);
            return true;
        } catch (IllegalStateException exception) {
            return false;
        }
    }

    /** A date-only deadline remains valid for its entire event-local calendar day. */
    public boolean deadlineHasPassed(LocalDate deadline, Event event) {
        return deadline != null && deadline.isBefore(todayForEvent(event));
    }

    /** Resolves the event timezone without substituting the server or viewer zone. */
    public ZoneId requireEventZone(Event event) {
        if (event == null || event.getTimezone() == null || event.getTimezone().isBlank()) {
            throw new IllegalStateException(
                "The event timezone is not set. Ask an event planner to set it before evaluating this date.");
        }
        try {
            return ZoneId.of(event.getTimezone());
        } catch (DateTimeException exception) {
            throw new IllegalStateException(
                "The event timezone is invalid. Ask an event planner to correct it before evaluating this date.",
                exception);
        }
    }

    /** Converts an event-local date boundary to its corresponding absolute instant. */
    public Instant startOfEventDay(LocalDate date, Event event) {
        return date.atStartOfDay(requireEventZone(event)).toInstant();
    }

    /** Converts a date boundary using a stored event zone when only the zone is projected. */
    public Instant startOfEventDay(LocalDate date, String eventTimezone) {
        if (eventTimezone == null || eventTimezone.isBlank()) {
            throw new IllegalStateException(
                "The event timezone is not set. Ask an event planner to set it before evaluating this date.");
        }
        try {
            return date.atStartOfDay(ZoneId.of(eventTimezone)).toInstant();
        } catch (DateTimeException exception) {
            throw new IllegalStateException(
                "The event timezone is invalid. Ask an event planner to correct it before evaluating this date.",
                exception);
        }
    }
}
