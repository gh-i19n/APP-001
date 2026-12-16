package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.port.BigIdeaVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaGenerationService {

    private final ApplicationTime applicationTime;

    private static final Set<String> EDITABLE_TEXT_FIELDS = Set.of(
        "businessObjective", "singleMindedProposition", "bigIdea", "theme", "tagline",
        "keyMessage", "rationale", "businessContext", "strategicPriority",
        "strategicTension", "audienceInsight", "organizationalRelevance",
        "distinctiveness", "primaryAudience", "currentAudienceState", "desiredAudienceState"
    );
    private static final Map<String, Set<String>> EDITABLE_NESTED_FIELDS = Map.of(
        "applicationGuide", Set.of("preEventCommunication", "arrivalMoment", "openingKeynote",
            "leadershipContent", "agenda", "workshops", "networking", "clientCommitment",
            "awards", "visualDesign", "closingMoment", "postEvent"),
        "visualDirection", Set.of("toneOfVoice", "stageDirection", "brandGuardrails")
    );

    private final CorporateEventAIPort aiPort;
    private final CorporateEventPlanRepository planRepository;
    private final BigIdeaVersionPort bigIdeaVersionPort;
    private final PlanningIssueRepository planningIssueRepository;
    private final BriefUnderstandingService briefUnderstandingService;
    private final PlanObjectiveService planObjectiveService;
    private final ConceptBaselineService conceptBaselineService;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public BigIdea generateBigIdea(UUID planId) {
        conceptBaselineService.requireEditablePlan(planId);
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        BigIdea existing = getBigIdea(planId);
        ensureRegenerationAllowed(existing);
        ensureNoOpenBriefIssues(plan.getEventId());

        CorporateEventNormalization norm = normalizationForBigIdea(planId);
        List<PlanObjectiveService.ObjectiveDto> objectives = requireObjectives(planId);
        CorporateEventAIPort.BigIdeaPrompt prompt = buildPrompt(plan, norm, objectives);

        BigIdea generated = aiPort.generateBigIdea(prompt);
        if (generated == null) {
            throw new IllegalStateException("AI provider returned no Big Idea. Check configuration.");
        }
        if (generated.bigIdea() == null && generated.businessObjective() == null && generated.theme() == null) {
            throw new IllegalStateException(
                "AI returned an empty Big Idea — all critical fields are null. " +
                "Check that the event brief has sufficient content and the AI provider is responsive.");
        }

        int newVersion = (existing != null && existing.version() != null) ? existing.version() + 1 : 1;
        BigIdea bigIdea = new BigIdea(
            "GENERATED",
            newVersion,
            applicationTime.now().toString(),
            generated.lockedSections(),
            generated.businessObjective(),
            generated.businessContext(),
            generated.strategicPriority(),
            generated.primaryAudience(),
            generated.currentAudienceState(),
            generated.desiredAudienceState(),
            generated.strategicTension(),
            generated.audienceInsight(),
            generated.singleMindedProposition(),
            generated.bigIdea(),
            generated.theme(),
            generated.tagline(),
            generated.keyMessage(),
            generated.rationale(),
            generated.organizationalRelevance(),
            generated.distinctiveness(),
            generated.audienceTransformation(),
            generated.experiencePrinciples(),
            generated.applicationGuide(),
            generated.visualDirection(),
            generated.aiMetadata()
        );

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(bigIdea));
        } catch (Exception e) {
            log.warn("Failed to serialise Big Idea for plan {} ({}).", planId, e.getClass().getSimpleName());
            throw new IllegalStateException("Failed to store Big Idea.", e);
        }
        planRepository.save(plan);
        return bigIdea;
    }

    private void ensureNoOpenBriefIssues(UUID eventId) {
        boolean hasOpenIssue = planningIssueRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .anyMatch(issue -> issue.isBriefClarification() && issue.isUnsettled());
        if (hasOpenIssue) {
            throw new IllegalStateException(
                "Resolve all open Brief questions before generating the Big Idea.");
        }
    }

    @Transactional
    public BigIdea regenerateSection(UUID planId, String sectionKey) {
        conceptBaselineService.requireEditablePlan(planId);
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new IllegalStateException("No Big Idea found for plan: " + planId);
        }
        ensureRegenerationAllowed(existing);

        CorporateEventNormalization norm = normalizationForBigIdea(planId);
        List<PlanObjectiveService.ObjectiveDto> objectives = requireObjectives(planId);
        CorporateEventAIPort.BigIdeaPrompt context = buildPrompt(plan, norm, objectives);

        String existingJson;
        try {
            existingJson = objectMapper.writeValueAsString(existing);
        } catch (Exception e) {
            log.warn("Failed to serialise existing Big Idea for plan {} ({}).",
                planId, e.getClass().getSimpleName());
            existingJson = null;
        }

        CorporateEventAIPort.BigIdeaSectionPrompt sectionPrompt =
            new CorporateEventAIPort.BigIdeaSectionPrompt(sectionKey, context, existingJson, null);

        BigIdea partial = aiPort.regenerateBigIdeaSection(sectionPrompt);
        if (partial == null) {
            throw new IllegalStateException("AI provider returned no partial Big Idea for section: " + sectionKey);
        }

        BigIdea merged = mergeSection(existing, partial, sectionKey);
        int newVersion = existing.version() != null ? existing.version() + 1 : 2;
        String newStatus = "UNDER_REVIEW".equals(existing.status())
            || "CHANGES_REQUESTED".equals(existing.status())
            || "APPROVED".equals(existing.status()) ? "GENERATED" : merged.status();
        BigIdea updated = new BigIdea(
            newStatus,
            newVersion,
            merged.generatedAt(),
            merged.lockedSections(),
            merged.businessObjective(),
            merged.businessContext(),
            merged.strategicPriority(),
            merged.primaryAudience(),
            merged.currentAudienceState(),
            merged.desiredAudienceState(),
            merged.strategicTension(),
            merged.audienceInsight(),
            merged.singleMindedProposition(),
            merged.bigIdea(),
            merged.theme(),
            merged.tagline(),
            merged.keyMessage(),
            merged.rationale(),
            merged.organizationalRelevance(),
            merged.distinctiveness(),
            merged.audienceTransformation(),
            merged.experiencePrinciples(),
            merged.applicationGuide(),
            merged.visualDirection(),
            merged.aiMetadata()
        );

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(updated));
        } catch (Exception e) {
            log.warn("Failed to serialise updated Big Idea for plan {} ({}).",
                planId, e.getClass().getSimpleName());
            throw new IllegalStateException("Failed to store updated Big Idea.", e);
        }
        planRepository.save(plan);
        return updated;
    }

    private void ensureRegenerationAllowed(BigIdea bigIdea) {
        // Regeneration is always allowed; approving snapshots a version and re-generation starts a new cycle.
    }

    private BigIdea mergeSection(BigIdea existing, BigIdea partial, String sectionKey) {
        return switch (sectionKey) {
            case "strategic-foundation" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                partial.strategicTension(), partial.audienceInsight(), partial.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "big-idea" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                partial.bigIdea(), partial.theme(), partial.tagline(), partial.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "rationale" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                partial.rationale(), partial.organizationalRelevance(), partial.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "audience" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                partial.primaryAudience(), partial.currentAudienceState(), partial.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                partial.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "experience-principles" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), partial.experiencePrinciples(),
                existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "application-guide" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                partial.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
            );
            case "visual-direction" -> new BigIdea(
                existing.status(), existing.version(), existing.generatedAt(), existing.lockedSections(),
                existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
                existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
                existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
                existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
                existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
                existing.audienceTransformation(), existing.experiencePrinciples(),
                existing.applicationGuide(), partial.visualDirection(), existing.aiMetadata()
            );
            default -> throw new IllegalArgumentException("Unknown section key: " + sectionKey);
        };
    }

    public BigIdea getBigIdea(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        if (plan.getBigIdeaJson() == null || plan.getBigIdeaJson().isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(plan.getBigIdeaJson(), BigIdea.class);
        } catch (Exception e) {
            log.warn("Failed to deserialise Big Idea for plan {} ({}).",
                planId, e.getClass().getSimpleName());
            return null;
        }
    }

    @Transactional
    public BigIdea approveBigIdea(UUID planId, UUID approvedBy) {
        conceptBaselineService.requireEditablePlan(planId);
        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new NoSuchElementException("No Big Idea found for plan: " + planId);
        }
        BigIdea approved = new BigIdea(
            "APPROVED", existing.version(), existing.generatedAt(), existing.lockedSections(),
            existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
            existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
            existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
            existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
            existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
            existing.audienceTransformation(), existing.experiencePrinciples(),
            existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
        );
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(approved));
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist Big Idea approval", e);
        }

        int versionNumber = plan.getLatestBigIdeaVersionNumber() + 1;
        Instant approvedAt = applicationTime.now();

        BigIdeaVersion version = new BigIdeaVersion();
        version.setPlanId(planId);
        version.setVersionNumber(versionNumber);
        version.setSnapshotJson(plan.getBigIdeaJson());
        version.setApprovedBy(approvedBy);
        version.setApprovedAt(approvedAt);
        bigIdeaVersionPort.save(version);

        plan.setLatestBigIdeaVersionNumber(versionNumber);
        plan.setLatestApprovedBigIdeaVersionId(version.getId());
        planRepository.save(plan);

        return approved;
    }

    @Transactional
    public BigIdea patchDraft(UUID planId, Map<String, JsonNode> fields) {
        conceptBaselineService.requireEditablePlan(planId);
        validateDraftFields(fields);
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        String existing = plan.getBigIdeaJson();
        if (existing == null || existing.isBlank()) {
            throw new IllegalStateException("No Big Idea found for plan: " + planId);
        }

        ObjectNode root;
        try {
            root = (ObjectNode) objectMapper.readTree(existing);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to read Big Idea.", e);
        }

        fields.forEach((key, value) -> {
            JsonNode current = root.get(key);
            if (value != null && value.isObject() && current != null && current.isObject()) {
                ObjectNode source = (ObjectNode) value;
                ObjectNode target = (ObjectNode) current;
                for (String name : source.propertyNames()) {
                    target.set(name, source.get(name));
                }
            } else {
                root.set(key, value);
            }
        });

        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(root));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to store Big Idea.", e);
        }

        BigIdea draft = deserializeBigIdea(plan.getBigIdeaJson());
        String status = draft.status();
        if ("UNDER_REVIEW".equals(status) || "CHANGES_REQUESTED".equals(status)) {
            if (!contentEquals(deserializeBigIdea(existing), draft)) {
                root.put("status", "GENERATED");
                try {
                    plan.setBigIdeaJson(objectMapper.writeValueAsString(root));
                } catch (Exception e) {
                    throw new IllegalStateException("Failed to store Big Idea.", e);
                }
            }
        } else if ("APPROVED".equals(status) || "GENERATED".equals(status)) {
            String resolved = resolveStatusAfterEdit(plan, draft);
            if (!resolved.equals(status)) {
                root.put("status", resolved);
                try {
                    plan.setBigIdeaJson(objectMapper.writeValueAsString(root));
                } catch (Exception e) {
                    throw new IllegalStateException("Failed to store Big Idea.", e);
                }
            }
        }

        planRepository.save(plan);
        return deserializeBigIdea(plan.getBigIdeaJson());
    }

    private void validateDraftFields(Map<String, JsonNode> fields) {
        if (fields == null || fields.isEmpty()) {
            throw new IllegalArgumentException("Choose at least one Big Idea field to update.");
        }
        fields.forEach((key, value) -> {
            if (EDITABLE_TEXT_FIELDS.contains(key) && isEditableText(value)) {
                return;
            }
            Set<String> allowedChildren = EDITABLE_NESTED_FIELDS.get(key);
            if (allowedChildren != null && value != null && value.isObject()) {
                for (String child : value.propertyNames()) {
                    if (!allowedChildren.contains(child) || !isEditableText(value.get(child))) {
                        throw new IllegalArgumentException("Invalid Big Idea field: " + key + "." + child);
                    }
                }
                return;
            }
            throw new IllegalArgumentException("Invalid Big Idea field: " + key);
        });
    }

    private boolean isEditableText(JsonNode value) {
        return value == null || value.isNull() || value.isString();
    }

    private String resolveStatusAfterEdit(CorporateEventPlan plan, BigIdea draft) {
        if (plan.getLatestApprovedBigIdeaVersionId() == null) {
            return "GENERATED";
        }
        BigIdeaVersion approvedVersion = bigIdeaVersionPort
            .findById(plan.getLatestApprovedBigIdeaVersionId())
            .orElse(null);
        if (approvedVersion == null) {
            return "GENERATED";
        }
        BigIdea approved = deserializeBigIdea(approvedVersion.getSnapshotJson());
        return contentEquals(draft, approved) ? "APPROVED" : "GENERATED";
    }

    private boolean contentEquals(BigIdea a, BigIdea b) {
        return Objects.equals(a.businessObjective(), b.businessObjective())
            && Objects.equals(a.businessContext(), b.businessContext())
            && Objects.equals(a.strategicPriority(), b.strategicPriority())
            && Objects.equals(a.primaryAudience(), b.primaryAudience())
            && Objects.equals(a.currentAudienceState(), b.currentAudienceState())
            && Objects.equals(a.desiredAudienceState(), b.desiredAudienceState())
            && Objects.equals(a.strategicTension(), b.strategicTension())
            && Objects.equals(a.audienceInsight(), b.audienceInsight())
            && Objects.equals(a.singleMindedProposition(), b.singleMindedProposition())
            && Objects.equals(a.bigIdea(), b.bigIdea())
            && Objects.equals(a.theme(), b.theme())
            && Objects.equals(a.tagline(), b.tagline())
            && Objects.equals(a.keyMessage(), b.keyMessage())
            && Objects.equals(a.rationale(), b.rationale())
            && Objects.equals(a.organizationalRelevance(), b.organizationalRelevance())
            && Objects.equals(a.distinctiveness(), b.distinctiveness())
            && Objects.equals(a.audienceTransformation(), b.audienceTransformation())
            && Objects.equals(a.experiencePrinciples(), b.experiencePrinciples())
            && Objects.equals(a.applicationGuide(), b.applicationGuide())
            && Objects.equals(a.visualDirection(), b.visualDirection());
    }

    private BigIdea deserializeBigIdea(String json) {
        try {
            return objectMapper.readValue(json, BigIdea.class);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to read Big Idea.", e);
        }
    }

    private CorporateEventNormalization normalizationForBigIdea(UUID planId) {
        return briefUnderstandingService.currentDraftNormalizationGated(planId)
            .orElseThrow(() -> new IllegalStateException(
                "Generate the Understanding of the Brief before generating the Big Idea."
            ));
    }

    private List<PlanObjectiveService.ObjectiveDto> requireObjectives(UUID planId) {
        List<PlanObjectiveService.ObjectiveDto> objectives = planObjectiveService.getObjectives(planId);
        if (objectives.isEmpty()) {
            throw new IllegalStateException(
                "Add at least one planning objective before generating the Big Idea."
            );
        }
        return objectives;
    }

    @Transactional
    public BigIdea updateStatus(UUID planId, String newStatus) {
        conceptBaselineService.requireEditablePlan(planId);
        BigIdea existing = getBigIdea(planId);
        if (existing == null) {
            throw new NoSuchElementException("No Big Idea found for plan: " + planId);
        }
        BigIdea updated = new BigIdea(
            newStatus, existing.version(), existing.generatedAt(), existing.lockedSections(),
            existing.businessObjective(), existing.businessContext(), existing.strategicPriority(),
            existing.primaryAudience(), existing.currentAudienceState(), existing.desiredAudienceState(),
            existing.strategicTension(), existing.audienceInsight(), existing.singleMindedProposition(),
            existing.bigIdea(), existing.theme(), existing.tagline(), existing.keyMessage(),
            existing.rationale(), existing.organizationalRelevance(), existing.distinctiveness(),
            existing.audienceTransformation(), existing.experiencePrinciples(),
            existing.applicationGuide(), existing.visualDirection(), existing.aiMetadata()
        );
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        try {
            plan.setBigIdeaJson(objectMapper.writeValueAsString(updated));
            planRepository.save(plan);
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist Big Idea status update", e);
        }
        return updated;
    }

    private CorporateEventAIPort.BigIdeaPrompt buildPrompt(
            CorporateEventPlan plan,
            CorporateEventNormalization norm,
            List<PlanObjectiveService.ObjectiveDto> objectives) {
        String eventName = null;
        String hostOrg = null;
        String primaryObjective = null;
        List<String> secondaryObjectives = List.of();
        String successCriteria = null;
        String audienceProfile = null;
        Integer expectedAttendance = null;
        String demographics = null;
        String venueName = null;
        String venueCity = null;
        String venueCountry = null;
        java.math.BigDecimal budgetTotal = null;
        String budgetCurrency = null;
        String budgetNotes = null;
        String programmeFormat = null;
        String agendaSummary = null;
        List<String> sessions = List.of();

        if (norm != null) {
            if (norm.eventIdentity() != null) {
                eventName = norm.eventIdentity().eventName();
                hostOrg = norm.eventIdentity().hostOrganisation();
            }
            if (norm.objectives() != null) {
                primaryObjective = norm.objectives().primaryObjective();
                secondaryObjectives = norm.objectives().secondaryObjectives() != null
                    ? norm.objectives().secondaryObjectives() : List.of();
                successCriteria = norm.objectives().successCriteria();
            }
            if (norm.audience() != null) {
                audienceProfile = norm.audience().audienceProfile();
                expectedAttendance = norm.audience().onsitePlanningCount();
                demographics = norm.audience().demographics();
            }
            if (norm.venueAndSpaces() != null) {
                venueName = norm.venueAndSpaces().venueName();
                venueCity = norm.venueAndSpaces().city();
                venueCountry = norm.venueAndSpaces().country();
            }
            if (norm.budget() != null) {
                budgetTotal = norm.budget().total();
                budgetCurrency = norm.budget().currency();
                budgetNotes = norm.budget().notes();
            }
            if (norm.programme() != null) {
                programmeFormat = norm.programme().format();
                agendaSummary = norm.programme().agendaSummary();
                sessions = norm.programme().sessions() != null
                    ? norm.programme().sessions() : List.of();
            }
        }

        // The planner's own tracked objectives (plan_objectives table) take priority over
        // whatever the AI guessed from the raw brief text — they're deliberately curated,
        // not extracted. Highest-priority objective leads; the rest become secondary.
        // Their metric/target/measurement fields enrich (never replace) the brief-derived
        // successCriteria, since that's literally what "how success is measured" means.
        if (!objectives.isEmpty()) {
            primaryObjective = objectives.get(0).text();
            secondaryObjectives = objectives.size() > 1
                ? objectives.subList(1, objectives.size()).stream()
                    .map(PlanObjectiveService.ObjectiveDto::text)
                    .toList()
                : List.of();

            String measurableLines = objectives.stream()
                .filter(o -> o.metric() != null || o.target() != null)
                .map(o -> {
                    StringBuilder line = new StringBuilder(
                        o.metric() != null ? o.metric() : o.text());
                    if (o.target() != null) line.append(": ").append(o.target());
                    if (o.measurementMethod() != null) {
                        line.append(" (").append(o.measurementMethod()).append(")");
                    }
                    return line.toString();
                })
                .collect(Collectors.joining("; "));
            if (!measurableLines.isEmpty()) {
                successCriteria = (successCriteria != null && !successCriteria.isBlank())
                    ? successCriteria + " " + measurableLines
                    : measurableLines;
            }
        }

        if (eventName == null) eventName = plan.getEventName();
        String subtype = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;

        return new CorporateEventAIPort.BigIdeaPrompt(
            eventName, hostOrg, subtype,
            primaryObjective, secondaryObjectives, successCriteria,
            audienceProfile, expectedAttendance, demographics,
            venueName, venueCity, venueCountry,
            budgetTotal, budgetCurrency, budgetNotes,
            programmeFormat, agendaSummary, sessions
        );
    }
}
