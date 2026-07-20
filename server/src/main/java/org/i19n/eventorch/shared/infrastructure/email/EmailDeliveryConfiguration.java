package org.i19n.eventorch.shared.infrastructure.email;

import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class EmailDeliveryConfiguration {

    @Bean
    @ConditionalOnProperty(name = "eventorch.email.provider", havingValue = "resend")
    public EmailDeliveryPort resendEmailGateway(
        @Value("${eventorch.email.resend.api-key:}") String apiKey,
        @Value("${eventorch.email.resend.base-url:https://api.resend.com}") String baseUrl,
        @Value("${eventorch.email.from:}") String fromAddress
    ) {
        return new ResendEmailGateway(apiKey, baseUrl, fromAddress);
    }

    @Bean
    @ConditionalOnMissingBean(EmailDeliveryPort.class)
    public EmailDeliveryPort noopEmailDeliveryGateway() {
        return new NoopEmailDeliveryGateway();
    }
}
