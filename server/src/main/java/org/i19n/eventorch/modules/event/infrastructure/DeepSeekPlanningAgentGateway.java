package org.i19n.eventorch.modules.event.infrastructure;

import lombok.extern.slf4j.Slf4j;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentExtractedFields;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentFieldConfidence;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentIntent;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentRecommendation;
import org.i19n.eventorch.modules.event.application.plan.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.PlanningAgentGateway;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Component
@ConditionalOnProperty(name = "eventorch.plan-agent.ai.provider", havingValue = "deepseek")
@Slf4j
public class DeepSeekPlanningAgentGateway implements PlanningAgentGateway {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .build();

    @Value("${eventorch.plan-agent.deepseek.api-key:}")
    private String apiKey;

    @Value("${eventorch.plan-agent.deepseek.base-url:https://api.deepseek.com}")
    private String baseUrl;

    @Value("${eventorch.plan-agent.deepseek.model:deepseek-chat}")
    private String model;

    @Override
    public String providerName() {
        return "deepseek";
    }

    @Override
    public boolean available() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public PlanAgentInterpretation interpret(PlanningAgentPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek planning interpreter requested but API key is not configured.");
            return PlanAgentInterpretation.empty();
        }

        try {
            String content = sendRequest(requestFor(prompt, interpretationSystemPrompt()));
            if (content == null || content.isBlank()) {
                return PlanAgentInterpretation.empty();
            }
            return parseInterpretationContent(content);
        } catch (IOException e) {
            log.warn("DeepSeek planning interpretation could not be parsed: {}", e.getMessage());
            return PlanAgentInterpretation.empty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("DeepSeek planning interpretation request interrupted.");
            return PlanAgentInterpretation.empty();
        } catch (RuntimeException e) {
            log.warn("DeepSeek planning interpretation failed: {}", e.getMessage());
            return PlanAgentInterpretation.empty();
        }
    }

    @Override
    public PlanningAgentInsight advise(PlanningAgentPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek planning agent requested but API key is not configured.");
            return emptyInsight();
        }

        try {
            String content = sendRequest(requestFor(prompt, advisorySystemPrompt()));
            if (content == null || content.isBlank()) {
                return emptyInsight();
            }
            return parseInsightContent(content);
        } catch (IOException e) {
            log.warn("DeepSeek planning agent response could not be parsed: {}", e.getMessage());
            return emptyInsight();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("DeepSeek planning agent request interrupted.");
            return emptyInsight();
        } catch (RuntimeException e) {
            log.warn("DeepSeek planning agent failed: {}", e.getMessage());
            return emptyInsight();
        }
    }

    private String sendRequest(DeepSeekRequest deepSeekRequest) throws IOException, InterruptedException {
        String body = objectMapper.writeValueAsString(deepSeekRequest);
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(baseUrl + "/chat/completions"))
            .timeout(Duration.ofSeconds(20))
            .header("Authorization", "Bearer " + apiKey)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            log.warn("DeepSeek planning agent returned status={}", response.statusCode());
            return null;
        }
        DeepSeekResponse deepSeekResponse = objectMapper.readValue(response.body(), DeepSeekResponse.class);
        return deepSeekResponse.firstContent();
    }

    PlanningAgentInsight parseInsightContent(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        return new PlanningAgentInsight(
            stringValue(root.get("reply")),
            stringValue(root.get("nextQuestion")),
            suggestedServices(root.get("suggestedServices")),
            stringList(root.get("budgetNotes")),
            stringList(root.get("plannerQuestions"))
        );
    }

    PlanAgentInterpretation parseInterpretationContent(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        JsonNode fields = root.get("extractedFields");
        JsonNode confidence = root.get("confidence");
        return new PlanAgentInterpretation(
            intentValue(root.get("intent")),
            new PlanAgentExtractedFields(
                eventTypeValue(field(fields, "eventType")),
                stringValue(field(fields, "location")),
                integerValue(field(fields, "attendeeCount")),
                decimalValue(field(fields, "planningBudget")),
                dateValue(field(fields, "eventDate")),
                complexityValue(field(fields, "complexity")),
                stringList(field(fields, "customServices"))
            ),
            new PlanAgentFieldConfidence(
                doubleValue(field(confidence, "eventType")),
                doubleValue(field(confidence, "location")),
                doubleValue(field(confidence, "attendeeCount")),
                doubleValue(field(confidence, "planningBudget")),
                doubleValue(field(confidence, "eventDate")),
                doubleValue(field(confidence, "complexity"))
            ),
            stringList(root.get("ambiguities")),
            stringValue(root.get("suggestedNextAction"))
        ).withDefaults();
    }

    private JsonNode field(JsonNode parent, String fieldName) {
        if (parent == null || !parent.isObject()) {
            return null;
        }
        return parent.get(fieldName);
    }

    private PlanAgentIntent intentValue(JsonNode node) {
        String value = stringValue(node);
        if (value == null) {
            return PlanAgentIntent.UNKNOWN;
        }
        try {
            return PlanAgentIntent.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return PlanAgentIntent.UNKNOWN;
        }
    }

    private EventType eventTypeValue(JsonNode node) {
        String value = stringValue(node);
        if (value == null) {
            return null;
        }
        try {
            return EventType.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private PlanComplexity complexityValue(JsonNode node) {
        String value = stringValue(node);
        if (value == null) {
            return null;
        }
        try {
            return PlanComplexity.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private LocalDate dateValue(JsonNode node) {
        String value = stringValue(node);
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (RuntimeException e) {
            return null;
        }
    }

    private Integer integerValue(JsonNode node) {
        BigDecimal value = decimalValue(node);
        return value == null ? null : value.intValue();
    }

    private List<PlanAgentRecommendation> suggestedServices(JsonNode node) {
        if (node == null || !node.isArray()) {
            return List.of();
        }

        List<PlanAgentRecommendation> services = new ArrayList<>();
        for (JsonNode item : node) {
            if (item == null || !item.isObject()) {
                continue;
            }
            String name = stringValue(item.get("name"));
            if (name == null) {
                continue;
            }
            services.add(new PlanAgentRecommendation(
                name,
                stringValue(item.get("reason")),
                decimalValue(item.get("estimatedBudget")),
                booleanValue(item.get("required")),
                stringValue(item.get("source"))
            ));
        }
        return List.copyOf(services);
    }

    private List<String> stringList(JsonNode node) {
        if (node == null || node.isNull()) {
            return List.of();
        }
        if (node.isArray()) {
            List<String> values = new ArrayList<>();
            for (JsonNode item : node) {
                String value = stringValue(item);
                if (value != null) {
                    values.add(value);
                }
            }
            return List.copyOf(values);
        }
        String value = stringValue(node);
        return value == null ? List.of() : List.of(value);
    }

    private String stringValue(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.asString(null);
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private BigDecimal decimalValue(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        try {
            String value = stringValue(node);
            if (value == null) {
                return null;
            }
            return node.isNumber() ? node.decimalValue() : new BigDecimal(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double doubleValue(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        try {
            String value = stringValue(node);
            if (value == null) {
                return null;
            }
            return node.isNumber() ? node.doubleValue() : Double.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private boolean booleanValue(JsonNode node) {
        return node != null && !node.isNull() && node.asBoolean(false);
    }

    private DeepSeekRequest requestFor(PlanningAgentPrompt prompt, String systemPrompt) {
        return new DeepSeekRequest(
            model,
            List.of(
                new DeepSeekMessage("system", systemPrompt),
                new DeepSeekMessage("user", userPrompt(prompt))
            ),
            new ResponseFormat("json_object"),
            0.2
        );
    }

    private String interpretationSystemPrompt() {
        return """
            You are Eventorch's structured planning interpreter. Convert the user's latest
            message into typed planning fields for the current draft. Return only valid JSON
            with keys: intent, extractedFields, confidence, ambiguities, suggestedNextAction.
            intent must be one of: GREETING, UPDATE_DRAFT, ASK_QUESTION, CONFIRM_PLAN,
            UNKNOWN. extractedFields may include eventType, location, attendeeCount,
            planningBudget, eventDate, complexity, customServices. eventType must be one of:
            CORPORATE_EVENT, WEDDING, CONFERENCE, FESTIVAL, TRAINING_BOOTCAMP,
            PRODUCT_LAUNCH, INTERNAL_OPS, OTHER. complexity must be SIMPLE, STANDARD, or
            COMPREHENSIVE. Use ISO-8601 dates. Confidence values must be 0.0 to 1.0.
            Do not invent missing values. Preserve existing draft facts unless the user
            clearly corrects them.
            """;
    }

    private String advisorySystemPrompt() {
        return """
            You are Eventorch's Plan Engine intake agent. You help planners turn a rough event
            request into structured planning inputs. If the user asks about Eventorch or how the
            app works, answer naturally and briefly. Do not create a final event plan. Ask only
            for missing critical information and suggest practical services that fit the planner's
            intent. The user prompt includes deterministic missingFields; when missingFields is
            empty, do not ask follow-up questions and treat optional preferences as assumptions.
            Return only valid JSON with keys: reply, nextQuestion, suggestedServices,
            budgetNotes, plannerQuestions. suggestedServices must use objects with keys:
            name, reason, estimatedBudget, required, source.
            """;
    }

    private String userPrompt(PlanningAgentPrompt prompt) {
        try {
            return objectMapper.writeValueAsString(prompt);
        } catch (RuntimeException e) {
            return prompt.userMessage();
        }
    }

    private PlanningAgentInsight emptyInsight() {
        return new PlanningAgentInsight(null, null, List.of(), List.of(), List.of());
    }

    private record DeepSeekRequest(
        String model,
        List<DeepSeekMessage> messages,
        @JsonProperty("response_format")
        ResponseFormat responseFormat,
        double temperature
    ) {}

    private record DeepSeekMessage(String role, String content) {}

    private record ResponseFormat(String type) {}

    private record DeepSeekResponse(List<Choice> choices) {
        private String firstContent() {
            if (choices == null || choices.isEmpty() || choices.getFirst().message() == null) {
                return null;
            }
            return choices.getFirst().message().content();
        }
    }

    private record Choice(DeepSeekMessage message) {}
}
