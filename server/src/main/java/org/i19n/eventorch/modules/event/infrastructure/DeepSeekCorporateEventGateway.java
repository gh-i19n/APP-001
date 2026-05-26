package org.i19n.eventorch.modules.event.infrastructure;

import lombok.extern.slf4j.Slf4j;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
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

@Slf4j
@Component
@ConditionalOnProperty(name = "eventorch.plan-agent.ai.provider", havingValue = "deepseek")
public class DeepSeekCorporateEventGateway implements CorporateEventAIPort {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();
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
    public String providerName() {
        return "deepseek";
    }

    @Override
    public boolean available() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public BriefExtractionResult extract(ExtractionPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek extraction requested but API key is not configured.");
            return BriefExtractionResult.empty();
        }
        try {
            String content = sendRequest(prompt.rawBrief(), extractionSystemPrompt(), 0.2, 16384);
            if (content == null || content.isBlank()) return BriefExtractionResult.empty();
            return parseExtraction(content);
        } catch (Exception e) {
            log.warn("DeepSeek extraction failed: {}", e.getMessage());
            return BriefExtractionResult.empty();
        }
    }

    @Override
    public CorporateEventClassification classify(ClassificationPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek classification requested but API key is not configured.");
            return CorporateEventClassification.empty();
        }
        try {
            String briefJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(briefJson, classificationSystemPrompt(), 0.2, 4096);
            if (content == null || content.isBlank()) return CorporateEventClassification.empty();
            return parseClassification(content);
        } catch (Exception e) {
            log.warn("DeepSeek classification failed: {}", e.getMessage());
            return CorporateEventClassification.empty();
        }
    }

    @Override
    public CorporateEventNormalization normalize(NormalizationPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek normalization requested but API key is not configured.");
            return CorporateEventNormalization.empty();
        }
        try {
            String briefJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(briefJson, normalizationSystemPrompt(), 0.2, 16384);
            if (content == null || content.isBlank()) return CorporateEventNormalization.empty();
            return parseNormalization(content);
        } catch (Exception e) {
            log.warn("DeepSeek normalization failed: {}", e.getMessage());
            return CorporateEventNormalization.empty();
        }
    }

    @Override
    public MissingFieldDetection detectMissingFields(MissingFieldPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek missing-field detection requested but API key is not configured.");
            return MissingFieldDetection.empty();
        }
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(inputJson, missingFieldSystemPrompt(), 0.2, 4096);
            if (content == null || content.isBlank()) return MissingFieldDetection.empty();
            return parseMissingFields(content);
        } catch (Exception e) {
            log.warn("DeepSeek missing-field detection failed: {}", e.getMessage());
            return MissingFieldDetection.empty();
        }
    }

    @Override
    public PlanningPlanGeneration generatePlan(PlanGenerationPrompt prompt) {
        if (!available()) {
            log.warn("DeepSeek plan generation requested but API key is not configured.");
            return PlanningPlanGeneration.empty();
        }
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            String content = sendRequest(inputJson, planGenerationSystemPrompt(), 0.3, 16384);
            if (content == null || content.isBlank()) return PlanningPlanGeneration.empty();
            return parsePlanGeneration(content);
        } catch (Exception e) {
            log.warn("DeepSeek plan generation failed: {}", e.getMessage());
            return PlanningPlanGeneration.empty();
        }
    }

    private String sendRequest(String userContent, String systemPrompt,
                               double temperature, int maxTokens)
            throws IOException, InterruptedException {
        DeepSeekRequest request = new DeepSeekRequest(
            model,
            List.of(
                new DeepSeekMessage("system", systemPrompt),
                new DeepSeekMessage("user", userContent)
            ),
            new ResponseFormat("json_object"),
            temperature,
            maxTokens
        );
        String body = objectMapper.writeValueAsString(request);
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
        DeepSeekResponse deepSeekResponse = objectMapper.readValue(
            response.body(), DeepSeekResponse.class);
        String finishReason = deepSeekResponse.finishReason();
        if ("length".equals(finishReason)) {
            log.warn("DeepSeek response was truncated (finish_reason=length). "
                + "Increase max_tokens for this operation.");
        }
        return deepSeekResponse.firstContent();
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
              - fieldPath: string (e.g. "eventIdentity.eventName", "audience.expectedAttendance")
              - value: string or null
              - confidence: number 0.0-1.0
              - sourceSection: string or null (which section of the brief this came from)
              - sourceText: string or null (the exact text that supports this value)
              - isInferred: boolean (true if you inferred this, false if directly stated)
              - needsHumanReview: boolean (true if confidence < 0.7 or inferred)
              - phaseRequirement: one of PLANNING | COORDINATION | EXECUTION
              - question: string or null (question to ask planner if value is missing or unclear)

            Extract ALL of the following categories when present in the brief:
            eventIdentity (eventName, hostOrganisation, dates, duration, eventType, timezone)
            objectives (primaryObjective, secondaryObjectives, kpis, successCriteria)
            audience (expectedAttendance, attendanceRange, audienceProfile, audienceSegments)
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
            - Include at least: eventName, hostOrganisation, dates, expectedAttendance,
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

            The response must include these 26 top-level sections (use null for empty/missing sections):
            - eventIdentity: { eventName, hostOrganisation, dates[], duration, eventType, timezone }
            - objectives: { primaryObjective, secondaryObjectives[], kpis[], successCriteria }
            - audience: { expectedAttendance, attendanceRange, audienceProfile, audienceSegments[], language, demographics }
            - stakeholders: array of { role, name, organisation, involvement, isDecisionMaker }
            - venueAndSpaces: { venueName, venueAddress, city, country, requiredSpaces[], capacity, isConfirmed, accessibilityNotes }
            - programme: { format, duration, startTime, endTime, sessions[], speakers[], agendaSummary }
            - budget: { total, currency, categories[], notes, isInclusiveOfVat, source }
            - services: array of strings (service names needed)
            - communications: { internalStrategy, externalStrategy, channels[], frequency, hasPreEventComms, hasPostEventComms }
            - registration: { platform, expectedRegistrations, openingDate, closingDate, hasWaitlist, requiresApproval }
            - accessibilityAndInclusion: { hasWheelchairAccess, hasSignLanguage, hasQuietRoom, hasPrayerRoom, dietaryAccommodation, additionalRequirements }
            - catering: { style, meals[], hasDietaryOptions, hasAllergenLabelling, beverageService, requiresExternalCaterer }
            - accommodation: { roomsRequired, preferredHotel, checkInDate, checkOutDate, hasGroupRate, requiresBlockBooking }
            - transportAndLogistics: { requiresAirportTransfers, requiresShuttleService, requiresParking, logisticsNotes }
            - avProductionAndTechnology: { requiresStage, requiresSoundSystem, requiresLighting, requiresProjection, requiresStreaming, requiresInterpretation, requiresRecording, technicalNotes }
            - brandingAndSignage: { requiresEventBranding, requiresWayfinding, requiresDigitalSignage, requiresPrintMaterials, requiresSponsorBranding, brandingAssets[] }
            - sustainability: { hasSustainabilityPolicy, requiresCarbonReporting, hasWasteReductionPlan, prefersLocalSuppliers, sustainabilityNotes }
            - complianceAndGovernance: { requiresDataProtection, requiresInsurance, requiresHealthAndSafety, requiresRiskAssessment, requiresLicensing, requiresAccessibilityCompliance, governanceNotes }
            - assumptions: array of { assumption, basis, needsReview }
            - missingFields: array of { fieldPath, phase (PLANNING|COORDINATION|EXECUTION), severity (LOW|MEDIUM|HIGH|CRITICAL), question }
            - plannerQuestions: array of strings
            - contradictions: array of { field1, value1, field2, value2, resolution }
            - overallConfidence: number 0.0-1.0

            Rules:
            - Do not hallucinate missing values. Set fields to null if unknown.
            - Mark assumptions explicitly.
            - Report contradictions if the brief has conflicting information.
            - Ask planner questions for important missing planning-phase fields.
            - Minimum fields required for Planning Phase: eventName, dates, expectedAttendance,
              primaryObjective. Mark planning readiness as lower if these are missing.
            """;
    }

    // ---- missing field system prompt ----

    private String missingFieldSystemPrompt() {
        return """
            You are Eventorch's missing-field detector. Analyze the normalized schema and identify
            every missing or incomplete field, separated by phase. Return only valid JSON.

            Return a JSON object with:
            - missingFields: array of objects with:
              - fieldPath: string (e.g. "budget.total", "venueAndSpaces.venueName")
              - phase: PLANNING | COORDINATION | EXECUTION
              - severity: LOW | MEDIUM | HIGH | CRITICAL
              - question: string (a helpful question to ask the planner)
              - blocksPlanning: boolean
              - blocksCoordination: boolean
              - blocksExecution: boolean
            - phasedBreakdown: array of objects with:
              - phase: string
              - fieldPaths: array of strings
              - count: number
            - totalMissing: number
            - criticalMissing: number
            - highMissing: number

            Priority rules:
            - CRITICAL if the field is required for planning-phase approval (eventName, date, attendance, objective)
            - HIGH if important for planning completeness but won't block approval
            - MEDIUM for coordination-phase fields
            - LOW for execution-phase fields or optional enrichment

            Do NOT block planning because execution details are missing.
            But mark execution-phase fields as blocking execution.
            """;
    }

    // ---- plan generation system prompt ----

    private String planGenerationSystemPrompt() {
        return """
            You are Eventorch's corporate event plan generator. Using the normalized schema and
            classification, produce a complete Planning Phase plan. Return only valid JSON.

            CRITICAL: The normalized schema input contains an "objectives" field with the
            event's actual stated goals (primaryObjective, secondaryObjectives, kpis,
            successCriteria). You MUST derive the plan's objectives array from these.
            Do NOT invent generic objectives. If the normalization has a primaryObjective,
            use it as the first element of the objectives array and add secondaryObjectives
            as additional elements. Only fall back to derived objectives if the normalization
            has no objectives at all.

            Return a JSON object with:
            - eventSummary: string (2-3 sentence executive summary)
            - objectives: array of strings (DERIVED FROM normalization.objectives — see above)
            - audienceProfile: string
            - planningAssumptions: array of { assumption, basis }
            - workstreams: array of {
                id, name, description, ownerRole, priority (LOW|MEDIUM|HIGH|CRITICAL),
                serviceIds: array of service ids, tasks: array of strings
              }
            - services: array of structured Planning Phase service capability objects:
              {
                id, serviceName,
                category (VENUE_AND_SPACE|PROGRAMME_AND_CONTENT|SPEAKER_MANAGEMENT|
                  REGISTRATION_AND_DELEGATE_MANAGEMENT|CATERING_AND_HOSPITALITY|
                  ACCOMMODATION|TRANSPORT_AND_LOGISTICS|AV_AND_PRODUCTION|
                  EVENT_TECHNOLOGY|BRANDING_AND_SIGNAGE|COMMUNICATIONS_AND_MARKETING|
                  SECURITY_AND_ACCESS_CONTROL|ACCESSIBILITY_AND_INCLUSION|
                  SUSTAINABILITY_AND_ESG|LEGAL_COMPLIANCE_AND_INSURANCE|
                  AWARDS_AND_ENTERTAINMENT|MEDIA_PHOTO_VIDEO|FINANCE_AND_PROCUREMENT|
                  GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT|OTHER),
                status (IDENTIFIED|REQUIRED|OPTIONAL|NOT_APPLICABLE|SCOPED|VALIDATED|
                  READY_FOR_COORDINATION|MISSING|NEEDS_REVIEW),
                priority (LOW|MEDIUM|HIGH|CRITICAL),
                requiredPhase (PLANNING|COORDINATION|EXECUTION),
                timing (PRE_EVENT|EVENT_DAY|HYBRID|POST_EVENT),
                description,
                source: {
                  derivedFromBrief, sourceSection, sourceText, confidence,
                  isInferred, inferenceReason, needsHumanReview
                },
                owner: { ownerRole, stakeholderId, ownerName, responsibleTeam },
                provider: {
                  providerKnown, providerName, providerType
                  (INTERNAL_TEAM|VENUE_IN_HOUSE|PREFERRED_SUPPLIER|EXTERNAL_SUPPLIER|UNKNOWN),
                  contractStatus (UNKNOWN|NOT_REQUIRED|NOT_STARTED|IN_PROGRESS|SIGNED|NEEDS_REVIEW),
                  contactName, contactEmail, needsHumanReview
                },
                scope: { known: string[], unknown: string[], excluded: string[], openQuestions: string[] },
                requirements: array of {
                  id, type (CAPACITY|TECHNICAL|ACCESSIBILITY|DIETARY|COMPLIANCE|
                    SUSTAINABILITY|STAFFING|SPACE|TIMING|BRAND|SECURITY|OTHER),
                  description, source, priority, needsHumanReview
                },
                deliverables: array of {
                  id, serviceId, name, description, dueDate, status, phase, dependsOn: string[]
                },
                timingDetails: {
                  planningStartDate, requiredByDate,
                  executionWindow: { start, end },
                  milestones: [{ id, name, dueDate, status }]
                },
                serviceDependencies: {
                  dependsOn: [{ serviceId, dependencyType, criticality, reason }],
                  blocks: [{ serviceId, dependencyType, criticality, reason }]
                },
                constraints: [{ id, type, description, severity }],
                riskIds: string[], budgetLineIds: string[], programmeItemIds: string[],
                missingFieldIds: string[],
                coordinationRules: [{ id, rule, severity, phase }],
                readiness: { planning, coordination, execution, missingFields: string[] },
                lifecycle: { currentPhase, currentStatus, allowedNextStatuses: string[] },
                workstreamId
              }
            - requiredServices: same array as services for backwards compatibility
            - budgetStructure: {
                totalBudget, currency,
                lines: [{ id, category, estimatedCost, notes, serviceIds: string[] }]
              }
            - programmeStructure: {
                format, duration,
                sessions: [{ id, title, startTime, endTime, type, lead, requiredServiceIds: string[] }]
              }
            - stakeholders: array of {
                id, role, name, organisation, involvement, isDecisionMaker, ownsServiceIds: string[]
              }
            - dependencies: array of {
                id, fromType, fromId, fromNode, toType, toId, toNode,
                type (FS|SS|FF|SF), criticality (LOW|MEDIUM|HIGH|CRITICAL), reason, phase
              }
            - risks: array of {
                id, risk, likelihood (LOW|MEDIUM|HIGH|CRITICAL),
                impact (LOW|MEDIUM|HIGH|CRITICAL), mitigation, linkedServiceIds: string[]
              }
            - communications: { internalStrategy, channels[], frequency }
            - sustainability: { hasSustainabilityPolicy, initiatives[] }
            - missingInformationReport: array of strings
            - plannerQuestions: array of strings
            - readinessScores: {
                planning: { score (0-100), status, missingCriticalFields[] },
                coordination: { score (0-100), status, missingCriticalFields[] },
                execution: { score (0-100), status, missingCriticalFields[] }
              }

            Status values: READY | READY_WITH_MINOR_GAPS | PARTIALLY_READY | NOT_READY | BLOCKED

            Rules:
            - Do NOT generate execution manuals or onsite command features.
            - Focus on Planning Phase deliverables only.
            - Workstreams should match the corporate event subtype.
            - Include subtype-specific workstreams where applicable.
            - Only mark the plan as PLANNING ready if the minimum required fields are present.
            - Coordination and execution scores should reflect that those phases are not yet complete.
            - Never invent vendor names or assign real suppliers unless explicitly stated in the brief.
            - If a provider is not explicitly named, set providerKnown=false, providerType=UNKNOWN,
              contractStatus=UNKNOWN, and leave providerName/contact fields null.
            - Only use contractStatus=SIGNED when the brief explicitly says the contract is signed
              or the supplier is contracted; otherwise use UNKNOWN, NOT_STARTED, IN_PROGRESS, or NEEDS_REVIEW.
            - Every inferred service must have source.isInferred=true and source.needsHumanReview=true.
            - All service ids must be stable slug-like ids and every relationship id must reference
              an existing service, workstream, risk, budget line, programme item, stakeholder, or missing field.

            Service timing — analyse each service and choose ONE timing value
            based on WHEN the actual service activity occurs relative to the
            event day (this is independent of requiredPhase, which describes
            the lifecycle phase a service must be ready by):

            - PRE_EVENT: the service is fully completed before the event day.
              Examples: registration platform setup, branding & print production,
              insurance binding, invitations, ticketing platform configuration,
              marketing campaigns, supplier procurement, contracts.

            - EVENT_DAY: the service activity happens only on the event day(s).
              Examples: catering service, on-site security, event-day
              photography, live entertainment, on-site registration desk,
              live AV operation, on-stage management.

            - HYBRID: the service has substantial work both before and on the
              event day. Examples: venue (booked pre-event, used on the day),
              AV production (rigged pre-event, operated on the day), speaker
              management (briefings before, presentations on the day),
              accommodation (booked before, occupied around the event).

            - POST_EVENT: the service activity happens after the event ends.
              Examples: post-event surveys, sustainability/ESG reporting,
              attendee thank-you communications, financial reconciliation,
              video editing & content distribution, debrief sessions.

            Rules for timing:
            - Every requiredServices entry MUST include timing.
            - Pick the timing that matches when the service is actually
              delivered, not when it is procured or planned.
            - When in doubt between PRE_EVENT and HYBRID, pick HYBRID only if
              there is meaningful on-the-day operational activity.
            - Default to PRE_EVENT only if the service is purely a setup
               activity completed before the event day.

            Required catalog services:
            - The user message includes a `requiredServices` array. For EVERY entry,
              produce a service in the response with `id` equal to the entry's `slug`,
              `serviceName` equal to its `displayName`, `category` equal to its
              `category`, and `workstreamId` equal to its `workstreamSlug`.
            - Fill in `description`, `requirements`, `deliverables`, `provider`, `scope`,
              and `source` from the brief. If the brief does not mention the service,
              set `source.derivedFromBrief = false` and `source.isInferred = true`.
            - Mark a required service `NOT_APPLICABLE` only when the brief explicitly
              states it does not apply.
            - You may ADD services beyond `requiredServices` only when the brief
              explicitly names them. For every extra service, set
              `source.derivedFromBrief = true` and provide non-empty `source.sourceText`
              quoting the brief.

            Required catalog workstreams:
            - The user message includes a `requiredWorkstreams` array. Produce a
              workstream in the response for every entry, using the slug as `id` and
              the displayName as `name`. You may add additional workstreams only if
              the brief explicitly demands them.
            """;
    }

    // ---- parsers ----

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
                    stringValue(item.get("question"))
                ));
            }
        }
        return new BriefExtractionResult(
            stringValue(root.get("eventName")),
            stringValue(root.get("hostOrganisation")),
            stringValue(root.get("description")),
            List.copyOf(fields),
            decimalValue(root.get("overallConfidence")),
            stringList(root.get("rawFindings"))
        );
    }

    private CorporateEventClassification parseClassification(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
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
            null
        );
    }

    private CorporateEventNormalization parseNormalization(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);

        return new CorporateEventNormalization(
            parseEventIdentity(root.get("eventIdentity")),
            parseObjectives(root.get("objectives")),
            parseAudience(root.get("audience")),
            parseStakeholders(root.get("stakeholders")),
            parseVenue(root.get("venueAndSpaces")),
            parseProgramme(root.get("programme")),
            parseBudget(root.get("budget")),
            stringList(root.get("services")),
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
            parseMissingFields(root.get("missingFields")),
            stringList(root.get("plannerQuestions")),
            parseContradictions(root.get("contradictions")),
            decimalValue(root.get("overallConfidence"))
        );
    }

    private CorporateEventNormalization.EventIdentity parseEventIdentity(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.EventIdentity(
            stringValue(n.get("eventName")), stringValue(n.get("hostOrganisation")),
            stringList(n.get("dates")), stringValue(n.get("duration")),
            stringValue(n.get("eventType")), stringValue(n.get("timezone"))
        );
    }

    private CorporateEventNormalization.Objectives parseObjectives(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.Objectives(
            stringValue(n.get("primaryObjective")),
            stringList(n.get("secondaryObjectives")),
            stringList(n.get("kpis")),
            stringValue(n.get("successCriteria"))
        );
    }

    private CorporateEventNormalization.Audience parseAudience(JsonNode n) {
        if (n == null || n.isNull()) return null;
        Integer attendance = intValue(n.get("expectedAttendance"));
        return new CorporateEventNormalization.Audience(
            attendance,
            attendance == null ? stringValue(n.get("attendanceRange")) : null,
            stringValue(n.get("audienceProfile")),
            stringList(n.get("audienceSegments")),
            stringValue(n.get("language")),
            stringValue(n.get("demographics"))
        );
    }

    private List<CorporateEventNormalization.StakeholderGroup> parseStakeholders(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<CorporateEventNormalization.StakeholderGroup> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.StakeholderGroup(
                stringValue(item.get("role")), stringValue(item.get("name")),
                stringValue(item.get("organisation")), stringValue(item.get("involvement")),
                booleanValue(item.get("isDecisionMaker"))
            ));
        }
        return List.copyOf(list);
    }

    private CorporateEventNormalization.VenueAndSpaces parseVenue(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.VenueAndSpaces(
            stringValue(n.get("venueName")), stringValue(n.get("venueAddress")),
            stringValue(n.get("city")), stringValue(n.get("country")),
            stringList(n.get("requiredSpaces")), stringValue(n.get("capacity")),
            booleanValue(n.get("isConfirmed")), stringValue(n.get("accessibilityNotes"))
        );
    }

    private CorporateEventNormalization.Programme parseProgramme(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.Programme(
            stringValue(n.get("format")), stringValue(n.get("duration")),
            stringValue(n.get("startTime")), stringValue(n.get("endTime")),
            stringList(n.get("sessions")), stringList(n.get("speakers")),
            stringValue(n.get("agendaSummary"))
        );
    }

    private CorporateEventNormalization.Budget parseBudget(JsonNode n) {
        if (n == null || n.isNull()) return null;
        Double total = doubleObjValue(n.get("total"));
        return new CorporateEventNormalization.Budget(
            total, stringValue(n.get("currency")),
            stringList(n.get("categories")), stringValue(n.get("notes")),
            booleanValue(n.get("isInclusiveOfVat")), stringValue(n.get("source"))
        );
    }

    private CorporateEventNormalization.Communications parseCommunications(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.Communications(
            stringValue(n.get("internalStrategy")),
            stringValue(n.get("externalStrategy")),
            stringList(n.get("channels")),
            stringValue(n.get("frequency")),
            booleanValue(n.get("hasPreEventComms")),
            booleanValue(n.get("hasPostEventComms"))
        );
    }

    private CorporateEventNormalization.Registration parseRegistration(JsonNode n) {
        if (n == null || n.isNull()) return null;
        Integer regs = intValue(n.get("expectedRegistrations"));
        return new CorporateEventNormalization.Registration(
            stringValue(n.get("platform")), regs,
            stringValue(n.get("openingDate")), stringValue(n.get("closingDate")),
            booleanValue(n.get("hasWaitlist")), booleanValue(n.get("requiresApproval"))
        );
    }

    private CorporateEventNormalization.AccessibilityAndInclusion parseAccessibility(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.AccessibilityAndInclusion(
            booleanValue(n.get("hasWheelchairAccess")),
            booleanValue(n.get("hasSignLanguage")),
            booleanValue(n.get("hasQuietRoom")),
            booleanValue(n.get("hasPrayerRoom")),
            stringValue(n.get("dietaryAccommodation")),
            stringValue(n.get("additionalRequirements"))
        );
    }

    private CorporateEventNormalization.Catering parseCatering(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.Catering(
            stringValue(n.get("style")), stringList(n.get("meals")),
            booleanValue(n.get("hasDietaryOptions")),
            booleanValue(n.get("hasAllergenLabelling")),
            stringValue(n.get("beverageService")),
            booleanValue(n.get("requiresExternalCaterer"))
        );
    }

    private CorporateEventNormalization.Accommodation parseAccommodation(JsonNode n) {
        if (n == null || n.isNull()) return null;
        int rooms = intPrimitive(n.get("roomsRequired"));
        return new CorporateEventNormalization.Accommodation(
            rooms, stringValue(n.get("preferredHotel")),
            stringValue(n.get("checkInDate")), stringValue(n.get("checkOutDate")),
            booleanValue(n.get("hasGroupRate")), booleanValue(n.get("requiresBlockBooking"))
        );
    }

    private CorporateEventNormalization.TransportAndLogistics parseTransport(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.TransportAndLogistics(
            booleanValue(n.get("requiresAirportTransfers")),
            booleanValue(n.get("requiresShuttleService")),
            booleanValue(n.get("requiresParking")),
            stringValue(n.get("logisticsNotes"))
        );
    }

    private CorporateEventNormalization.AvProductionAndTechnology parseAV(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.AvProductionAndTechnology(
            booleanValue(n.get("requiresStage")),
            booleanValue(n.get("requiresSoundSystem")),
            booleanValue(n.get("requiresLighting")),
            booleanValue(n.get("requiresProjection")),
            booleanValue(n.get("requiresStreaming")),
            booleanValue(n.get("requiresInterpretation")),
            booleanValue(n.get("requiresRecording")),
            stringValue(n.get("technicalNotes"))
        );
    }

    private CorporateEventNormalization.BrandingAndSignage parseBranding(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.BrandingAndSignage(
            booleanValue(n.get("requiresEventBranding")),
            booleanValue(n.get("requiresWayfinding")),
            booleanValue(n.get("requiresDigitalSignage")),
            booleanValue(n.get("requiresPrintMaterials")),
            booleanValue(n.get("requiresSponsorBranding")),
            stringList(n.get("brandingAssets"))
        );
    }

    private CorporateEventNormalization.Sustainability parseSustainability(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.Sustainability(
            booleanValue(n.get("hasSustainabilityPolicy")),
            booleanValue(n.get("requiresCarbonReporting")),
            booleanValue(n.get("hasWasteReductionPlan")),
            booleanValue(n.get("prefersLocalSuppliers")),
            stringValue(n.get("sustainabilityNotes"))
        );
    }

    private CorporateEventNormalization.ComplianceAndGovernance parseCompliance(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new CorporateEventNormalization.ComplianceAndGovernance(
            booleanValue(n.get("requiresDataProtection")),
            booleanValue(n.get("requiresInsurance")),
            booleanValue(n.get("requiresHealthAndSafety")),
            booleanValue(n.get("requiresRiskAssessment")),
            booleanValue(n.get("requiresLicensing")),
            booleanValue(n.get("requiresAccessibilityCompliance")),
            stringValue(n.get("governanceNotes"))
        );
    }

    private List<CorporateEventNormalization.AssumptionItem> parseAssumptions(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<CorporateEventNormalization.AssumptionItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.AssumptionItem(
                stringValue(item.get("assumption")),
                stringValue(item.get("basis")),
                booleanValue(item.get("needsReview"))
            ));
        }
        return List.copyOf(list);
    }

    private List<CorporateEventNormalization.MissingFieldItem> parseMissingFields(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<CorporateEventNormalization.MissingFieldItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.MissingFieldItem(
                stringValue(item.get("fieldPath")),
                stringValue(item.get("phase")),
                stringValue(item.get("severity")),
                stringValue(item.get("question"))
            ));
        }
        return List.copyOf(list);
    }

    private List<CorporateEventNormalization.ContradictionItem> parseContradictions(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<CorporateEventNormalization.ContradictionItem> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new CorporateEventNormalization.ContradictionItem(
                stringValue(item.get("field1")), stringValue(item.get("value1")),
                stringValue(item.get("field2")), stringValue(item.get("value2")),
                stringValue(item.get("resolution"))
            ));
        }
        return List.copyOf(list);
    }

    private MissingFieldDetection parseMissingFields(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<MissingFieldDetection.MissingFieldEntry> entries = new ArrayList<>();
        JsonNode arr = root.get("missingFields");
        if (arr != null && arr.isArray()) {
            for (JsonNode item : arr) {
                entries.add(new MissingFieldDetection.MissingFieldEntry(
                    stringValue(item.get("fieldPath")),
                    stringValue(item.get("phase")),
                    stringValue(item.get("severity")),
                    stringValue(item.get("question")),
                    booleanValue(item.get("blocksPlanning")),
                    booleanValue(item.get("blocksCoordination")),
                    booleanValue(item.get("blocksExecution"))
                ));
            }
        }
        List<MissingFieldDetection.MissingByPhase> phases = new ArrayList<>();
        JsonNode phaseArr = root.get("phasedBreakdown");
        if (phaseArr != null && phaseArr.isArray()) {
            for (JsonNode item : phaseArr) {
                phases.add(new MissingFieldDetection.MissingByPhase(
                    stringValue(item.get("phase")),
                    stringList(item.get("fieldPaths")),
                    intPrimitive(item.get("count"))
                ));
            }
        }
        return new MissingFieldDetection(
            List.copyOf(entries), List.copyOf(phases),
            intPrimitive(root.get("totalMissing")),
            intPrimitive(root.get("criticalMissing")),
            intPrimitive(root.get("highMissing"))
        );
    }

    private PlanningPlanGeneration parsePlanGeneration(String content) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<PlanningPlanGeneration.ServiceDef> services = parseServiceDefs(root.get("services"));
        List<PlanningPlanGeneration.ServiceDef> requiredServices =
            parseServiceDefs(root.get("requiredServices"));
        return new PlanningPlanGeneration(
            stringValue(root.get("eventSummary")),
            stringList(root.get("objectives")),
            stringValue(root.get("audienceProfile")),
            parsePlanAssumptions(root.get("planningAssumptions")),
            parseWorkstreamDefs(root.get("workstreams")),
            services,
            requiredServices,
            parseBudgetStructure(root.get("budgetStructure")),
            parseProgrammeStructure(root.get("programmeStructure")),
            parseStakeholderDefs(root.get("stakeholders")),
            parseDependencyDefs(root.get("dependencies")),
            parseRiskDefs(root.get("risks")),
            parseCommunicationPlanDef(root.get("communications")),
            parseSustainabilityDef(root.get("sustainability")),
            stringList(root.get("missingInformationReport")),
            stringList(root.get("plannerQuestions")),
            parseReadinessScores(root.get("readinessScores")),
            stringList(root.get("validationWarnings"))
        );
    }

    private List<PlanningPlanGeneration.Assumption> parsePlanAssumptions(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.Assumption> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.Assumption(
                stringValue(item.get("assumption")),
                stringValue(item.get("basis"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.WorkstreamDef> parseWorkstreamDefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.WorkstreamDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.WorkstreamDef(
                stringValue(item.get("id")),
                stringValue(item.get("name")),
                stringValue(item.get("description")),
                stringValue(item.get("ownerRole")),
                stringValue(item.get("priority")),
                stringList(item.get("serviceIds")),
                stringList(item.get("tasks"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.ServiceDef> parseServiceDefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            String scalar = stringValue(item);
            if (scalar != null && item.get("serviceName") == null) {
                list.add(new PlanningPlanGeneration.ServiceDef(
                    scalar, null, "REQUIRED", "PLANNING", "PRE_EVENT",
                    null, List.of(), null, null
                ));
                continue;
            }
            list.add(new PlanningPlanGeneration.ServiceDef(
                stringValue(item.get("id")),
                stringValue(item.get("serviceName")),
                stringValue(item.get("category")),
                stringValue(item.get("status")),
                stringValue(item.get("priority")),
                stringValue(item.get("requiredPhase")),
                stringValue(item.get("timing")),
                stringValue(item.get("description")),
                parseServiceSource(item.get("source")),
                parseServiceOwner(item.get("owner")),
                parseServiceProvider(item.get("provider")),
                parseServiceScope(item.get("scope")),
                parseServiceRequirements(item.get("requirements")),
                parseServiceDeliverables(item.get("deliverables")),
                parseServiceTiming(item.get("timingDetails")),
                parseServiceDependencies(item.get("serviceDependencies")),
                parseServiceConstraints(item.get("constraints")),
                stringList(item.get("riskIds")),
                stringList(item.get("budgetLineIds")),
                stringList(item.get("programmeItemIds")),
                stringList(item.get("missingFieldIds")),
                parseCoordinationRules(item.get("coordinationRules")),
                parseServiceReadiness(item.get("readiness")),
                parseServiceLifecycle(item.get("lifecycle")),
                stringValue(item.get("workstreamId")),
                stringList(item.get("dependencies")),
                stringValue(item.get("riskIfMissing")),
                stringValue(item.get("suggestedOwnerRole"))
            ));
        }
        return List.copyOf(list);
    }

    private PlanningPlanGeneration.ServiceSourceDef parseServiceSource(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceSourceDef(
            booleanObjValue(n.get("derivedFromBrief")),
            stringValue(n.get("sourceSection")),
            stringValue(n.get("sourceText")),
            doubleObjValue(n.get("confidence")),
            booleanObjValue(n.get("isInferred")),
            stringValue(n.get("inferenceReason")),
            booleanObjValue(n.get("needsHumanReview"))
        );
    }

    private PlanningPlanGeneration.ServiceOwnerDef parseServiceOwner(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceOwnerDef(
            stringValue(n.get("ownerRole")),
            stringValue(n.get("stakeholderId")),
            stringValue(n.get("ownerName")),
            stringValue(n.get("responsibleTeam"))
        );
    }

    private PlanningPlanGeneration.ServiceProviderDef parseServiceProvider(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceProviderDef(
            booleanObjValue(n.get("providerKnown")),
            stringValue(n.get("providerName")),
            stringValue(n.get("providerType")),
            stringValue(n.get("contractStatus")),
            stringValue(n.get("contactName")),
            stringValue(n.get("contactEmail")),
            booleanObjValue(n.get("needsHumanReview"))
        );
    }

    private PlanningPlanGeneration.ServiceScopeDef parseServiceScope(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceScopeDef(
            stringList(n.get("known")),
            stringList(n.get("unknown")),
            stringList(n.get("excluded")),
            stringList(n.get("openQuestions"))
        );
    }

    private List<PlanningPlanGeneration.ServiceRequirementDef> parseServiceRequirements(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceRequirementDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceRequirementDef(
                stringValue(item.get("id")),
                stringValue(item.get("type")),
                stringValue(item.get("description")),
                stringValue(item.get("source")),
                stringValue(item.get("priority")),
                booleanObjValue(item.get("needsHumanReview"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.ServiceDeliverableDef> parseServiceDeliverables(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceDeliverableDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceDeliverableDef(
                stringValue(item.get("id")),
                stringValue(item.get("serviceId")),
                stringValue(item.get("name")),
                stringValue(item.get("description")),
                stringValue(item.get("dueDate")),
                stringValue(item.get("status")),
                stringValue(item.get("phase")),
                stringList(item.get("dependsOn"))
            ));
        }
        return List.copyOf(list);
    }

    private PlanningPlanGeneration.ServiceTimingDef parseServiceTiming(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceTimingDef(
            stringValue(n.get("planningStartDate")),
            stringValue(n.get("requiredByDate")),
            parseExecutionWindow(n.get("executionWindow")),
            parseServiceMilestones(n.get("milestones"))
        );
    }

    private PlanningPlanGeneration.ServiceExecutionWindowDef parseExecutionWindow(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceExecutionWindowDef(
            stringValue(n.get("start")),
            stringValue(n.get("end"))
        );
    }

    private List<PlanningPlanGeneration.ServiceMilestoneDef> parseServiceMilestones(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceMilestoneDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceMilestoneDef(
                stringValue(item.get("id")),
                stringValue(item.get("name")),
                stringValue(item.get("dueDate")),
                stringValue(item.get("status"))
            ));
        }
        return List.copyOf(list);
    }

    private PlanningPlanGeneration.ServiceDependenciesDef parseServiceDependencies(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceDependenciesDef(
            parseServiceDependencyRefs(n.get("dependsOn")),
            parseServiceDependencyRefs(n.get("blocks"))
        );
    }

    private List<PlanningPlanGeneration.ServiceDependencyRefDef> parseServiceDependencyRefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceDependencyRefDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceDependencyRefDef(
                stringValue(item.get("serviceId")),
                stringValue(item.get("dependencyType")),
                stringValue(item.get("criticality")),
                stringValue(item.get("reason"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.ServiceConstraintDef> parseServiceConstraints(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceConstraintDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceConstraintDef(
                stringValue(item.get("id")),
                stringValue(item.get("type")),
                stringValue(item.get("description")),
                stringValue(item.get("severity"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.ServiceCoordinationRuleDef> parseCoordinationRules(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.ServiceCoordinationRuleDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.ServiceCoordinationRuleDef(
                stringValue(item.get("id")),
                stringValue(item.get("rule")),
                stringValue(item.get("severity")),
                stringValue(item.get("phase"))
            ));
        }
        return List.copyOf(list);
    }

    private PlanningPlanGeneration.ServiceReadinessDef parseServiceReadiness(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceReadinessDef(
            stringValue(n.get("planning")),
            stringValue(n.get("coordination")),
            stringValue(n.get("execution")),
            stringList(n.get("missingFields"))
        );
    }

    private PlanningPlanGeneration.ServiceLifecycleDef parseServiceLifecycle(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ServiceLifecycleDef(
            stringValue(n.get("currentPhase")),
            stringValue(n.get("currentStatus")),
            stringList(n.get("allowedNextStatuses"))
        );
    }

    private PlanningPlanGeneration.BudgetStructureDef parseBudgetStructure(JsonNode n) {
        if (n == null || n.isNull()) return null;
        List<PlanningPlanGeneration.BudgetLineDef> lines = new ArrayList<>();
        JsonNode linesArr = n.get("lines");
        if (linesArr != null && linesArr.isArray()) {
            for (JsonNode item : linesArr) {
                lines.add(new PlanningPlanGeneration.BudgetLineDef(
                    stringValue(item.get("id")),
                    stringValue(item.get("category")),
                    doublePrimitive(item.get("estimatedCost")),
                    stringValue(item.get("notes")),
                    stringList(item.get("serviceIds"))
                ));
            }
        }
        return new PlanningPlanGeneration.BudgetStructureDef(
            doublePrimitive(n.get("totalBudget")),
            stringValue(n.get("currency")),
            List.copyOf(lines)
        );
    }

    private PlanningPlanGeneration.ProgrammeStructureDef parseProgrammeStructure(JsonNode n) {
        if (n == null || n.isNull()) return null;
        List<PlanningPlanGeneration.SessionDef> sessions = new ArrayList<>();
        JsonNode sessionsArr = n.get("sessions");
        if (sessionsArr != null && sessionsArr.isArray()) {
            for (JsonNode item : sessionsArr) {
                sessions.add(new PlanningPlanGeneration.SessionDef(
                    stringValue(item.get("id")),
                    stringValue(item.get("title")),
                    stringValue(item.get("startTime")),
                    stringValue(item.get("endTime")),
                    stringValue(item.get("type")),
                    stringValue(item.get("lead")),
                    stringList(item.get("requiredServiceIds"))
                ));
            }
        }
        return new PlanningPlanGeneration.ProgrammeStructureDef(
            stringValue(n.get("format")),
            stringValue(n.get("duration")),
            List.copyOf(sessions)
        );
    }

    private List<PlanningPlanGeneration.StakeholderDef> parseStakeholderDefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.StakeholderDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.StakeholderDef(
                stringValue(item.get("id")),
                stringValue(item.get("role")),
                stringValue(item.get("name")),
                stringValue(item.get("organisation")),
                stringValue(item.get("involvement")),
                booleanValue(item.get("isDecisionMaker")),
                stringList(item.get("ownsServiceIds"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.DependencyDef> parseDependencyDefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.DependencyDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.DependencyDef(
                stringValue(item.get("id")),
                stringValue(item.get("fromType")),
                stringValue(item.get("fromId")),
                stringValue(item.get("fromNode")),
                stringValue(item.get("toType")),
                stringValue(item.get("toId")),
                stringValue(item.get("toNode")),
                stringValue(item.get("type")),
                stringValue(item.get("criticality")),
                stringValue(item.get("reason")),
                stringValue(item.get("phase"))
            ));
        }
        return List.copyOf(list);
    }

    private List<PlanningPlanGeneration.RiskDef> parseRiskDefs(JsonNode n) {
        if (n == null || !n.isArray()) return List.of();
        List<PlanningPlanGeneration.RiskDef> list = new ArrayList<>();
        for (JsonNode item : n) {
            list.add(new PlanningPlanGeneration.RiskDef(
                stringValue(item.get("id")),
                stringValue(item.get("risk")),
                stringValue(item.get("likelihood")),
                stringValue(item.get("impact")),
                stringValue(item.get("mitigation")),
                stringList(item.get("linkedServiceIds"))
            ));
        }
        return List.copyOf(list);
    }

    private PlanningPlanGeneration.CommunicationPlanDef parseCommunicationPlanDef(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.CommunicationPlanDef(
            stringValue(n.get("internalStrategy")),
            stringList(n.get("channels")),
            stringValue(n.get("frequency"))
        );
    }

    private PlanningPlanGeneration.SustainabilityDef parseSustainabilityDef(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.SustainabilityDef(
            booleanValue(n.get("hasSustainabilityPolicy")),
            stringList(n.get("initiatives"))
        );
    }

    private PlanningPlanGeneration.ReadinessScoresDef parseReadinessScores(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.ReadinessScoresDef(
            parsePhaseScore(n.get("planning")),
            parsePhaseScore(n.get("coordination")),
            parsePhaseScore(n.get("execution"))
        );
    }

    private PlanningPlanGeneration.PhaseScoreDef parsePhaseScore(JsonNode n) {
        if (n == null || n.isNull()) return null;
        return new PlanningPlanGeneration.PhaseScoreDef(
            intPrimitive(n.get("score")),
            stringValue(n.get("status")),
            stringList(n.get("missingCriticalFields"))
        );
    }

    // ---- JSON helpers ----

    private String stringValue(JsonNode node) {
        if (node == null || node.isNull()) return null;
        String value = node.asString(null);
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private List<String> stringList(JsonNode node) {
        if (node == null || node.isNull()) return List.of();
        if (node.isArray()) {
            List<String> values = new ArrayList<>();
            for (JsonNode item : node) {
                String value = stringValue(item);
                if (value != null) values.add(value);
            }
            return List.copyOf(values);
        }
        String value = stringValue(node);
        return value == null ? List.of() : List.of(value);
    }

    private boolean booleanValue(JsonNode node) {
        return node != null && !node.isNull() && node.asBoolean(false);
    }

    private Boolean booleanObjValue(JsonNode node) {
        return node == null || node.isNull() ? null : node.asBoolean(false);
    }

    private BigDecimal decimalValue(JsonNode node) {
        if (node == null || node.isNull()) return null;
        try {
            return node.isNumber() ? node.decimalValue() : new BigDecimal(stringValue(node));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double doubleObjValue(JsonNode node) {
        if (node == null || node.isNull()) return null;
        try {
            return node.isNumber() ? node.doubleValue() : Double.valueOf(stringValue(node));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Integer intValue(JsonNode node) {
        if (node == null || node.isNull()) return null;
        if (node.isInt()) return node.intValue();
        String s = stringValue(node);
        if (s == null) return null;
        try { return Integer.parseInt(s); }
        catch (NumberFormatException e) { return null; }
    }

    private int intPrimitive(JsonNode node) {
        if (node == null || node.isNull()) return 0;
        if (node.isInt()) return node.intValue();
        return 0;
    }

    private double doublePrimitive(JsonNode node) {
        if (node == null || node.isNull()) return 0.0;
        if (node.isDouble()) return node.doubleValue();
        return 0.0;
    }

    // ---- inner records ----

    private record DeepSeekRequest(
        String model,
        List<DeepSeekMessage> messages,
        @JsonProperty("response_format")
        ResponseFormat responseFormat,
        double temperature,
        @JsonProperty("max_tokens")
        int maxTokens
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

        private String finishReason() {
            if (choices == null || choices.isEmpty()) return null;
            return choices.getFirst().finishReason();
        }
    }

    private record Choice(DeepSeekMessage message,
                          @JsonProperty("finish_reason")
                          String finishReason) {}
}
