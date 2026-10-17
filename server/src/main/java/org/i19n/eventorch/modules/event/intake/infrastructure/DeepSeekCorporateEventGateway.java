package org.i19n.eventorch.modules.event.intake.infrastructure;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefAnalysisFailure;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefMoney;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.json.JsonReadFeature;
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

@Slf4j
@Component
@ConditionalOnProperty(name = "eventorch.plan-agent.ai.provider", havingValue = "deepseek")
public class DeepSeekCorporateEventGateway implements CorporateEventAIPort {

    private final ObjectMapper objectMapper = JsonMapper.builder()
            .enable(JsonReadFeature.ALLOW_UNESCAPED_CONTROL_CHARS)
            .build();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    @Value("${eventorch.plan-agent.deepseek.api-key}")
    private String apiKey;

    @Value("${eventorch.plan-agent.deepseek.base-url}")
    private String baseUrl;

    @Value("${eventorch.plan-agent.deepseek.model}")
    private String model;

    @Override
    public String modelName() { return model; }

    @Override
    public String providerName() {
        return "deepseek";
    }

    @Override
    public boolean available() {
        return apiKey != null && !apiKey.isBlank();
    }

    // BriefAnalysisPipeline — runs extract → classify → normalize in one call


    @Override
    public BriefExtractionResult extract(ExtractionPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek extraction requested but API key is not configured.");
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
        try {
            String content = sendBriefRequest(prompt.rawBrief(), extractionSystemPrompt(), 0.2, 16384);
            if (content == null || content.isBlank())
                throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
            return parseExtraction(content);
        } catch (BriefAnalysisFailure e) {
            throw e;
        } catch (Exception e) {
            log.warn("DeepSeek extraction failed: {}", e.getClass().getSimpleName());
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
    }

    @Override
    public CorporateEventClassification classify(ClassificationPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek classification requested but API key is not configured.");
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
        try {
            String briefJson = objectMapper.writeValueAsString(prompt);
            String content = sendBriefRequest(briefJson, classificationSystemPrompt(), 0.2, 4096);
            if (content == null || content.isBlank())
                throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
            return parseClassification(content);
        } catch (BriefAnalysisFailure e) {
            throw e;
        } catch (Exception e) {
            log.warn("DeepSeek classification failed: {}", e.getClass().getSimpleName());
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
    }

    @Override
    public CorporateEventNormalization normalize(NormalizationPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek normalization requested but API key is not configured.");
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
        try {
            String briefJson = objectMapper.writeValueAsString(prompt);
            String content = sendBriefRequest(briefJson, normalizationSystemPrompt(), 0.2, 16384);
            if (content == null || content.isBlank())
                throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
            return parseNormalization(content);
        } catch (BriefAnalysisFailure e) {
            throw e;
        } catch (Exception e) {
            log.warn("DeepSeek normalization failed: {}", e.getClass().getSimpleName());
            throw new BriefAnalysisFailure("ANALYSIS_FAILED", "Brief analysis did not return a reliable result. Your source is saved; retry the analysis.", true);
        }
    }

    @Override
    public BigIdea generateBigIdea(BigIdeaPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek Big Idea generation requested but API key is not configured.");
            return null;
        }
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(inputJson, bigIdeaSystemPrompt(), 0.7, 8192);
            log.info("DeepSeek Big Idea raw response ({} chars): {}",
                    content == null ? 0 : content.length(),
                    content == null ? "null" : content.substring(0, Math.min(500, content.length())));
            if (content == null || content.isBlank())
                return null;
            return parseBigIdea(content);
        } catch (Exception e) {
            log.warn("DeepSeek Big Idea generation failed: {}", e.getMessage());
            return null;
        }
    }

    @Override
    public BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek Big Idea section regeneration requested but API key is not configured.");
            return null;
        }
        try {
            String systemPrompt = buildSectionRegenerationSystemPrompt(prompt.sectionKey());
            String userContent = buildSectionRegenerationUserContent(prompt);
            String content = sendRequest(userContent, systemPrompt, 0.7, 4096);
            if (content == null || content.isBlank())
                return null;
            return parseBigIdeaSection(content, prompt.sectionKey());
        } catch (Exception e) {
            log.warn("DeepSeek Big Idea section regeneration failed for section {}: {}",
                    prompt.sectionKey(), e.getMessage());
            return null;
        }
    }

    @Override
    public ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek objective priorities generation requested but API key is not configured.");
            return null;
        }
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(inputJson, objectivePrioritiesSystemPrompt(), 0.4, 2048);
            if (content == null || content.isBlank()) return null;
            return parseObjectivePriorities(content);
        } catch (Exception e) {
            log.warn("DeepSeek objective priorities generation failed: {}", e.getMessage());
            return null;
        }
    }

    @Override
    public BudgetEstimateDraft estimateBudget(BudgetEstimatePrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek budget estimate requested but API key is not configured.");
            return null;
        }
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(inputJson, BudgetEstimateAi.SYSTEM_PROMPT, 0.3, 4096);
            if (content == null || content.isBlank()) return null;
            return BudgetEstimateAi.parse(content, objectMapper);
        } catch (Exception e) {
            log.warn("DeepSeek budget estimate failed: {}", e.getMessage());
            return null;
        }
    }

    private String buildSectionRegenerationSystemPrompt(String sectionKey) {
        String fieldSpec = switch (sectionKey) {
            case "strategic-foundation" -> """
                    Return ONLY this JSON structure:
                    { "strategicTension": "the core business/audience tension this event resolves",
                      "audienceInsight": "the key human truth about this audience",
                      "singleMindedProposition": "one sentence connecting strategy to experience" }
                    """;
            case "big-idea" -> """
                    Return ONLY this JSON structure:
                    { "bigIdea": "2-3 sentences: the master organising thought — the WHY, not a slogan",
                      "theme": "3-8 words: the ownable event-facing expression",
                      "tagline": "5-10 words: supporting phrase",
                      "keyMessage": "one sentence: the single message every event element must reinforce" }
                    """;
            case "rationale" -> """
                    Return ONLY this JSON structure:
                    { "rationale": "2-3 sentences: why this Big Idea is right for this client and event",
                      "organizationalRelevance": "1-2 sentences: why right for this organisation right now",
                      "distinctiveness": "1-2 sentences: what makes this ownable vs generic" }
                    """;
            case "audience" -> """
                    Return ONLY this JSON structure:
                    { "primaryAudience": "who they are (role, seniority, relationship to org)",
                      "currentAudienceState": "what they currently think/feel/do",
                      "desiredAudienceState": "what they should think/feel/do after",
                      "audienceTransformation": {
                        "thinkBefore": "what they think before", "thinkAfter": "what they think after",
                        "feelBefore": "what they feel before", "feelAfter": "what they feel after",
                        "doBefore": "what they do before", "doAfter": "what they do after" } }
                    """;
            case "experience-principles" ->
                """
                        Return ONLY this JSON structure:
                        { "experiencePrinciples": [
                            { "title": "3-5 word principle name", "description": "what it means for this event", "planningImplication": "what planners must do" }
                          ] }
                        Include 3 to 5 principles.
                        """;
            case "application-guide" -> """
                    Return ONLY this JSON structure:
                    { "applicationGuide": {
                        "openingKeynote": "...", "agenda": "...", "workshops": "... or null",
                        "networking": "...", "awards": "... or null", "visualDesign": "...",
                        "postEvent": "...", "preEventCommunication": "...", "arrivalMoment": "...",
                        "leadershipContent": "...", "closingMoment": "...", "clientCommitment": "..." } }
                    """;
            case "visual-direction" -> """
                    Return ONLY this JSON structure:
                    { "visualDirection": {
                        "toneOfVoice": "verbal tone and style",
                        "keyWords": ["word1", "word2", "word3", "word4", "word5"],
                        "visualMetaphors": ["metaphor1", "metaphor2", "metaphor3"],
                        "stageDirection": "how stage and physical environment should look and feel",
                        "thingsToAvoid": ["avoid1", "avoid2", "avoid3"],
                        "brandGuardrails": "how creative must stay within brand parameters" } }
                    """;
            default -> "Return only valid JSON for the requested section. No markdown. No preamble.";
        };

        return """
                You are Eventorch's corporate event strategy engine.

                You are regenerating one section of an existing Big Idea blueprint.
                Study the event context and the existing Big Idea JSON carefully.
                Your output must be consistent with the rest of the blueprint.
                Be SPECIFIC to this client's brand, industry, and objectives.

                %s

                Rules:
                - Populate every field with substantive, specific content.
                - Return ONLY the JSON object shown above. No markdown. No preamble. No explanation.
                """.formatted(fieldSpec);
    }

    private String buildSectionRegenerationUserContent(BigIdeaSectionPrompt prompt) {
        try {
            String contextJson = objectMapper.writeValueAsString(prompt.context());
            return """
                    {
                      "sectionToRegenerate": "%s",
                      "eventContext": %s,
                      "currentBigIdea": %s,
                      "plannerInstructions": %s
                    }
                    """.formatted(
                    prompt.sectionKey(),
                    contextJson,
                    prompt.currentBigIdeaJson() != null ? prompt.currentBigIdeaJson() : "null",
                    prompt.plannerInstructions() != null
                            ? "\"" + prompt.plannerInstructions().replace("\"", "\\\"") + "\""
                            : "null");
        } catch (Exception e) {
            log.warn("Failed to build section regeneration user content: {}", e.getMessage());
            return "{}";
        }
    }

    private BigIdea parseBigIdeaSection(String content, String sectionKey) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        return switch (sectionKey) {
            case "strategic-foundation" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    stringValue(root.get("strategicTension")),
                    stringValue(root.get("audienceInsight")),
                    stringValue(root.get("singleMindedProposition")),
                    null, null, null, null,
                    null, null, null,
                    null, null, null, null, null);
            case "big-idea" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null,
                    stringValue(root.get("bigIdea")),
                    stringValue(root.get("theme")),
                    stringValue(root.get("tagline")),
                    stringValue(root.get("keyMessage")),
                    null, null, null,
                    null, null, null, null, null);
            case "rationale" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null, null,
                    stringValue(root.get("rationale")),
                    stringValue(root.get("organizationalRelevance")),
                    stringValue(root.get("distinctiveness")),
                    null, null, null, null, null);
            case "audience" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    stringValue(root.get("primaryAudience")),
                    stringValue(root.get("currentAudienceState")),
                    stringValue(root.get("desiredAudienceState")),
                    null, null, null,
                    null, null, null, null,
                    null, null, null,
                    parseAudienceTransformation(root.get("audienceTransformation")),
                    null, null, null, null);
            case "experience-principles" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null, null,
                    null, null, null,
                    null,
                    parseExperiencePrinciples(root.get("experiencePrinciples")),
                    null, null, null);
            case "application-guide" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null, null,
                    null, null, null,
                    null, null,
                    parseApplicationGuide(root.get("applicationGuide")),
                    null, null);
            case "visual-direction" -> new BigIdea(
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null,
                    null, null, null, null,
                    null, null, null,
                    null, null, null,
                    parseVisualDirection(root.get("visualDirection")),
                    null);
            default -> throw new IllegalArgumentException("Unknown section key: " + sectionKey);
        };
    }

    private static final int MAX_CONTINUATIONS = 3;
    private static final String CONTINUE_INSTRUCTION = """
            Your previous JSON response was truncated. Continue the JSON from exactly where \
            you stopped. CRITICAL FORMATTING RULES:
            1. Output raw JSON characters only. NO markdown. NO code fences (no backticks, \
            no ```json, no ```).
            2. NO preamble, NO explanation, NO 'Here is the continuation:'.
            3. Your first character MUST be the next valid JSON character following your \
            previous output (e.g. a comma, a quote, a closing brace, or a continuation of \
            an unfinished string).
            4. Do NOT repeat any prior content.
            5. The concatenation of your previous output and this continuation must parse \
            as a single valid JSON object.""";

    private String sendBriefRequest(String userContent, String systemPrompt, double temperature, int maxTokens)
            throws IOException, InterruptedException {
        var response = postChat(List.of(new DeepSeekMessage("system", systemPrompt), new DeepSeekMessage("user", userContent)), temperature, maxTokens, new ResponseFormat("json_object"));
        if (response == null || !"stop".equals(response.finishReason()) || response.firstContent() == null)
            throw new BriefAnalysisFailure("INCOMPLETE_RESPONSE", "Analysis returned an incomplete response. Your source is saved; retry to continue.", true);
        return response.firstContent();
    }

    private String sendRequest(String userContent, String systemPrompt,
            double temperature, int maxTokens)
            throws IOException, InterruptedException {
        List<DeepSeekMessage> messages = new ArrayList<>();
        messages.add(new DeepSeekMessage("system", systemPrompt));
        messages.add(new DeepSeekMessage("user", userContent));

        StringBuilder aggregated = new StringBuilder();
        for (int attempt = 0; true; attempt++) {
            ResponseFormat responseFormat = attempt == 0
                    ? new ResponseFormat("json_object")
                    : null;
            DeepSeekResponse response = postChat(messages, temperature, maxTokens, responseFormat);
            if (response == null) {
                return aggregated.isEmpty() ? null : aggregated.toString();
            }
            String chunk = response.firstContent();
            if (chunk != null) {
                if (attempt > 0)
                    chunk = sanitizeContinuationChunk(chunk);
                aggregated.append(chunk);
            }
            if (!"length".equals(response.finishReason())) {
                return aggregated.toString();
            }
            if (attempt == MAX_CONTINUATIONS) {
                log.warn("DeepSeek response still truncated after {} continuations; "
                        + "returning best-effort partial of {} chars.",
                        MAX_CONTINUATIONS, aggregated.length());
                return aggregated.toString();
            }
            log.info("DeepSeek response truncated (attempt {}); requesting continuation.",
                    attempt + 1);
            messages.add(new DeepSeekMessage("assistant", chunk == null ? "" : chunk));
            messages.add(new DeepSeekMessage("user", CONTINUE_INSTRUCTION));
        }
    }

    /**
     * Strip markdown code fences and obvious preamble from a continuation chunk.
     * Continuations are sent without response_format=json_object, so the model may
     * wrap output in ```json ... ``` despite the prompt forbidding it.
     */
    private static String sanitizeContinuationChunk(String chunk) {
        if (chunk == null || chunk.isEmpty())
            return chunk;
        String s = chunk;
        // Remove fenced-block markers anywhere: ```json, ```, ` (single backticks too).
        s = s.replaceAll("```[a-zA-Z0-9_-]*", "");
        s = s.replace("```", "");
        // Drop any leading prose before the first JSON-meaningful char.
        int i = 0;
        while (i < s.length() && Character.isWhitespace(s.charAt(i)))
            i++;
        return s.substring(i);
    }

    private DeepSeekResponse postChat(List<DeepSeekMessage> messages,
            double temperature, int maxTokens,
            ResponseFormat responseFormat)
            throws IOException, InterruptedException {
        DeepSeekRequest request = new DeepSeekRequest(
                model,
                messages,
                responseFormat,
                temperature,
                maxTokens);
        String body = objectMapper.writeValueAsString(request);
        // Brief content is private; do not log provider request bodies.
        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/chat/completions"))
                .timeout(Duration.ofSeconds(90))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> response = httpClient.send(httpRequest,
                HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            log.warn("DeepSeek corporate gateway returned status={}", response.statusCode());
            return null;
        }
        return objectMapper.readValue(response.body(), DeepSeekResponse.class);
    }

    // ---- extraction system prompt ----

    private String extractionSystemPrompt() {
        return """
                You are Eventorch's corporate event extraction engine. Your job is to read an event
                brief and extract every stated or strongly implied fact. Do not invent facts. If information
                is missing, leave it null. Mark inferred values explicitly. Return only valid JSON.

                Return a JSON object with these keys:
                - eventName: string or null
                - hostOrganisation: string or null
                - description: string or null
                - overallConfidence: number 0.0-1.0 (your confidence in the overall extraction)
                - rawFindings: array of strings (short factual statements from the brief)
                - fields: array of objects with:
                  - fieldPath: string (e.g. "eventIdentity.eventName", "audience.onsitePlanningCount")
                  - value: string or null
                  - confidence: number 0.0-1.0
                  - sourceSection: string or null (which section of the brief this came from)
                  - sourceText: an exact verbatim quote from the brief supporting the value, or null (the exact text that supports this value)
                  - isInferred: boolean (true if you inferred this, false if directly stated)
                  - needsHumanReview: boolean (true if confidence < 0.7 or inferred)
                  - phaseRequirement: one of PLANNING | COORDINATION | EXECUTION
                  - question: string or null (question to ask planner if value is missing or unclear)

                Extract ALL of the following categories when present in the brief:
                eventIdentity (eventName, hostOrganisation, dates, duration, eventType, timezone)
                objectives (primaryObjective, secondaryObjectives, kpis, successCriteria)
                scope (inclusions, exclusions, deliverables)
                audience (attendanceRange, audienceProfile, audienceSegments,
                breakdown, onsitePlanningCount, onlinePlanningCount, totalReach)
                venueAndSpaces (venueName, venueAddress, city, country, capacity, isConfirmed)
                programme (format, startTime, endTime, sessions, speakers)
                budget (total, currency, categories, notes)
                stakeholders (any named people, roles, organisations)
                communications (any mentioned comms strategy)
                registration (any mentioned registration process)
                accessibilityAndInclusion (any mentioned accessibility requirements)
                catering (any mentioned catering plans)
                accommodation (any mentioned accommodation)
                transportAndLogistics (any mentioned transport)
                avProductionAndTechnology (any mentioned AV/tech requirements)
                brandingAndSignage (any mentioned branding)
                sustainability (any mentioned sustainability)
                complianceAndGovernance (any mentioned compliance/legal)

                Important rules:
                - Do NOT hallucinate. If not mentioned in the brief, set value to null.
                - Mark inferred values with isInferred: true.
                - Always provide sourceSection and sourceText when available.
                - Include at least: eventName, hostOrganisation, dates, onsitePlanningCount,
                  primaryObjective if the brief mentions them.

                eventName rules (CRITICAL):
                - eventName is the actual NAME of the event being planned, NOT the
                  title of the document.
                - NEVER use generic document headers as the eventName. Examples to
                  REJECT: "EVENT PLANNING BRIEF", "BRIEF", "EVENT BRIEF",
                  "PLANNING DOCUMENT", "PROPOSAL", "REQUEST FOR PROPOSAL", "RFP",
                  "DRAFT", "INTERNAL MEMO", "AGENDA".
                - Look for a labelled value like "Event Name:", "Title:", "Project:",
                  "Event:" or a clearly-named event in prose
                  (e.g. "Deloitte Annual Leadership Summit 2025").
                - If the only candidate is a generic document header, set eventName
                  to null instead of using it.

                dates rules:
                - Always return ISO-8601 calendar dates (YYYY-MM-DD).
                - If the brief gives a date like "12 March 2026", convert it to
                  "2026-03-12" before returning. Never return month names or natural
                  language.
                - For a date range, return both bounds in `dates` as
                  ["YYYY-MM-DD", "YYYY-MM-DD"] (start first, then end).
                - If no calendar date is given, return an empty array. Do not invent
                  dates.
                """;
    }

    // ---- classification system prompt ----

    private String classificationSystemPrompt() {
        return """
                You are Eventorch's corporate event classifier. Determine if the brief describes a
                corporate event, and if so, classify its subtype. Return only valid JSON.

                Supported category: Corporate Event only.
                Supported corporate event subtypes:
                - CORPORATE_CONFERENCE
                - LEADERSHIP_SUMMIT
                - PRODUCT_LAUNCH
                - AWARDS_GALA
                - ANNUAL_GENERAL_MEETING
                - BOARD_MEETING
                - EXECUTIVE_RETREAT
                - TRAINING_WORKSHOP
                - SEMINAR
                - NETWORKING_EVENT
                - INVESTOR_EVENT
                - PRESS_BRIEFING
                - COMPANY_TOWN_HALL
                - TEAM_OFFSITE
                - CORPORATE_DINNER
                - RECRUITMENT_EVENT
                - TRADE_SHOW_EXPO
                - CLIENT_APPRECIATION_EVENT
                - INTERNAL_STRATEGY_SESSION

                Do NOT support: weddings, birthdays, private parties, concerts, religious events,
                festivals, social events, funerals, or general public events.

                Return a JSON object with:
                - category: "CORPORATE_EVENT" or "UNSUPPORTED"
                - primarySubtype: one of the subtypes above, or null if unsupported
                - secondarySubtypes: array of subtype strings that also apply (may be empty)
                - confidence: number 0.0-1.0
                - reason: string explaining the classification
                - isCorporateEvent: boolean
                - rejectionMessage: string or null — if unsupported, provide a polite message
                  explaining that Eventorch currently only supports corporate events

                If the brief describes a non-corporate event (wedding, birthday, concert, etc.),
                set isCorporateEvent: false, category: "UNSUPPORTED", and provide a helpful
                rejectionMessage.
                """;
    }

    // ---- normalization system prompt ----

    private String normalizationSystemPrompt() {
        return """
                You are Eventorch's corporate event normalization engine. Map extracted fields into
                Eventorch's canonical Corporate Event Planning Schema. Return only valid JSON.

                The response must include these 22 top-level sections (use null for empty/missing sections):
                - eventIdentity: { eventName, hostOrganisation, dates[], duration, eventType, timezone }
                - objectives: { primaryObjective, secondaryObjectives[], kpis[], successCriteria }
                - audience: { attendanceRange, audienceProfile, audienceSegments[],
                  breakdown[], onsitePlanningCount, onlinePlanningCount, totalReach, language, demographics }
                  (onsitePlanningCount = TOTAL on-site headcount, the canonical attendee number;
                  sum of ONSITE + SUPPORT + HYBRID breakdown counts, or the flat count when unsegmented)
                - stakeholders: array of { role, name, organisation, involvement, isDecisionMaker }
                - venueAndSpaces: { venueName, venueAddress, city, country, requiredSpaces[], capacity, isConfirmed, accessibilityNotes }
                - programme: { format, duration, startTime, endTime, sessions[], speakers[], agendaSummary }
                - scope: { inclusions[], exclusions[], deliverables[] } — what is explicitly in
                  scope, explicitly out of scope, and named deliverables for this event.
                  inclusions must name the specific services and categories being
                  delivered (e.g. venue, catering, production, transport, staffing),
                  not just contractual boundaries.
                  duration fields (eventIdentity.duration, programme.duration) must be a
                  human-readable length with an explicit unit, e.g. "3 days", "4 hours",
                  "Half-day" — never a bare number.
                - budget: { total, currency, categories[], notes, isInclusiveOfVat, source }
                - communications: { internalStrategy, externalStrategy, channels[], frequency, hasPreEventComms, hasPostEventComms }
                - registration: { platform, expectedRegistrations, openingDate, closingDate, hasWaitlist, requiresApproval }
                - accessibilityAndInclusion: { hasWheelchairAccess, hasSignLanguage, hasQuietRoom, hasPrayerRoom, dietaryAccommodation, additionalRequirements }
                  dietaryAccommodation is descriptive text: name only specific dietary needs stated in the brief.
                  If the brief only says yes/no or gives no details, use null. Never return "true" or "false".
                - catering: { style, meals[], hasDietaryOptions, hasAllergenLabelling, beverageService, requiresExternalCaterer }
                - accommodation: { roomsRequired, preferredHotel, checkInDate, checkOutDate, hasGroupRate, requiresBlockBooking }
                - transportAndLogistics: { requiresAirportTransfers, requiresShuttleService, requiresParking, logisticsNotes }
                - avProductionAndTechnology: { requiresStage, requiresSoundSystem, requiresLighting, requiresProjection, requiresStreaming, requiresInterpretation, requiresRecording, technicalNotes }
                - brandingAndSignage: { requiresEventBranding, requiresWayfinding, requiresDigitalSignage, requiresPrintMaterials, requiresSponsorBranding, brandingAssets[] }
                - sustainability: { hasSustainabilityPolicy, requiresCarbonReporting, hasWasteReductionPlan, prefersLocalSuppliers, sustainabilityNotes }
                - complianceAndGovernance: { requiresDataProtection, requiresInsurance, requiresHealthAndSafety, requiresRiskAssessment, requiresLicensing, requiresAccessibilityCompliance, governanceNotes }
                - assumptions: array of { assumption, basis }. Keep assumptions explanatory; do not propose field updates or mark assumptions for a separate review workflow.
                - clarificationQuestions: array of { fieldPath, phase (always "PLANNING"), severity (MEDIUM|HIGH|CRITICAL), question }
                - contradictions: array of { field1, value1, field2, value2, resolution }
                - overallConfidence: number 0.0-1.0

                CLARIFICATION QUESTIONS — strict rules:
                Only generate questions for fields that directly block the PLANNING phase.
                The only fields that warrant questions are:
                  - eventIdentity.dates — event date(s) entirely unknown or unconfirmed
                  - audience.onsitePlanningCount — on-site attendee count unknown (required for venue sizing)
                  - budget.total — total budget unknown (required before any supplier engagement)
                  - venueAndSpaces.venueName — no venue named and no search has begun
                  - objectives.primaryObjective — primary business objective is genuinely unclear
                Do NOT generate questions about:
                  - Compliance, insurance, H&S, risk assessment — assumed mandatory for all events
                  - AV, staging, sound, lighting — assumed standard for corporate events
                  - Sustainability, local suppliers, catering style — operational details, not blockers
                  - Accessibility — standard compliance obligation
                  - Any field already populated with a value
                  - Anything implied by the event type
                Severity: CRITICAL for missing dates or budget; HIGH for attendance or venue; MEDIUM for objective.
                Maximum 5 questions. If nothing is genuinely planning-blocking, return [].

                Other rules:
                - Do not hallucinate. Set fields to null if unknown.
                - Mark assumptions explicitly. Report contradictions only for directly conflicting facts.
                - Minimum Planning Phase fields: eventName, dates, onsitePlanningCount, primaryObjective.
                - If the brief lists multiple audience counts, do not collapse them into one
                  number. Add each count to audience.breakdown as
                  { label, count, mode, planningUses[] } using mode values ONSITE, ONLINE,
                  HYBRID, or SUPPORT; set onsitePlanningCount to the TOTAL on-site headcount
                  (sum of ONSITE + SUPPORT + HYBRID counts), onlinePlanningCount from
                  online/hybrid counts, and totalReach from all audience counts. When the
                  brief gives a single flat count with no segments, set onsitePlanningCount
                  to that number.
                """;
    }

    // ---- objective priorities ----

    private String objectivePrioritiesSystemPrompt() {
        return """
            You are Eventorch's corporate event strategy engine. Given a confirmed brief's
            primary objective, secondary objectives, KPIs, and success criteria, turn the KPIs
            (and primary objective if no KPIs are distinct enough) into a ranked list of
            planning objectives a corporate event planner will track.

            Return ONLY a valid JSON object — no markdown, no code fences, no preamble.
            Start with '{' and end with '}'.

            JSON structure:
            {
              "items": [
                {
                  "text": "the objective, phrased as a concrete planning goal",
                  "metric": "short metric label, e.g. 'Attendance', 'Satisfaction', 'Completion' — or null",
                  "target": "the target value/threshold from the KPI, e.g. '95%', '320 delegates' — or null",
                  "measurementMethod": "how it will be measured, if inferable — or null",
                  "priority": 1
                }
              ]
            }

            Rules:
            - priority is an integer 1 (highest) to 5 (lowest).
            - Rank priority by how directly the item drives the primary objective and how
              central it is to the stated success criteria — not by list order in the input.
            - One item per KPI where KPIs are given; if none are given, derive 2-4 items from
              the primary and secondary objectives.
            - Return ONLY the JSON object. No explanation.
            """;
    }

    private ObjectivePriorityDraft parseObjectivePriorities(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        JsonNode items = root.get("items");
        if (items == null || !items.isArray()) return new ObjectivePriorityDraft(List.of());
        List<ObjectivePriorityDraft.Item> parsed = new ArrayList<>();
        for (JsonNode item : items) {
            String text = stringValue(item.get("text"));
            if (text == null) continue;
            Integer priority = intValue(item.get("priority"));
            parsed.add(new ObjectivePriorityDraft.Item(
                text,
                stringValue(item.get("metric")),
                stringValue(item.get("target")),
                stringValue(item.get("measurementMethod")),
                priority != null && priority >= 1 && priority <= 5 ? priority : 3
            ));
        }
        return new ObjectivePriorityDraft(List.copyOf(parsed));
    }

    // ---- big idea system prompt ----

    private String bigIdeaSystemPrompt() {
        return """
                You are Eventorch's corporate event strategy engine. You think like a senior brand strategist with deep expertise in corporate events.

                Generate a Corporate Event Big Idea Blueprint from the event context provided. The Big Idea is the master organising thought that gives the event strategic direction, emotional power, and consistency across every element.

                Return ONLY a valid JSON object — no markdown, no preamble, no explanation. Populate every field with specific, substantive content derived from the event context. Never return null for businessObjective, bigIdea, theme, tagline, or rationale.

                JSON structure:

                {
                  "businessObjective": "1-2 sentences: the specific business reason this event exists",
                  "businessContext": "1-2 sentences: the broader organisational context",
                  "strategicPriority": "one sentence: the single priority this event must serve",
                  "primaryAudience": "who the primary audience is (role, seniority, relationship to org)",
                  "currentAudienceState": "what they currently think/feel/do before attending",
                  "desiredAudienceState": "what they should think/feel/do after the event",
                  "strategicTension": "1-2 sentences: the core business/audience tension this event resolves",
                  "audienceInsight": "1-2 sentences: the key human truth about this audience",
                  "singleMindedProposition": "one sentence connecting strategy to experience",
                  "bigIdea": "2-3 sentences: the master organising thought — the WHY, not a slogan",
                  "theme": "3-8 words: the event-facing expression on stage and materials. Must be ownable.",
                  "tagline": "5-10 words: a supporting phrase reinforcing the theme",
                  "keyMessage": "one sentence: the single message every event element must reinforce",
                  "rationale": "2-3 sentences: why this Big Idea is right for this client, brand, and event",
                  "organizationalRelevance": "1-2 sentences: why this is right for this organisation right now",
                  "distinctiveness": "1-2 sentences: what makes this ownable vs generic alternatives",
                  "audienceTransformation": {
                    "thinkBefore": "what they think before", "thinkAfter": "what they think after",
                    "feelBefore": "what they feel before", "feelAfter": "what they feel after",
                    "doBefore": "what they do before", "doAfter": "what they do after"
                  },
                  "experiencePrinciples": [
                    { "title": "3-5 word principle name", "description": "what it means for this event", "planningImplication": "what planners must do" }
                  ],
                  "applicationGuide": {
                    "openingKeynote": "how the opening keynote embodies the Big Idea",
                    "agenda": "how agenda structure deepens the Big Idea",
                    "workshops": "how workshops apply the Big Idea (or null if not applicable)",
                    "networking": "how networking is designed around the Big Idea",
                    "awards": "how awards reinforce the Big Idea (or null if not applicable)",
                    "visualDesign": "how staging, colour, and environment express the Big Idea",
                    "postEvent": "how follow-up extends the Big Idea into outcomes",
                    "preEventCommunication": "how pre-event comms build anticipation",
                    "arrivalMoment": "how arrival/registration sets the tone",
                    "leadershipContent": "how leadership speakers embody the Big Idea",
                    "closingMoment": "how the event closes to leave a lasting impression",
                    "clientCommitment": "the specific call-to-action or commitment the event generates"
                  },
                  "visualDirection": {
                    "toneOfVoice": "verbal tone and style for all communications",
                    "keyWords": ["word1", "word2", "word3", "word4", "word5"],
                    "visualMetaphors": ["metaphor1", "metaphor2", "metaphor3"],
                    "stageDirection": "how the stage and physical environment should look and feel",
                    "thingsToAvoid": ["avoid1", "avoid2", "avoid3"],
                    "brandGuardrails": "how creative must stay within brand parameters"
                  },
                  "aiMetadata": {
                    "confidenceScore": 85,
                    "assumptions": ["assumption1 if any missing context"],
                    "warnings": ["any risk or concern with this direction"],
                    "missingInputs": ["inputs that would improve this if provided"]
                  }
                }

                Rules:
                - Be SPECIFIC to this client, industry, and objectives. Never produce generic output.
                - The theme must feel ownable to this organisation. Avoid clichés.
                - Include 3 to 5 experience principles.
                - Return only valid JSON. No markdown. No preamble. No trailing text.
                """;
    }

    // ---- parsers ----

    private BigIdea parseBigIdea(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        return new BigIdea(
                null, null, null, null,
                stringValue(root.get("businessObjective")),
                stringValue(root.get("businessContext")),
                stringValue(root.get("strategicPriority")),
                stringValue(root.get("primaryAudience")),
                stringValue(root.get("currentAudienceState")),
                stringValue(root.get("desiredAudienceState")),
                stringValue(root.get("strategicTension")),
                stringValue(root.get("audienceInsight")),
                stringValue(root.get("singleMindedProposition")),
                stringValue(root.get("bigIdea")),
                stringValue(root.get("theme")),
                stringValue(root.get("tagline")),
                stringValue(root.get("keyMessage")),
                stringValue(root.get("rationale")),
                stringValue(root.get("organizationalRelevance")),
                stringValue(root.get("distinctiveness")),
                parseAudienceTransformation(root.get("audienceTransformation")),
                parseExperiencePrinciples(root.get("experiencePrinciples")),
                parseApplicationGuide(root.get("applicationGuide")),
                parseVisualDirection(root.get("visualDirection")),
                parseAiMetadata(root.get("aiMetadata")));
    }

    private BigIdea.AudienceTransformation parseAudienceTransformation(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new BigIdea.AudienceTransformation(
                stringValue(n.get("thinkBefore")), stringValue(n.get("thinkAfter")),
                stringValue(n.get("feelBefore")), stringValue(n.get("feelAfter")),
                stringValue(n.get("doBefore")), stringValue(n.get("doAfter")));
    }

    private List<BigIdea.ExperiencePrinciple> parseExperiencePrinciples(JsonNode n) {
        if (n == null || !n.isArray())
            return null;
        List<BigIdea.ExperiencePrinciple> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new BigIdea.ExperiencePrinciple(
                    stringValue(item.get("title")),
                    stringValue(item.get("description")),
                    stringValue(item.get("planningImplication"))));
        }
        return List.copyOf(list);
    }

    private BigIdea.ApplicationGuide parseApplicationGuide(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new BigIdea.ApplicationGuide(
                stringValue(n.get("openingKeynote")),
                stringValue(n.get("agenda")),
                stringValue(n.get("workshops")),
                stringValue(n.get("networking")),
                stringValue(n.get("awards")),
                stringValue(n.get("visualDesign")),
                stringValue(n.get("postEvent")),
                stringValue(n.get("preEventCommunication")),
                stringValue(n.get("arrivalMoment")),
                stringValue(n.get("leadershipContent")),
                stringValue(n.get("closingMoment")),
                stringValue(n.get("clientCommitment")));
    }

    private BigIdea.VisualDirection parseVisualDirection(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new BigIdea.VisualDirection(
                stringValue(n.get("toneOfVoice")),
                stringList(n.get("keyWords")),
                stringList(n.get("visualMetaphors")),
                stringValue(n.get("stageDirection")),
                stringList(n.get("thingsToAvoid")),
                stringValue(n.get("brandGuardrails")));
    }

    private BigIdea.AiMetadata parseAiMetadata(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new BigIdea.AiMetadata(
                intValue(n.get("confidenceScore")),
                stringList(n.get("assumptions")),
                stringList(n.get("warnings")),
                stringList(n.get("missingInputs")));
    }

    private BriefExtractionResult parseExtraction(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<BriefExtractionResult.ExtractedField> fields = new ArrayList<>();
        JsonNode fieldsNode = root.get("fields");
        if (fieldsNode != null && fieldsNode.isArray()) {
            for (JsonNode item : fieldsNode) {
                fields.add(new BriefExtractionResult.ExtractedField(
                        stringValue(item.get("fieldPath")),
                        stringValue(item.get("value")),
                        decimalValue(item.get("confidence")),
                        stringValue(item.get("sourceSection")),
                        stringValue(item.get("sourceText")),
                        booleanValue(item.get("isInferred")),
                        booleanValue(item.get("needsHumanReview")),
                        stringValue(item.get("phaseRequirement")),
                        stringValue(item.get("question"))));
            }
        }
        return new BriefExtractionResult(
                stringValue(root.get("eventName")),
                stringValue(root.get("hostOrganisation")),
                stringValue(root.get("description")),
                List.copyOf(fields),
                decimalValue(root.get("overallConfidence")),
                stringList(root.get("rawFindings")));
    }

    private CorporateEventClassification parseClassification(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        if (root == null || !root.isObject() || root.get("isCorporateEvent") == null || !root.get("isCorporateEvent").isBoolean())
            throw new BriefAnalysisFailure("INVALID_SCHEMA", "Analysis did not return a valid event classification. Retry the saved source.", true);
        boolean isCorporate = booleanValue(root.get("isCorporateEvent"));
        if (!isCorporate) {
            return CorporateEventClassification.unsupported(
                    stringValue(root.get("rejectionMessage")));
        }
        return new CorporateEventClassification(
                stringValue(root.get("category")),
                stringValue(root.get("primarySubtype")),
                stringList(root.get("secondarySubtypes")),
                decimalValue(root.get("confidence")),
                stringValue(root.get("reason")),
                true,
                null);
    }

    private CorporateEventNormalization parseNormalization(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);

        if (root == null || !root.isObject()) throw new BriefAnalysisFailure("INVALID_SCHEMA", "Analysis returned an invalid brief document. Retry the saved source.", true);
        boolean hasSection = false;
        for (String section : List.of("eventIdentity","objectives","audience","venueAndSpaces","programme","scope","budget","communications","registration","accessibilityAndInclusion","catering","accommodation","transportAndLogistics","avProductionAndTechnology","brandingAndSignage","sustainability","complianceAndGovernance")) {
            JsonNode value = root.get(section);
            if (value != null && !value.isNull()) {
                if (!value.isObject()) throw new BriefAnalysisFailure("INVALID_SCHEMA", "Analysis returned an invalid brief section. Retry the saved source.", true);
                hasSection |= !value.isEmpty();
            }
        }
        if (!hasSection) throw new BriefAnalysisFailure("EMPTY_NORMALIZATION", "Analysis returned an empty summary. Your source is saved; retry to continue.", true);
        return new CorporateEventNormalization(
                parseEventIdentity(root.get("eventIdentity")),
                parseObjectives(root.get("objectives")),
                parseAudience(root.get("audience")),
                parseStakeholders(root.get("stakeholders")),
                parseVenue(root.get("venueAndSpaces")),
                parseProgramme(root.get("programme")),
                parseScope(root.get("scope")),
                parseBudget(root.get("budget")),
                parseCommunications(root.get("communications")),
                parseRegistration(root.get("registration")),
                parseAccessibility(root.get("accessibilityAndInclusion")),
                parseCatering(root.get("catering")),
                parseAccommodation(root.get("accommodation")),
                parseTransport(root.get("transportAndLogistics")),
                parseAV(root.get("avProductionAndTechnology")),
                parseBranding(root.get("brandingAndSignage")),
                parseSustainability(root.get("sustainability")),
                parseCompliance(root.get("complianceAndGovernance")),
                parseAssumptions(root.get("assumptions")),
                parseClarificationQuestions(
                        root.has("clarificationQuestions")
                                ? root.get("clarificationQuestions")
                                : root.get("missingFields")),
                parseContradictions(root.get("contradictions")),
                decimalValue(root.get("overallConfidence")));
    }

    private CorporateEventNormalization.EventIdentity parseEventIdentity(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.EventIdentity(
                stringValue(n.get("eventName")), stringValue(n.get("hostOrganisation")),
                stringList(n.get("dates")), stringValue(n.get("duration")),
                stringValue(n.get("eventType")), stringValue(n.get("timezone")));
    }

    private CorporateEventNormalization.Objectives parseObjectives(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Objectives(
                stringValue(n.get("primaryObjective")),
                stringList(n.get("secondaryObjectives")),
                stringList(n.get("kpis")),
                stringValue(n.get("successCriteria")));
    }

    private CorporateEventNormalization.Scope parseScope(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Scope(
                stringList(n.get("inclusions")),
                stringList(n.get("exclusions")),
                stringList(n.get("deliverables")));
    }

    private CorporateEventNormalization.Audience parseAudience(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        List<CorporateEventNormalization.AudienceBreakdownItem> breakdown = parseAudienceBreakdown(n.get("breakdown"));
        Integer onsite = intValue(n.get("onsitePlanningCount"));
        // Back-compat: a flat single-count brief with no breakdown may still
        // arrive as the legacy "expectedAttendance" — treat it as the on-site
        // headcount. With a breakdown, on-site is derived from the segments.
        if (onsite == null && breakdown.isEmpty()) {
            onsite = intValue(n.get("expectedAttendance"));
        }
        return new CorporateEventNormalization.Audience(
                stringValue(n.get("attendanceRange")),
                stringValue(n.get("audienceProfile")),
                stringList(n.get("audienceSegments")),
                breakdown,
                onsite,
                intValue(n.get("onlinePlanningCount")),
                intValue(n.get("totalReach")),
                stringValue(n.get("language")),
                stringValue(n.get("demographics")));
    }

    private List<CorporateEventNormalization.AudienceBreakdownItem> parseAudienceBreakdown(JsonNode n) {
        if (n == null || !n.isArray())
            return List.of();
        List<CorporateEventNormalization.AudienceBreakdownItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.AudienceBreakdownItem(
                    stringValue(item.get("label")),
                    intValue(item.get("count")),
                    stringValue(item.get("mode")),
                    stringList(item.get("planningUses"))));
        }
        return List.copyOf(list);
    }

    private List<CorporateEventNormalization.StakeholderGroup> parseStakeholders(JsonNode n) {
        if (n == null || !n.isArray())
            return List.of();
        List<CorporateEventNormalization.StakeholderGroup> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.StakeholderGroup(
                    stringValue(item.get("role")), stringValue(item.get("name")),
                    stringValue(item.get("organisation")), stringValue(item.get("involvement")),
                    nullableBoolean(item.get("isDecisionMaker"))));
        }
        return List.copyOf(list);
    }

    private CorporateEventNormalization.VenueAndSpaces parseVenue(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.VenueAndSpaces(
                stringValue(n.get("venueName")), stringValue(n.get("venueAddress")),
                stringValue(n.get("city")), stringValue(n.get("country")),
                stringList(n.get("requiredSpaces")), stringValue(n.get("capacity")),
                nullableBoolean(n.get("isConfirmed")), stringValue(n.get("accessibilityNotes")));
    }

    private CorporateEventNormalization.Programme parseProgramme(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Programme(
                stringValue(n.get("format")), stringValue(n.get("duration")),
                stringValue(n.get("startTime")), stringValue(n.get("endTime")),
                stringList(n.get("sessions")), stringList(n.get("speakers")),
                stringValue(n.get("agendaSummary")));
    }

    private CorporateEventNormalization.Budget parseBudget(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        java.math.BigDecimal total = moneyValue(n.get("total"));
        return new CorporateEventNormalization.Budget(
                total, stringValue(n.get("currency")),
                stringList(n.get("categories")), stringValue(n.get("notes")),
                nullableBoolean(n.get("isInclusiveOfVat")), stringValue(n.get("source")));
    }

    private CorporateEventNormalization.Communications parseCommunications(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Communications(
                stringValue(n.get("internalStrategy")),
                stringValue(n.get("externalStrategy")),
                stringList(n.get("channels")),
                stringValue(n.get("frequency")),
                nullableBoolean(n.get("hasPreEventComms")),
                nullableBoolean(n.get("hasPostEventComms")));
    }

    private CorporateEventNormalization.Registration parseRegistration(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        Integer regs = intValue(n.get("expectedRegistrations"));
        return new CorporateEventNormalization.Registration(
                stringValue(n.get("platform")), regs,
                stringValue(n.get("openingDate")), stringValue(n.get("closingDate")),
                nullableBoolean(n.get("hasWaitlist")), nullableBoolean(n.get("requiresApproval")));
    }

    private CorporateEventNormalization.AccessibilityAndInclusion parseAccessibility(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.AccessibilityAndInclusion(
                nullableBoolean(n.get("hasWheelchairAccess")),
                nullableBoolean(n.get("hasSignLanguage")),
                nullableBoolean(n.get("hasQuietRoom")),
                nullableBoolean(n.get("hasPrayerRoom")),
                stringValue(n.get("dietaryAccommodation")),
                stringValue(n.get("additionalRequirements")));
    }

    private CorporateEventNormalization.Catering parseCatering(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Catering(
                stringValue(n.get("style")), stringList(n.get("meals")),
                nullableBoolean(n.get("hasDietaryOptions")),
                nullableBoolean(n.get("hasAllergenLabelling")),
                stringValue(n.get("beverageService")),
                nullableBoolean(n.get("requiresExternalCaterer")));
    }

    private CorporateEventNormalization.Accommodation parseAccommodation(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        int rooms = intPrimitive(n.get("roomsRequired"));
        return new CorporateEventNormalization.Accommodation(
                rooms, stringValue(n.get("preferredHotel")),
                stringValue(n.get("checkInDate")), stringValue(n.get("checkOutDate")),
                nullableBoolean(n.get("hasGroupRate")), nullableBoolean(n.get("requiresBlockBooking")));
    }

    private CorporateEventNormalization.TransportAndLogistics parseTransport(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.TransportAndLogistics(
                nullableBoolean(n.get("requiresAirportTransfers")),
                nullableBoolean(n.get("requiresShuttleService")),
                nullableBoolean(n.get("requiresParking")),
                stringValue(n.get("logisticsNotes")));
    }

    private CorporateEventNormalization.AvProductionAndTechnology parseAV(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.AvProductionAndTechnology(
                nullableBoolean(n.get("requiresStage")),
                nullableBoolean(n.get("requiresSoundSystem")),
                nullableBoolean(n.get("requiresLighting")),
                nullableBoolean(n.get("requiresProjection")),
                nullableBoolean(n.get("requiresStreaming")),
                nullableBoolean(n.get("requiresInterpretation")),
                nullableBoolean(n.get("requiresRecording")),
                stringValue(n.get("technicalNotes")));
    }

    private CorporateEventNormalization.BrandingAndSignage parseBranding(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.BrandingAndSignage(
                nullableBoolean(n.get("requiresEventBranding")),
                nullableBoolean(n.get("requiresWayfinding")),
                nullableBoolean(n.get("requiresDigitalSignage")),
                nullableBoolean(n.get("requiresPrintMaterials")),
                nullableBoolean(n.get("requiresSponsorBranding")),
                stringList(n.get("brandingAssets")));
    }

    private CorporateEventNormalization.Sustainability parseSustainability(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.Sustainability(
                nullableBoolean(n.get("hasSustainabilityPolicy")),
                nullableBoolean(n.get("requiresCarbonReporting")),
                nullableBoolean(n.get("hasWasteReductionPlan")),
                nullableBoolean(n.get("prefersLocalSuppliers")),
                stringValue(n.get("sustainabilityNotes")));
    }

    private CorporateEventNormalization.ComplianceAndGovernance parseCompliance(JsonNode n) {
        if (n == null || n.isNull())
            return null;
        return new CorporateEventNormalization.ComplianceAndGovernance(
                nullableBoolean(n.get("requiresDataProtection")),
                nullableBoolean(n.get("requiresInsurance")),
                nullableBoolean(n.get("requiresHealthAndSafety")),
                nullableBoolean(n.get("requiresRiskAssessment")),
                nullableBoolean(n.get("requiresLicensing")),
                nullableBoolean(n.get("requiresAccessibilityCompliance")),
                stringValue(n.get("governanceNotes")));
    }

    private List<CorporateEventNormalization.AssumptionItem> parseAssumptions(JsonNode n) {
        if (n == null || !n.isArray())
            return List.of();
        List<CorporateEventNormalization.AssumptionItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.AssumptionItem(
                    stringValue(item.get("assumption")),
                    stringValue(item.get("basis"))));
        }
        return List.copyOf(list);
    }


    private List<CorporateEventNormalization.ClarificationQuestionItem> parseClarificationQuestions(JsonNode n) {
        if (n == null || !n.isArray())
            return List.of();
        List<CorporateEventNormalization.ClarificationQuestionItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.ClarificationQuestionItem(
                    stringValue(item.get("fieldPath")),
                    stringValue(item.get("phase")),
                    stringValue(item.get("severity")),
                    stringValue(item.get("question"))));
        }
        return List.copyOf(list);
    }

    private List<CorporateEventNormalization.ContradictionItem> parseContradictions(JsonNode n) {
        if (n == null || !n.isArray())
            return List.of();
        List<CorporateEventNormalization.ContradictionItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.ContradictionItem(
                    stringValue(item.get("field1")), stringValue(item.get("value1")),
                    stringValue(item.get("field2")), stringValue(item.get("value2")),
                    stringValue(item.get("resolution"))));
        }
        return List.copyOf(list);
    }

    // ---- JSON helpers ----

    private String stringValue(JsonNode node) {
        if (node == null || node.isNull())
            return null;
        String value = node.asString(null);
        if (value == null || value.isBlank())
            return null;
        return value.trim();
    }

    private List<String> stringList(JsonNode node) {
        if (node == null || node.isNull())
            return List.of();
        if (node.isArray()) {
            List<String> values = new ArrayList<>();
            for (JsonNode item : node) {
                String value = stringValue(item);
                if (value != null)
                    values.add(value);
            }
            return List.copyOf(values);
        }
        String value = stringValue(node);
        return value == null ? List.of() : List.of(value);
    }

    private Boolean nullableBoolean(JsonNode node) {
        if (node == null || node.isNull()) return null;
        if (!node.isBoolean()) throw new BriefAnalysisFailure("INVALID_SCHEMA", "A brief fact has an invalid format. Retry the saved source.", true);
        return node.asBoolean();
    }

    private boolean booleanValue(JsonNode node) {
        return node != null && !node.isNull() && node.asBoolean(false);
    }

    private BigDecimal decimalValue(JsonNode node) {
        if (node == null || node.isNull())
            return null;
        try {
            return node.isNumber() ? node.decimalValue() : new BigDecimal(stringValue(node));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private java.math.BigDecimal moneyValue(JsonNode node) {
        if (node == null || node.isNull()) return null;
        java.math.BigDecimal amount = BriefMoney.parse(node.asString());
        if (amount == null) throw new BriefAnalysisFailure("INVALID_MONEY",
            "The budget amount could not be read reliably. Please use an unambiguous amount and currency.", false);
        return amount;
    }

    private Integer intValue(JsonNode node) {
        if (node == null || node.isNull())
            return null;
        if (node.isInt())
            return node.intValue();
        String s = stringValue(node);
        if (s == null)
            return null;
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private int intPrimitive(JsonNode node) {
        if (node == null || node.isNull())
            return 0;
        if (node.isInt())
            return node.intValue();
        return 0;
    }

    // ---- inner records ----

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private record DeepSeekRequest(
            String model,
            List<DeepSeekMessage> messages,
            @JsonProperty("response_format") ResponseFormat responseFormat,
            double temperature,
            @JsonProperty("max_tokens") int maxTokens) {
    }

    private record DeepSeekMessage(String role, String content) {
    }

    private record ResponseFormat(String type) {
    }

    private record DeepSeekResponse(List<Choice> choices) {
        private String firstContent() {
            if (choices == null || choices.isEmpty() || choices.getFirst().message() == null) {
                return null;
            }
            return choices.getFirst().message().content();
        }

        private String finishReason() {
            if (choices == null || choices.isEmpty())
                return null;
            return choices.getFirst().finishReason();
        }
    }


    @Override
    public EventRiskSuggestions suggestEventRisks(EventRiskPrompt prompt) {
        if (!available() || prompt == null) return null;
        try {
            String input = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(input, EventRiskAiPrompt.SYSTEM, 0.15, 4096);
            if (content == null || content.isBlank()) return null;
            return objectMapper.readValue(content, EventRiskSuggestions.class);
        } catch (Exception e) {
            log.warn("Event risk suggestions failed: {}", e.getClass().getSimpleName());
            return null;
        }
    }

    /** Asks this provider for reviewed dependency candidates, without writing graph links. */
    @Override
    public CoordinationDependencySuggestions suggestCoordinationDependencies(
        CoordinationDependencyPrompt prompt
    ) {
        if (!available() || prompt == null) return null;
        try {
            String input = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(input, coordinationDependencySystemPrompt(), 0.15, 8192);
            if (content == null || content.isBlank()) return null;
            return objectMapper.readValue(content, CoordinationDependencySuggestions.class);
        } catch (Exception e) {
            log.warn("Coordination dependency suggestions failed: {}", e.getClass().getSimpleName());
            return null;
        }
    }

    /** Constrains the provider to approved IDs, explicit handoffs, and JSON output. */
    private String coordinationDependencySystemPrompt() {
        return """
            Propose useful delivery handoffs between the supplied approved packages and services.
            Return one JSON object with a single "suggestions" array. Every suggestion must contain:
            kind (PACKAGE or SERVICE), predecessorId, successorId, blocking (boolean), reason,
            rationale, confidence (HIGH, MEDIUM, or LOW).
            Use only IDs from the input. Never invent packages or services. Do not return self-links,
            duplicate links, or links that conflict with an existing link.
            When there are at least two packages, include at least one PACKAGE handoff. When services
            in different packages exist, include at least one cross-package SERVICE handoff. Connect
            work that shares outputs, timing, guests, venue, registration, production, supplier inputs,
            approvals, or other operational touchpoints. A handoff does not need to be a hard prerequisite:
            set blocking=false and confidence=LOW when the teams should coordinate but the plans do not
            establish that one must wait for the other. Reserve blocking=true for a clear prerequisite.
            Keep reason and rationale specific to the supplied plans, and explain the coordination point
            so the planner can confirm or reject it. Do not return an empty array when eligible pairs exist;
            use a low-confidence, non-blocking coordination suggestion instead of omitting an uncertain
            but useful handoff. Return JSON only, without markdown.
            """;
    }

    private record Choice(DeepSeekMessage message,
            @JsonProperty("finish_reason") String finishReason) {
    }
}
