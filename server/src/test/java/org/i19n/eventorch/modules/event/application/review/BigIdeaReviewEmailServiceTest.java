package org.i19n.eventorch.modules.event.planning.application.review;

import org.junit.jupiter.api.Test;
import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class BigIdeaReviewEmailServiceTest {

    @Test
    void missingProviderConfigurationIsReportedBeforeSending() {
        EmailDeliveryPort emailDeliveryPort = mock(EmailDeliveryPort.class);
        doThrow(new EmailDeliveryException("Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM."))
            .when(emailDeliveryPort)
            .validateConfiguration();
        BigIdeaReviewEmailService service = new BigIdeaReviewEmailService(emailDeliveryPort);

        assertThatThrownBy(service::validateConfiguration)
            .isInstanceOf(ReviewEmailDeliveryException.class)
            .hasMessageContaining("RESEND_API_KEY")
            .hasMessageContaining("EMAIL_FROM");

        verify(emailDeliveryPort).validateConfiguration();
    }
}
