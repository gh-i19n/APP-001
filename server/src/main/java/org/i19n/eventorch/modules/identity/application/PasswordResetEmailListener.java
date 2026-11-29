package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Sends the "reset your password" email for a {@link PasswordResetRequestedEvent}.
 *
 * <p>Two timing choices matter here:
 * <ul>
 *   <li>{@code AFTER_COMMIT} — the email only goes out once the token row is
 *       really saved, so a link is never emailed for a rolled-back token.</li>
 *   <li>A virtual thread — the HTTP request returns without waiting on the
 *       email provider, so the request endpoint responds in the same time for
 *       registered and unregistered emails (no account enumeration by timing).</li>
 * </ul>
 * Delivery failures are logged and swallowed: the user can simply request again.
 */
@Component
@RequiredArgsConstructor
@Slf4j
class PasswordResetEmailListener {

    private final EmailDeliveryPort emailDeliveryPort;
    /** Used to check the active Spring profile before ever logging a reset link. */
    private final Environment environment;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    /** Hands the email off to a background virtual thread once the transaction has committed. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void onPasswordResetRequested(PasswordResetRequestedEvent event) {
        Thread.ofVirtual().name("password-reset-email").start(() -> send(event));
    }

    /**
     * Builds and sends the email. When no email provider is configured, the
     * link is logged only under the {@code local} profile so the flow can be
     * exercised in development; in any other environment nothing secret is
     * logged. With a provider configured, the link is never logged.
     */
    private void send(PasswordResetRequestedEvent event) {
        String resetUrl = appUrl + "/reset-password?token="
            + URLEncoder.encode(event.rawToken(), StandardCharsets.UTF_8);

        if (!emailDeliveryPort.available()) {
            // Fail closed: the link (a live credential) is only ever logged
            // under the `local` profile. A misconfigured production server
            // logs that the email wasn't sent, never the link or the address.
            if (environment.acceptsProfiles(Profiles.of("local"))) {
                log.warn("Email delivery is not configured. Local-only password reset link for user {}: {}",
                    event.userId(), resetUrl);
            } else {
                log.error("Email delivery is not configured; password reset email for user {} was not sent",
                    event.userId());
            }
            return;
        }
        try {
            long minutes = event.validFor().toMinutes();
            String html = EventorchEmailTemplateRenderer.render(
                "Reset your password",
                event.firstName() != null ? event.firstName() : event.email(),
                EventorchEmailTemplateRenderer.paragraph(
                    "We received a request to reset the password for your Eventorch account. "
                        + "Choose a new password using the button below."),
                "Reset password",
                resetUrl,
                "This link expires in " + minutes + " minutes and can be used once. "
                    + "If you didn't ask to reset your password, you can ignore this email; "
                    + "your password won't change."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(
                event.email(), "Reset your Eventorch password", html));
        } catch (Exception exception) {
            // Log the user id, not the email address: production logs shouldn't
            // carry personal data (NDPA) or reveal who requested a reset.
            log.warn("Failed to send password reset email for user {}: {}", event.userId(), exception.getMessage());
        }
    }
}
