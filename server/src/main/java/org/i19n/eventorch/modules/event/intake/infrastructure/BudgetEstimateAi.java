package org.i19n.eventorch.modules.event.intake.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Shared system prompt and JSON parsing for the budget estimate, used by every
 * cloud gateway ({@code Anthropic}/{@code OpenAI}/{@code DeepSeek}) so the three
 * providers cannot drift on the estimate contract. Pure deserialization glue —
 * the estimate-vs-given calculation lives in {@code BudgetEstimateAnalyzer}.
 */
final class BudgetEstimateAi {

    private BudgetEstimateAi() {
    }

    static final String SYSTEM_PROMPT = """
        You are a senior corporate-event budget estimator. You are given a JSON
        object describing an event's confirmed brief: its scope (inclusions,
        exclusions, deliverables), location (venue city/country), attendance,
        duration, and programme. Produce a bottom-up cost estimate.

        Ground every figure in the supplied factors:
        - LOCATION: apply realistic regional cost levels for the venue city and
          country (a London or New York event costs more than a regional one).
        - ATTENDANCE: scale head-count-driven costs (catering, AV, staffing,
          guest management) by the expected attendance.
        - SCOPE: create one line per meaningful scope inclusion and deliverable.
          Never estimate excluded items.
        - DURATION / PROGRAMME: multi-day and complex programmes cost more.

        Assign each line a capabilityType from EXACTLY this set:
        EVENT_DEFINITION, PROGRAMME_AND_EXPERIENCE, VENUE_AND_PRODUCTION,
        GUEST_MANAGEMENT, HOSPITALITY_AND_TRAVEL, MARKETING_AND_COMMS,
        COMMERCIAL_AND_PROCUREMENT, RISK_AND_COMPLIANCE, TEAM_AND_DELIVERY.

        Return ONLY this JSON (no prose, no code fences):
        {
          "currency": "GBP",
          "overallConfidence": "LOW | MEDIUM | HIGH",
          "factorsConsidered": ["short phrases naming the factors you used"],
          "assumptions": ["key assumptions behind the numbers"],
          "lines": [
            {
              "label": "short line name",
              "scopeReference": "the scope inclusion/deliverable this funds",
              "capabilityType": "one of the allowed values",
              "estimatedAmount": 12345.00,
              "rationale": "one sentence tying the figure to the factors",
              "confidence": "LOW | MEDIUM | HIGH"
            }
          ]
        }
        Use the event's own currency when supplied. Amounts are plain numbers.
        """;

    /**
     * Strict JSON schema for the estimate response.
     *
     * The system prompt names the nine headings, but prose does not bind a model:
     * an unrecognised capabilityType parsed to null and the line arrived with no
     * chart-of-accounts heading, so no lane and no accountable owner. This makes
     * the enum a contract the provider enforces before the response is returned,
     * rather than something we detect afterwards.
     *
     * Shared by every provider that supports schema-constrained output, so they
     * cannot drift on the estimate contract any more than they can on the prompt.
     *
     * OpenAI strict mode requires every property listed in `required` and
     * `additionalProperties: false` at each level, hence the nullable fields being
     * declared as a type union rather than simply omitted.
     */
    static final String ESTIMATE_JSON_SCHEMA = """
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["lines", "assumptions", "factorsConsidered", "overallConfidence", "currency"],
          "properties": {
            "lines": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": ["label", "scopeReference", "capabilityType", "estimatedAmount", "rationale", "confidence"],
                "properties": {
                  "label": { "type": "string" },
                  "scopeReference": { "type": ["string", "null"] },
                  "capabilityType": {
                    "type": "string",
                    "enum": [
                      "EVENT_DEFINITION", "PROGRAMME_AND_EXPERIENCE", "VENUE_AND_PRODUCTION",
                      "GUEST_MANAGEMENT", "HOSPITALITY_AND_TRAVEL", "MARKETING_AND_COMMS",
                      "COMMERCIAL_AND_PROCUREMENT", "RISK_AND_COMPLIANCE", "TEAM_AND_DELIVERY"
                    ]
                  },
                  "estimatedAmount": { "type": "number" },
                  "rationale": { "type": ["string", "null"] },
                  "confidence": { "type": ["string", "null"] }
                }
              }
            },
            "assumptions": { "type": "array", "items": { "type": "string" } },
            "factorsConsidered": { "type": "array", "items": { "type": "string" } },
            "overallConfidence": { "type": ["string", "null"] },
            "currency": { "type": ["string", "null"] }
          }
        }
        """;

    static BudgetEstimateDraft parse(String content, ObjectMapper objectMapper) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>();
        JsonNode lineNodes = root.get("lines");
        if (lineNodes != null && lineNodes.isArray()) {
            for (JsonNode node : lineNodes) {
                String label = stringValue(node.get("label"));
                if (label == null) {
                    continue;
                }
                lines.add(new BudgetEstimateDraft.EstimateLine(
                    label,
                    stringValue(node.get("scopeReference")),
                    capabilityValue(node.get("capabilityType")),
                    decimalValue(node.get("estimatedAmount")),
                    stringValue(node.get("rationale")),
                    stringValue(node.get("confidence")),
                    null,
                    null
                ));
            }
        }
        return new BudgetEstimateDraft(
            lines,
            stringList(root.get("assumptions")),
            stringList(root.get("factorsConsidered")),
            stringValue(root.get("overallConfidence")),
            stringValue(root.get("currency")),
            List.of()
        );
    }

    private static EventCapability capabilityValue(JsonNode node) {
        String raw = stringValue(node);
        if (raw == null) {
            return null;
        }
        try {
            return EventCapability.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static BigDecimal decimalValue(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        if (node.isNumber()) {
            return node.decimalValue();
        }
        String text = node.asString(null);
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(text.replaceAll("[^0-9.\\-]", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static List<String> stringList(JsonNode node) {
        if (node == null || !node.isArray()) {
            return List.of();
        }
        List<String> values = new ArrayList<>();
        for (JsonNode item : node) {
            String value = stringValue(item);
            if (value != null) {
                values.add(value);
            }
        }
        return values;
    }

    private static String stringValue(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.asString(null);
        return value == null || value.isBlank() ? null : value.trim();
    }
}
