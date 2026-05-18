package org.i19n.eventorch.modules.invitation.domain.enums;

/**
 * Outbound messaging channel for provider invitations.
 * LOGGING is the dev-only adapter that writes the message to disk and stdout.
 */
public enum MessagingChannel {

    LOGGING,
    WHATSAPP
}
