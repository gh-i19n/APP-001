package org.i19n.eventorch.shared.infrastructure.email;

import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;

public class NoopEmailDeliveryGateway implements EmailDeliveryPort {

    @Override
    public boolean available() {
        return false;
    }

    @Override
    public void sendHtml(EmailMessage message) {
        throw new EmailDeliveryException(
            "Email delivery is not configured. Set EMAIL_PROVIDER=resend, RESEND_API_KEY, and EMAIL_FROM."
        );
    }
}
