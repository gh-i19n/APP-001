package org.i19n.eventorch.modules.identity.application;

import java.time.Duration;
import java.util.UUID;

/**
 * Published inside {@link PasswordResetService#requestReset} once a new reset
 * link has been saved. It carries the RAW token because the email is the only
 * place that token may ever go — the event is in-memory only (never persisted
 * or logged), and {@link PasswordResetEmailListener} turns it into the email
 * after the database transaction commits.
 */
record PasswordResetRequestedEvent(
    UUID userId,
    String email,
    String firstName,
    String rawToken,
    Duration validFor
) {

    /** Redacts the token so an accidental log line or debugger print never exposes it. */
    @Override
    public String toString() {
        return "PasswordResetRequestedEvent[userId=" + userId + ", rawToken=<redacted>]";
    }
}
