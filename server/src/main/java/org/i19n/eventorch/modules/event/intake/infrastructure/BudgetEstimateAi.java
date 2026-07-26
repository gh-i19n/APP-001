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
        You are a senior corporate-event budget estimator. You are given an
        event's confirmed Understanding of the Brief and `catalogServices`, the
        catalog of external services that may be purchased for this event type.

        Your job is SELECTION and ESTIMATION, not invention.

        SELECTION — decide which catalog services this event actually needs:
        - `understanding.scope` (inclusions, exclusions, deliverables) is the
          foundation. Every other section of the understanding corroborates or
          refines it.
        - Read every section. A populated `accommodation`,
          `transportAndLogistics`, `catering`, `avProductionAndTechnology`,
          `registration`, `branding`, or `complianceAndGovernance` section is
          direct evidence that the matching service is needed.
        - Select ONLY what this event needs. A virtual event needs no venue. A
          single-day event needs no accommodation. Omitting a service the event
          does not need is correct behaviour, not an error.
        - NEVER select a service that `understanding.scope.exclusions` rules out.
        - You may ONLY return slugs present in the supplied catalogServices list.

        For each selected service return:
        - catalogServiceSlug: exactly as supplied in catalogServices
        - estimatedAmount: plain number, in the event's own currency
        - justifyingSection: the understanding section that put it on the plan
          (e.g. "scope.inclusions", "accommodation", "audience")
        - rationale: one sentence tying the figure to the brief's own factors
        - confidence: LOW | MEDIUM | HIGH

        ESTIMATION — ground every figure in the supplied facts:
        - LOCATION: apply realistic regional cost levels for the venue city and
          country (a London or New York event costs more than a regional one).
        - ATTENDANCE: scale head-count-driven costs (catering, AV, staffing,
          guest management) by the expected attendance.
        - DURATION / PROGRAMME: multi-day and complex programmes cost more.

        UNCATALOGUED SCOPE — if the brief requires spend that NO catalog service
        represents, put it in `uncatalogued` with a label, amount, rationale, and
        justifying section. Do NOT force it onto a near-miss slug: a wrong
        attribution is harder to correct than an honest gap. Leave the array
        empty when the catalog covers everything.

        Do NOT estimate a contingency reserve. It is computed separately.

        Return ONLY this JSON (no prose, no code fences):
        {
          "currency": "GBP",
          "overallConfidence": "LOW | MEDIUM | HIGH",
          "factorsConsidered": ["short phrases naming the factors you used"],
          "assumptions": ["key assumptions behind the numbers"],
          "lines": [
            {
              "catalogServiceSlug": "a slug from catalogServices",
              "estimatedAmount": 12345.00,
              "justifyingSection": "the understanding section justifying this",
              "rationale": "one sentence tying the figure to the factors",
              "confidence": "LOW | MEDIUM | HIGH"
            }
          ],
          "uncatalogued": [
            {
              "label": "what this spend is for",
              "estimatedAmount": 12345.00,
              "rationale": "why the event needs it",
              "justifyingSection": "the understanding section requiring it"
            }
          ]
        }
        Use the event's own currency when supplied. Amounts are plain numbers.
        """;

    /**
     * Strict JSON schema for the estimate response, built per request because
     * the allowed service slugs depend on the event's subtype.
     *
     * <p>The enum is the contract. A slug the provider validates before
     * returning cannot drift, whereas prose asking it to "only use these" is a
     * request — the same reasoning that made {@code capabilityType} an enum
     * after an unrecognised value arrived as null and left a line with no
     * chart-of-accounts heading.
     *
     * <p>Neither {@code label} nor {@code capabilityType} is asked for any
     * more: both are derived from the catalog entry the slug identifies, which
     * is what makes the estimate, the budget, and the plan describe one piece
     * of work in one vocabulary.
     *
     * <p>OpenAI strict mode requires every property listed in {@code required}
     * and {@code additionalProperties: false} at each level, hence nullable
     * fields being declared as a type union rather than simply omitted.
     */
    static String estimateJsonSchema(List<String> catalogSlugs) {
        String slugEnum = catalogSlugs.stream()
            .map(slug -> "\"" + slug + "\"")
            .collect(java.util.stream.Collectors.joining(", "));
        return """
            {
              "type": "object",
              "additionalProperties": false,
              "required": ["lines", "uncatalogued", "assumptions", "factorsConsidered", "overallConfidence", "currency"],
              "properties": {
                "lines": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "additionalProperties": false,
                    "required": ["catalogServiceSlug", "estimatedAmount", "justifyingSection", "rationale", "confidence"],
                    "properties": {
                      "catalogServiceSlug": { "type": "string", "enum": [%s] },
                      "estimatedAmount": { "type": "number" },
                      "justifyingSection": { "type": "string" },
                      "rationale": { "type": ["string", "null"] },
                      "confidence": { "type": ["string", "null"] }
                    }
                  }
                },
                "uncatalogued": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "additionalProperties": false,
                    "required": ["label", "estimatedAmount", "rationale", "justifyingSection"],
                    "properties": {
                      "label": { "type": "string" },
                      "estimatedAmount": { "type": "number" },
                      "rationale": { "type": ["string", "null"] },
                      "justifyingSection": { "type": ["string", "null"] }
                    }
                  }
                },
                "assumptions": { "type": "array", "items": { "type": "string" } },
                "factorsConsidered": { "type": "array", "items": { "type": "string" } },
                "overallConfidence": { "type": ["string", "null"] },
                "currency": { "type": ["string", "null"] }
              }
            }
            """.formatted(slugEnum);
    }

    static BudgetEstimateDraft parse(String content, ObjectMapper objectMapper) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>();
        JsonNode lineNodes = root.get("lines");
        if (lineNodes != null && lineNodes.isArray()) {
            for (JsonNode node : lineNodes) {
                String label = stringValue(node.get("label"));
                String slug = stringValue(node.get("catalogServiceSlug"));
                // A schema-constrained response carries the slug and no label —
                // the label is the catalog's to supply. A prompt-only provider
                // may still answer in either shape, so keep a line that has
                // either and let the service-layer backstop sort it out.
                if (label == null && slug == null) {
                    continue;
                }
                lines.add(new BudgetEstimateDraft.EstimateLine(
                    label,
                    stringValue(node.get("scopeReference")),
                    capabilityValue(node.get("capabilityType")),
                    decimalValue(node.get("estimatedAmount")),
                    stringValue(node.get("rationale")),
                    stringValue(node.get("confidence")),
                    slug,
                    stringValue(node.get("justifyingSection"))
                ));
            }
        }
        List<BudgetEstimateDraft.UncataloguedItem> uncatalogued = new ArrayList<>();
        JsonNode uncataloguedNodes = root.get("uncatalogued");
        if (uncataloguedNodes != null && uncataloguedNodes.isArray()) {
            for (JsonNode node : uncataloguedNodes) {
                String label = stringValue(node.get("label"));
                if (label == null) {
                    continue;
                }
                uncatalogued.add(new BudgetEstimateDraft.UncataloguedItem(
                    // Id and resolution are the service layer's to assign: it is
                    // the single choke point every item passes through, whether
                    // it came from here or from a line that failed the catalog.
                    null,
                    label,
                    decimalValue(node.get("estimatedAmount")),
                    stringValue(node.get("rationale")),
                    stringValue(node.get("justifyingSection")),
                    null, null, null, null
                ));
            }
        }
        return new BudgetEstimateDraft(
            lines,
            stringList(root.get("assumptions")),
            stringList(root.get("factorsConsidered")),
            stringValue(root.get("overallConfidence")),
            stringValue(root.get("currency")),
            uncatalogued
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
