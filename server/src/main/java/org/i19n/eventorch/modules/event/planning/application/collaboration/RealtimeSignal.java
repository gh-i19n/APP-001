package org.i19n.eventorch.modules.event.planning.application.collaboration;

import java.util.UUID;

/**
 * A tech-agnostic "something changed" signal published by the application
 * after a collaboration mutation. An infrastructure listener forwards it to
 * connected SSE clients after commit; the client refetches the affected
 * queries. Carries no payload — the data itself still travels over the
 * authenticated REST API.
 *
 * @param eventId     the event whose subscribers should be nudged
 * @param topic       what changed ("activity" event-wide, "notification" for one recipient)
 * @param recipientId when non-null, only this user's streams receive it
 */
public record RealtimeSignal(UUID eventId, String topic, UUID recipientId) {

    public static final String TOPIC_ACTIVITY = "activity";
    public static final String TOPIC_NOTIFICATION = "notification";
    /** A client's review/approval decision on the portal (event-wide). */
    public static final String TOPIC_REVIEW = "review";
    /** A package discussion or package-scoped lifecycle fact changed. */
    public static final String TOPIC_PACKAGE_COLLABORATION = "package-collaboration";

    public static RealtimeSignal activity(UUID eventId) {
        return new RealtimeSignal(eventId, TOPIC_ACTIVITY, null);
    }

    public static RealtimeSignal notification(UUID eventId, UUID recipientId) {
        return new RealtimeSignal(eventId, TOPIC_NOTIFICATION, recipientId);
    }

    public static RealtimeSignal review(UUID eventId) {
        return new RealtimeSignal(eventId, TOPIC_REVIEW, null);
    }

    /** Nudges package feeds while REST remains the authoritative data path. */
    public static RealtimeSignal packageCollaboration(UUID eventId) {
        return new RealtimeSignal(eventId, TOPIC_PACKAGE_COLLABORATION, null);
    }
}
