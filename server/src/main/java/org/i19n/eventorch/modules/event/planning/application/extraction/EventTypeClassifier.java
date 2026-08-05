package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

/**
 * Decides whether an event is a corporate or a social one, from what the brief
 * says it is.
 *
 * <p>This is the one input that selects which catalog an event plans against,
 * so it is derived from the Understanding of the Brief rather than picked from
 * a dropdown before anyone has read the brief. A wrong guess up front silently
 * plans the event against the wrong vocabulary of workstreams and services.
 *
 * <p>A subsystem component in the sense the architecture rules mean: stateless,
 * no repository access, takes the value to classify as an argument and returns a
 * decision. Callers load and persist.
 *
 * <p><strong>Corporate is the default on purpose.</strong> The platform is
 * corporate-first, every existing event is corporate, and there is no social
 * catalog yet — so an unrecognised or absent description must land on the type
 * that has a working catalog behind it. Guessing SOCIAL_EVENT from an ambiguous
 * brief would strand the event with no services to plan from.
 */
@Component
public class EventTypeClassifier {

    /**
     * Words that mark an event as social rather than corporate.
     *
     * <p>Kept deliberately narrow. These are formats whose whole purpose is
     * personal or celebratory, where reading them as corporate would be plainly
     * wrong. Terms that cut both ways are absent by design — a "gala", an
     * "awards" night, a "party", and a "dinner" are all routinely corporate, and
     * matching them here would misclassify the ordinary case.
     */
    private static final List<String> SOCIAL_MARKERS = List.of(
        "wedding", "birthday", "anniversary", "funeral", "memorial",
        "baby shower", "bridal shower", "engagement", "graduation party",
        "christening", "bar mitzvah", "bat mitzvah", "quinceanera",
        "family reunion", "housewarming"
    );

    /**
     * Classifies the brief's own description of the event.
     *
     * @param briefEventType the {@code eventIdentity.eventType} the extraction
     *     read from the brief — free text such as "Leadership Summit" or
     *     "Wedding reception". Null or blank yields the corporate default.
     * @return the type to stamp on the event
     */
    public EventType classify(String briefEventType) {
        if (briefEventType == null || briefEventType.isBlank()) {
            return EventType.CORPORATE_EVENT;
        }
        String normalized = briefEventType.toLowerCase(Locale.ROOT);
        return SOCIAL_MARKERS.stream().anyMatch(normalized::contains)
            ? EventType.SOCIAL_EVENT
            : EventType.CORPORATE_EVENT;
    }
}
