package org.i19n.eventorch.shared.email;

public interface EmailDeliveryPort {

    boolean available();

    default void validateConfiguration() {
        if (!available()) {
            throw new EmailDeliveryException(
                "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM."
            );
        }
    }

    void sendHtml(EmailMessage message);
}
