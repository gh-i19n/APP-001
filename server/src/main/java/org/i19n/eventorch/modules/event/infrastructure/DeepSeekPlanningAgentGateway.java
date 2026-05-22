package org.i19n.eventorch.modules.event.infrastructure;

import lombok.extern.slf4j.Slf4j;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentRecommendation;
import org.i19n.eventorch.modules.event.application.plan.PlanningAgentGateway;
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
    public PlanningAgentInsight advise(PlanningAgentPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek planning agent requested but API key is not configured.");
            return emptyInsight();
        }

        try {
            String body = objectMapper.writeValueAsString(requestFor(prompt));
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
                return emptyInsight();
            }
            DeepSeekResponse deepSeekResponse = objectMapper.readValue(response.body(), DeepSeekResponse.class);
            String content = deepSeekResponse.firstContent();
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

    private boolean booleanValue(JsonNode node) {
        return node != null && !node.isNull() && node.asBoolean(false);
    }

    private DeepSeekRequest requestFor(PlanningAgentPrompt prompt) {
        return new DeepSeekRequest(
            model,
            List.of(
                new DeepSeekMessage("system", systemPrompt()),
                new DeepSeekMessage("user", userPrompt(prompt))
            ),
            new ResponseFormat("json_object"),
            0.2
        );
    }

    private String systemPrompt() {
        return """
            You are Eventorch's Plan Engine intake agent. You help planners turn a rough event
            request into structured planning inputs. Do not create a final event plan. Ask only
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
