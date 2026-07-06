package org.i19n.eventorch.modules.event.planning.application.review;

import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class BigIdeaReviewEmailServiceTest {

    @Test
    void missingCredentialsFailBeforeMailSenderIsUsed() {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        BigIdeaReviewEmailService service = new BigIdeaReviewEmailService(mailSender);
        ReflectionTestUtils.setField(service, "username", "");
        ReflectionTestUtils.setField(service, "password", "");

        assertThatThrownBy(service::validateConfiguration)
            .isInstanceOf(ReviewEmailDeliveryException.class)
            .hasMessageContaining("MAIL_USERNAME")
            .hasMessageContaining("MAIL_PASSWORD");

        verifyNoInteractions(mailSender);
    }
}
