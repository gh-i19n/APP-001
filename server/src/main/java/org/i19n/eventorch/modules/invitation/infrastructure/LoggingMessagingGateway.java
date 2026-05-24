package org.i19n.eventorch.modules.invitation.infrastructure;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.invitation.domain.enums.MessagingChannel;
import org.i19n.eventorch.modules.invitation.domain.port.MessagingGateway;
import org.i19n.eventorch.modules.invitation.domain.valueobject.OutboundInvitationMessage;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/**
 * Dev-only adapter. Logs the full outbound message and a ready-to-paste curl pair
 * so the developer can simulate the provider accepting or declining.
 *
 * <p>Writes a JSONL line to {@code var/dev-messages.jsonl} in the project working
 * directory. Active by default; swap to WhatsApp by setting
 * {@code eventorch.messaging.gateway=whatsapp}.
 */
@Component
@ConditionalOnProperty(name = "eventorch.messaging.gateway", havingValue = "logging", matchIfMissing = true)
@Slf4j
public class LoggingMessagingGateway implements MessagingGateway {

    private static final Path OUTPUT_PATH = Path.of("var", "dev-messages.jsonl");
    private static final String CURL_TEMPLATE =
        "curl -X POST http://localhost:8080/api/v1/invitations/%s/respond "
            + "-H 'Content-Type: application/json' "
            + "-d '{\"decision\":\"%s\"}'";

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Override
    public MessagingChannel channel() {
        return MessagingChannel.LOGGING;
    }

    @Override
    public void send(OutboundInvitationMessage message) {
        log.info("Provider invitation dispatched (LOGGING channel): {}", message);
        log.info("Accept URL: {}", curlFor(message.token(), "ACCEPTED"));
        log.info("Decline URL: {}", curlFor(message.token(), "DECLINED"));
        appendJsonLine(message);
    }

    private String curlFor(String token, String decision) {
        return CURL_TEMPLATE.formatted(token, decision);
    }

    private void appendJsonLine(OutboundInvitationMessage message) {
        try {
            Files.createDirectories(OUTPUT_PATH.getParent());
            String line = objectMapper.writeValueAsString(message) + System.lineSeparator();
            Files.writeString(
                OUTPUT_PATH,
                line,
                StandardCharsets.UTF_8,
                StandardOpenOption.CREATE,
                StandardOpenOption.APPEND
                             );
        } catch (JacksonException e) {
            log.warn("Failed to serialise outbound invitation message {}: {}", message.invitationId(), e.getMessage());
        } catch (IOException e) {
            log.warn("Failed to append outbound invitation message to {}: {}", OUTPUT_PATH, e.getMessage());
        }
    }
}
