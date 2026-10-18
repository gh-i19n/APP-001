package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/**
 * Canonical, event-aware deemed-acceptance math for one deliverable.
 *
 * <p>Given a preloaded deliverable and its event's start date, it returns the
 * instant at which an untouched {@code SUBMITTED} deliverable is deemed
 * accepted. The window is shaped by the deliverable's timing profile:
 * <ul>
 *   <li><b>pre-event</b> — {@code submittedAt + N days}, but never later than the
 *       event start, so pre-event work cannot silently auto-accept after the
 *       event has already relied on it;</li>
 *   <li><b>event-day</b> — {@code submittedAt + 24h} (effectively immediate);</li>
 *   <li><b>post-event</b> — {@code submittedAt + N days} (the event has passed, so
 *       no cap is needed).</li>
 * </ul>
 *
 * <p>This is a subsystem component with no repository access. Callers load the
 * deliverable and event context and pass them in. The event-start cap uses the
 * event's configured timezone; without that zone the cap remains unresolved.
 */
@Component
public class DeemedAcceptanceEvaluator {

    private final ApplicationTime applicationTime;

    public DeemedAcceptanceEvaluator(ApplicationTime applicationTime) {
        this.applicationTime = applicationTime;
    }

    private static final int EVENT_DAY_WINDOW_HOURS = 24;

    /**
     * The instant this deliverable would be deemed accepted, or empty when it is
     * not a deemed-acceptance candidate (not SUBMITTED, deemed-acceptance
     * disabled, or never submitted).
     *
     * @param eventStart the event's start date, or null when unknown (no cap)
     * @param eventTimezone the event's timezone, needed for the pre-event cap
     */
    public Optional<Instant> deemedDeadline(
        PackageDeliverable deliverable,
        LocalDate eventStart,
        String eventTimezone
    ) {
        if (deliverable.getStatus() != PackageDeliverableStatus.SUBMITTED
            || !deliverable.isDeemedAcceptanceEnabled()
            || deliverable.getSubmittedAt() == null) {
            return Optional.empty();
        }
        Instant submitted = deliverable.getSubmittedAt();
        int days = deliverable.getDeemedAcceptanceDays();
        return switch (deliverable.getTimingProfile()) {
            case EVENT_DAY -> Optional.of(submitted.plus(EVENT_DAY_WINDOW_HOURS, ChronoUnit.HOURS));
            case POST_EVENT -> Optional.of(submitted.plus(days, ChronoUnit.DAYS));
            case HYBRID -> Optional.of(submitted.plus(days, ChronoUnit.DAYS));
            case PRE_EVENT -> {
                Instant byDays = submitted.plus(days, ChronoUnit.DAYS);
                if (eventStart == null) {
                    yield Optional.of(byDays); // no cap available
                }
                if (eventTimezone == null || eventTimezone.isBlank()) {
                    yield Optional.empty();
                }
                Instant cap = applicationTime.startOfEventDay(eventStart, eventTimezone);
                // Submitted at or after event start: the cap is already in the
                // past, so fall back to the plain N-day window.
                yield Optional.of(cap.isBefore(submitted) ? byDays : earliest(byDays, cap));
            }
        };
    }

    /**
     * Whether this deliverable's deemed window has elapsed as of {@code now} —
     * i.e. the sweep should auto-accept it.
     */
    public boolean isDue(
        PackageDeliverable deliverable,
        LocalDate eventStart,
        String eventTimezone,
        Instant now
    ) {
        return deemedDeadline(deliverable, eventStart, eventTimezone)
            .map(deadline -> !now.isBefore(deadline))
            .orElse(false);
    }

    /** Returns whichever instant comes first. */
    private Instant earliest(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }
}
