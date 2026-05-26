package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.*;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.*;
import org.i19n.eventorch.modules.event.infrastructure.repository.*;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateServiceRequirementTimingRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class CorporatePlanGenerationService {

    private final CorporateEventAIPort aiPort;
    private final CorporateEventPlanRepository planRepository;
    private final PlanningBriefRepository briefRepository;
    private final WorkstreamRepository workstreamRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final DependencyEdgeRepository dependencyEdgeRepository;
    private final RiskItemRepository riskItemRepository;
    private final EventRepository eventRepository;
    private final CorporateEventNormalizationService normalizationService;
    private final PlanningServiceNormalizer planningServiceNormalizer;
    private final EventPlanningCatalogRegistry catalogRegistry;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public PlanningPlanGeneration generatePlan(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        CorporateEventNormalization normalization = normalizationService.getNormalization(planId);
        CorporateEventClassification classification = new CorporateEventClassification(
            plan.getCategory(),
            plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null,
            deserializeList(plan.getSecondarySubtypes(), String.class),
            plan.getClassificationConfidence(),
            plan.getClassificationReason(),
            true, null
        );

        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;
        List<EventCatalogEntry> baseline = catalog.requiredServices(subtypeName);
        baseline = catalog.applyConditionals(baseline, normalization);

        CorporateEventAIPort.PlanGenerationPrompt prompt =
            new CorporateEventAIPort.PlanGenerationPrompt(
                normalization, classification, baseline);

        PlanningPlanGeneration generatedPlan = aiPort.generatePlan(prompt);

        if (generatedPlan.eventSummary() == null
            && generatedPlan.workstreams().isEmpty()) {
            generatedPlan = deterministicPlanGeneration(plan, classification, normalization);
        }

        generatedPlan = enrichObjectivesFromNormalization(generatedPlan, normalization);
        generatedPlan = planningServiceNormalizer.normalize(generatedPlan);
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);

        persistWorkstreams(planId, generatedPlan.workstreams());
        persistServiceRequirements(planId, generatedPlan.effectiveServices());
        persistDependencyEdges(planId, generatedPlan.dependencies());
        persistRiskItems(planId, generatedPlan.risks());
        syncEventServiceCount(plan.getEventId(), generatedPlan.effectiveServices().size());

        plan.setGeneratedPlanJson(serialize(generatedPlan));
        if (generatedPlan.readinessScores() != null) {
            plan.setPlanningReadinessScore(
                generatedPlan.readinessScores().planning() != null
                    ? generatedPlan.readinessScores().planning().score() : null);
            plan.setCoordinationReadinessScore(
                generatedPlan.readinessScores().coordination() != null
                    ? generatedPlan.readinessScores().coordination().score() : null);
            plan.setExecutionReadinessScore(
                generatedPlan.readinessScores().execution() != null
                    ? generatedPlan.readinessScores().execution().score() : null);
        }
        plan.setStatus(EventPlanStatus.PLANNING_READY);
        plan.setUpdatedAt(Instant.now());
        planRepository.save(plan);

        PlanningBrief brief = briefRepository.findById(plan.getBriefId()).orElse(null);
        if (brief != null) {
            brief.setStatus(EventPlanStatus.PLANNING_READY);
            brief.setUpdatedAt(Instant.now());
            briefRepository.save(brief);
        }

        return generatedPlan;
    }

    @Transactional
    public CorporateEventPlan approvePlan(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        if (plan.getStatus() != EventPlanStatus.PLANNING_READY) {
            throw new IllegalStateException(
                "Plan must be in PLANNING_READY status to approve. Current: " + plan.getStatus());
        }

        plan.setStatus(EventPlanStatus.PLANNING_APPROVED);
        plan.setApprovedAt(Instant.now());
        plan.setUpdatedAt(Instant.now());
        planRepository.save(plan);

        PlanningBrief brief = briefRepository.findById(plan.getBriefId()).orElse(null);
        if (brief != null) {
            brief.setStatus(EventPlanStatus.PLANNING_APPROVED);
            brief.setUpdatedAt(Instant.now());
            briefRepository.save(brief);
        }

        return plan;
    }

    public PlanningPlanGeneration getPlan(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || plan.getGeneratedPlanJson() == null) return null;
        return deserialize(plan.getGeneratedPlanJson(), PlanningPlanGeneration.class);
    }

    public CorporateEventPlan getPlanEntity(UUID planId) {
        return planRepository.findById(planId).orElse(null);
    }

    public List<Workstream> getWorkstreams(UUID planId) {
        return workstreamRepository.findByPlanIdOrderByPriorityAscNameAsc(planId);
    }

    public List<ServiceRequirement> getServiceRequirements(UUID planId) {
        return serviceRequirementRepository.findByPlanIdOrderByCategoryAscServiceNameAsc(planId);
    }

    private void syncEventServiceCount(UUID eventId, int serviceCount) {
        if (eventId == null) return;
        Event event = eventRepository.findById(eventId).orElse(null);
        if (event == null) return;
        event.setTotalServices(serviceCount);
        eventRepository.save(event);
    }

    @Transactional
    public ServiceRequirement updateServiceRequirementTiming(UUID serviceRequirementId, ServiceTiming timing) {
        ServiceRequirement requirement = serviceRequirementRepository.findById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Service requirement not found: " + serviceRequirementId));
        requirement.setTiming(timing);
        requirement.setUpdatedAt(Instant.now());
        return serviceRequirementRepository.save(requirement);
    }

    @Transactional
    public ServiceRequirement updateServiceRequirementFields(
        UUID serviceRequirementId, Map<String, Object> fields
    ) {
        ServiceRequirement sr = serviceRequirementRepository.findById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Service requirement not found: " + serviceRequirementId));

        for (var entry : fields.entrySet()) {
            switch (entry.getKey()) {
                case "serviceName" -> setIfString(sr::setServiceName, entry.getValue());
                case "category" -> setIfString(sr::setCategory, entry.getValue());
                case "description" -> setIfString(sr::setDescription, entry.getValue());
                case "workstreamId" -> setIfString(sr::setWorkstreamId, entry.getValue());
                case "riskIfMissing" -> setIfString(sr::setRiskIfMissing, entry.getValue());
                case "suggestedOwnerRole" -> setIfString(sr::setSuggestedOwnerRole, entry.getValue());
                case "status" -> setIfEnum(sr::setStatus, entry.getValue(), ServiceRequirementStatus.class);
                case "priority" -> setIfEnum(sr::setPriority, entry.getValue(), Priority.class);
                case "requiredPhase" -> setIfEnum(sr::setRequiredPhase, entry.getValue(), PhaseScope.class);
                case "timing" -> setIfEnum(sr::setTiming, entry.getValue(), ServiceTiming.class);
                case "scope" -> sr.setScopeJson(serialize(entry.getValue()));
                case "owner" -> sr.setOwnerJson(serialize(entry.getValue()));
                case "provider" -> sr.setProviderJson(serialize(entry.getValue()));
                case "requirements" -> sr.setRequirementsJson(serialize(entry.getValue()));
                case "deliverables" -> sr.setDeliverablesJson(serialize(entry.getValue()));
                case "constraints" -> sr.setConstraintsJson(serialize(entry.getValue()));
                default -> log.warn("Unknown service requirement field: {}", entry.getKey());
            }
        }

        sr.setUpdatedAt(Instant.now());
        return serviceRequirementRepository.save(sr);
    }

    @SuppressWarnings("unchecked")
    private <T> void setIfEnum(java.util.function.Consumer<T> setter, Object value, Class<T> enumType) {
        if (value instanceof String s) {
            try {
                T enumValue = (T) Enum.valueOf((Class<Enum>) enumType, s.trim().toUpperCase());
                setter.accept(enumValue);
            } catch (IllegalArgumentException e) {
                log.warn("Invalid enum value {} for {}", s, enumType.getSimpleName());
            }
        }
    }

    private void setIfString(java.util.function.Consumer<String> setter, Object value) {
        if (value instanceof String s) {
            setter.accept(s);
        }
    }

    public List<DependencyEdge> getDependencyEdges(UUID planId) {
        return dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId);
    }

    @Transactional
    public DependencyEdge createDependencyEdge(
        UUID planId,
        UUID upstreamServiceId,
        UUID downstreamServiceId,
        DependencyType dependencyType,
        boolean blocking,
        boolean critical,
        String reason
    ) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }

        ServiceRequirement upstream = findServiceRequirementInPlan(planId, upstreamServiceId);
        ServiceRequirement downstream = findServiceRequirementInPlan(planId, downstreamServiceId);
        if (upstream.getId().equals(downstream.getId())) {
            throw new IllegalArgumentException("A service cannot depend on itself.");
        }

        List<DependencyEdge> existing = dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId);
        boolean duplicate = existing.stream().anyMatch(edge ->
            upstream.getId().toString().equals(edge.getFromId())
                && downstream.getId().toString().equals(edge.getToId()));
        if (duplicate) {
            throw new IllegalArgumentException("This planning dependency already exists.");
        }
        assertNoDependencyCycle(existing, upstream.getId().toString(), downstream.getId().toString());

        DependencyEdge edge = new DependencyEdge();
        edge.setId(UUID.randomUUID());
        edge.setPlanId(planId);
        edge.setDependencyCode("DEP-" + String.format("%03d", existing.size() + 1));
        edge.setFromNode(upstream.getServiceName());
        edge.setFromType(DependencyNodeType.SERVICE);
        edge.setFromId(upstream.getId().toString());
        edge.setToNode(downstream.getServiceName());
        edge.setToType(DependencyNodeType.SERVICE);
        edge.setToId(downstream.getId().toString());
        edge.setDependencyType(dependencyType != null ? dependencyType : DependencyType.FS);
        edge.setCriticality(critical ? Priority.CRITICAL : blocking ? Priority.HIGH : Priority.MEDIUM);
        edge.setReason(reason != null && !reason.isBlank()
            ? reason.trim()
            : downstream.getServiceName() + " depends on " + upstream.getServiceName() + ".");
        edge.setPhase("PLANNING");
        edge.setCreatedAt(Instant.now());
        edge.setUpdatedAt(Instant.now());
        return dependencyEdgeRepository.save(edge);
    }

    @Transactional
    public void deleteDependencyEdge(UUID planId, UUID dependencyId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        DependencyEdge edge = dependencyEdgeRepository.findById(dependencyId)
            .filter(dependency -> dependency.getPlanId().equals(planId))
            .orElseThrow(() -> new IllegalArgumentException("Dependency edge not found: " + dependencyId));
        dependencyEdgeRepository.delete(edge);
    }

    public List<RiskItem> getRiskItems(UUID planId) {
        return riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId);
    }

    private ServiceRequirement findServiceRequirementInPlan(UUID planId, UUID serviceRequirementId) {
        return serviceRequirementRepository.findById(serviceRequirementId)
            .filter(service -> service.getPlanId().equals(planId))
            .orElseThrow(() -> new IllegalArgumentException(
                "Service requirement not found in plan: " + serviceRequirementId));
    }

    private void assertNoDependencyCycle(
        List<DependencyEdge> existing,
        String upstreamServiceId,
        String downstreamServiceId
    ) {
        Map<String, List<String>> adjacency = new HashMap<>();
        for (DependencyEdge edge : existing) {
            if (edge.getFromId() == null || edge.getToId() == null) continue;
            adjacency.computeIfAbsent(edge.getFromId(), ignored -> new ArrayList<>()).add(edge.getToId());
        }

        Set<String> visited = new HashSet<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push(downstreamServiceId);
        while (!stack.isEmpty()) {
            String current = stack.pop();
            if (current.equals(upstreamServiceId)) {
                throw new IllegalArgumentException("Adding this dependency would create a cycle.");
            }
            if (!visited.add(current)) continue;
            for (String next : adjacency.getOrDefault(current, List.of())) {
                stack.push(next);
            }
        }
    }

    private void persistWorkstreams(UUID planId,
                                     List<PlanningPlanGeneration.WorkstreamDef> defs) {
            workstreamRepository.deleteByPlanId(planId);
        for (PlanningPlanGeneration.WorkstreamDef def : defs) {
            Workstream w = new Workstream();
            w.setId(UUID.randomUUID());
            w.setPlanId(planId);
            w.setWorkstreamCode(def.id());
            w.setName(def.name());
            w.setDescription(def.description());
            w.setOwnerRole(def.ownerRole());
            w.setPriority(parsePriority(def.priority()));
            w.setServiceIdsJson(serialize(def.serviceIds()));
            w.setCreatedAt(Instant.now());
            w.setUpdatedAt(Instant.now());
            workstreamRepository.save(w);
        }
    }

    private void persistServiceRequirements(UUID planId,
                                             List<PlanningPlanGeneration.ServiceDef> defs) {
        serviceRequirementRepository.deleteByPlanId(planId);
        for (PlanningPlanGeneration.ServiceDef def : defs) {
            ServiceRequirement sr = new ServiceRequirement();
            sr.setId(UUID.randomUUID());
            sr.setPlanId(planId);
            sr.setServiceName(def.serviceName());
            sr.setServiceCode(def.id());
            sr.setCategory(def.category() != null ? def.category() : "OTHER");
            sr.setStatus(parseServiceStatus(def.status()));
            sr.setPriority(parsePriority(def.priority()));
            sr.setRequiredPhase(parsePhaseScope(def.requiredPhase()));
            sr.setTiming(parseServiceTiming(def.timing()));
            sr.setWorkstreamId(def.workstreamId());
            sr.setDescription(def.description());
            sr.setSourceJson(serialize(def.source()));
            sr.setOwnerJson(serialize(def.owner()));
            sr.setProviderJson(serialize(def.provider()));
            sr.setScopeJson(serialize(def.scope()));
            sr.setRequirementsJson(serialize(def.requirements()));
            sr.setDeliverablesJson(serialize(def.deliverables()));
            sr.setTimingDetailsJson(serialize(def.timingDetails()));
            sr.setDependenciesJson(def.serviceDependencies() != null
                ? serialize(def.serviceDependencies()) : serialize(def.dependencies()));
            sr.setConstraintsJson(serialize(def.constraints()));
            sr.setRiskIdsJson(serialize(def.riskIds()));
            sr.setBudgetLineIdsJson(serialize(def.budgetLineIds()));
            sr.setProgrammeItemIdsJson(serialize(def.programmeItemIds()));
            sr.setMissingFieldIdsJson(serialize(def.missingFieldIds()));
            sr.setCoordinationRulesJson(serialize(def.coordinationRules()));
            sr.setReadinessJson(serialize(def.readiness()));
            sr.setLifecycleJson(serialize(def.lifecycle()));
            sr.setValidationWarningsJson("[]");
            sr.setRiskIfMissing(def.riskIfMissing());
            sr.setSuggestedOwnerRole(def.suggestedOwnerRole());
            sr.setSubtypeSpecific(false);
            sr.setCreatedAt(Instant.now());
            sr.setUpdatedAt(Instant.now());
            serviceRequirementRepository.save(sr);
        }
    }

    private void persistDependencyEdges(UUID planId,
                                         List<PlanningPlanGeneration.DependencyDef> defs) {
        dependencyEdgeRepository.deleteByPlanId(planId);
        for (PlanningPlanGeneration.DependencyDef def : defs) {
            DependencyEdge edge = new DependencyEdge();
            edge.setId(UUID.randomUUID());
            edge.setPlanId(planId);
            edge.setDependencyCode(def.id());
            edge.setFromNode(def.fromNode());
            edge.setFromType(parseDependencyNodeType(def.fromType()));
            edge.setFromId(def.fromId());
            edge.setToNode(def.toNode());
            edge.setToType(parseDependencyNodeType(def.toType()));
            edge.setToId(def.toId());
            edge.setDependencyType(parseDependencyType(def.type()));
            edge.setCriticality(parsePriority(def.criticality()));
            edge.setReason(def.reason());
            edge.setPhase(def.phase() != null ? def.phase() : "PLANNING");
            edge.setCreatedAt(Instant.now());
            edge.setUpdatedAt(Instant.now());
            dependencyEdgeRepository.save(edge);
        }
    }

    private void persistRiskItems(UUID planId, List<PlanningPlanGeneration.RiskDef> defs) {
        riskItemRepository.deleteByPlanId(planId);
        for (PlanningPlanGeneration.RiskDef def : defs) {
            RiskItem risk = new RiskItem();
            risk.setId(UUID.randomUUID());
            risk.setPlanId(planId);
            risk.setRiskCode(def.id());
            risk.setRisk(def.risk());
            risk.setLikelihood(parsePriority(def.likelihood()));
            risk.setImpact(parsePriority(def.impact()));
            risk.setMitigation(def.mitigation());
            risk.setLinkedServiceIdsJson(serialize(def.linkedServiceIds()));
            risk.setPhase("PLANNING");
            risk.setCreatedAt(Instant.now());
            risk.setUpdatedAt(Instant.now());
            riskItemRepository.save(risk);
        }
    }

    private PlanningPlanGeneration deterministicPlanGeneration(
        CorporateEventPlan plan,
        CorporateEventClassification classification,
        CorporateEventNormalization normalization
    ) {
        List<PlanningPlanGeneration.WorkstreamDef> workstreams = defaultWorkstreams(
            plan.getPrimarySubtype());
        List<PlanningPlanGeneration.ServiceDef> services = defaultServices(
            plan.getPrimarySubtype());
        List<PlanningPlanGeneration.DependencyDef> dependencies = defaultDependencies();
        List<PlanningPlanGeneration.RiskDef> risks = defaultRisks();

        List<String> objectives = buildFallbackObjectives(normalization, plan);

        return new PlanningPlanGeneration(
            plan.getEventName() != null
                ? "Planning Phase plan for " + plan.getEventName()
                : "Corporate Event Planning Phase Plan",
            objectives,
            "Corporate audience — details to be confirmed",
            List.of(),
            workstreams,
            services,
            services,
            null, null, List.of(),
            dependencies, risks, null, null,
            List.of("Detailed attendee profile", "Budget breakdown"),
            List.of("Please confirm the expected attendance and budget"),
            buildReadinessScores(normalization),
            List.of()
        );
    }

    private List<PlanningPlanGeneration.WorkstreamDef> defaultWorkstreams(
        CorporateEventSubtype subtype) {
        List<PlanningPlanGeneration.WorkstreamDef> base = new java.util.ArrayList<>(List.of(
            new PlanningPlanGeneration.WorkstreamDef(
                "Programme & Content", "Design and manage the event programme",
                "Content Director", "HIGH", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Venue & Space Planning", "Source and prepare the event venue",
                "Venue Manager", "HIGH", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Budget & Financial Control", "Track and manage event budget",
                "Finance Manager", "HIGH", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Registration & Delegate Management", "Manage attendee registration",
                "Registration Lead", "MEDIUM", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Communications & Marketing", "Internal and external communications",
                "Communications Manager", "MEDIUM", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "AV, Production & Event Technology", "Audio-visual and technical production",
                "AV Manager", "MEDIUM", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Catering & Hospitality", "Food, beverage, and hospitality services",
                "Catering Manager", "MEDIUM", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Transport & Accommodation", "Travel and accommodation logistics",
                "Logistics Coordinator", "LOW", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Branding, Print & Signage", "Event branding and wayfinding",
                "Brand Manager", "LOW", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Stakeholder Governance", "Stakeholder management and governance",
                "Project Director", "MEDIUM", List.of()),
            new PlanningPlanGeneration.WorkstreamDef(
                "Risk, Compliance & Sustainability", "Risk management and compliance",
                "Risk Manager", "HIGH", List.of())
        ));

        if (subtype != null) {
            switch (subtype) {
                case PRODUCT_LAUNCH -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Product Demo & Messaging", "Product demonstration and messaging",
                        "Product Manager", "HIGH", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "PR & Media Relations", "Press and media management",
                        "PR Manager", "HIGH", List.of())
                ));
                case AWARDS_GALA -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Awards Protocol", "Awards ceremony protocol and flow",
                        "Ceremony Director", "HIGH", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Entertainment & Stage Flow", "Stage management and entertainment",
                        "Stage Manager", "HIGH", List.of())
                ));
                case LEADERSHIP_SUMMIT -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Strategy Content", "Leadership strategy content development",
                        "Strategy Director", "HIGH", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Executive Stakeholder Alignment", "Executive alignment sessions",
                        "Chief of Staff", "HIGH", List.of())
                ));
                case ANNUAL_GENERAL_MEETING -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Governance & Voting", "AGM governance and voting procedures",
                        "Company Secretary", "CRITICAL", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Shareholder Communications", "Shareholder relations",
                        "Investor Relations", "HIGH", List.of())
                ));
                case TRAINING_WORKSHOP -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Learning Design", "Instructional design and materials",
                        "Learning Designer", "HIGH", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Facilitator Management", "Trainer/facilitator coordination",
                        "Training Lead", "HIGH", List.of())
                ));
                case TRADE_SHOW_EXPO -> base.addAll(List.of(
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Exhibitor Management", "Exhibitor relations and logistics",
                        "Exhibitor Coordinator", "HIGH", List.of()),
                    new PlanningPlanGeneration.WorkstreamDef(
                        "Booth & Floor Plan", "Floor plan and booth design",
                        "Floor Plan Designer", "HIGH", List.of())
                ));
            }
        }
        return base;
    }

    private List<PlanningPlanGeneration.ServiceDef> defaultServices(
        CorporateEventSubtype subtype) {
        return List.of(
            new PlanningPlanGeneration.ServiceDef(
                "Venue", "VENUE", "REQUIRED", "PLANNING", "HYBRID",
                "Event venue with appropriate capacity and facilities",
                List.of(), "No venue = no event", "Venue Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "Catering", "CATERING", "REQUIRED", "PLANNING", "EVENT_DAY",
                "Food and beverage services for attendees",
                List.of("Venue"), "Attendees without catering may be dissatisfied",
                "Catering Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "AV Production", "AV_PRODUCTION", "REQUIRED", "PLANNING", "HYBRID",
                "Audio-visual equipment and production services",
                List.of("Venue"), "Poor AV can derail presentations",
                "AV Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "Registration Platform", "REGISTRATION", "REQUIRED", "PLANNING", "PRE_EVENT",
                "Delegate registration and management system",
                List.of(), "Cannot track attendance without registration",
                "Registration Lead"),
            new PlanningPlanGeneration.ServiceDef(
                "Speaker Management", "SPEAKER_MANAGEMENT", "OPTIONAL", "PLANNING", "HYBRID",
                "Speaker coordination, briefing, and logistics",
                List.of("AV Production"), "Speakers may be unprepared",
                "Content Director"),
            new PlanningPlanGeneration.ServiceDef(
                "Branding & Print", "BRANDING", "REQUIRED", "PLANNING", "PRE_EVENT",
                "Event branding, signage, and print materials",
                List.of(), "Poor branding undermines professional image",
                "Brand Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "Accommodation", "ACCOMMODATION", "OPTIONAL", "PLANNING", "HYBRID",
                "Hotel and accommodation for delegates",
                List.of(), "Overnight delegates need accommodation",
                "Logistics Coordinator"),
            new PlanningPlanGeneration.ServiceDef(
                "Transport", "TRANSPORT", "OPTIONAL", "PLANNING", "HYBRID",
                "Transport and shuttle services",
                List.of("Accommodation"), "Delegates may struggle with logistics",
                "Logistics Coordinator"),
            new PlanningPlanGeneration.ServiceDef(
                "Security", "SECURITY", "OPTIONAL", "COORDINATION", "EVENT_DAY",
                "Event security and access control",
                List.of("Venue"), "Security gaps can cause safety issues",
                "Security Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "Photography & Videography", "PHOTOGRAPHY", "OPTIONAL", "PLANNING", "EVENT_DAY",
                "Event photography and video recording",
                List.of("AV Production"), "Missed opportunity for content",
                "Communications Manager"),
            new PlanningPlanGeneration.ServiceDef(
                "Sustainability Reporting", "SUSTAINABILITY", "OPTIONAL", "PLANNING", "POST_EVENT",
                "Carbon reporting and sustainability tracking",
                List.of(), "Missed ESG reporting requirements",
                "Sustainability Officer"),
            new PlanningPlanGeneration.ServiceDef(
                "Insurance & Compliance", "INSURANCE", "REQUIRED", "PLANNING", "PRE_EVENT",
                "Event insurance and regulatory compliance",
                List.of(), "Uninsured events carry financial risk",
                "Risk Manager")
        );
    }

    private List<PlanningPlanGeneration.DependencyDef> defaultDependencies() {
        return List.of(
            new PlanningPlanGeneration.DependencyDef(
                "Registration Platform", "Catering",
                "FS", "HIGH", "Dietary requirements depend on registration data"),
            new PlanningPlanGeneration.DependencyDef(
                "Registration Platform", "Accommodation",
                "FS", "HIGH", "Room bookings depend on registration data"),
            new PlanningPlanGeneration.DependencyDef(
                "Venue", "AV Production", "FS", "CRITICAL",
                "AV setup requires venue access"),
            new PlanningPlanGeneration.DependencyDef(
                "Branding & Print", "Venue", "FS", "MEDIUM",
                "Branding installation requires venue readiness"),
            new PlanningPlanGeneration.DependencyDef(
                "Speaker Management", "AV Production",
                "FF", "MEDIUM", "Speaker AV requirements must align with production")
        );
    }

    private List<PlanningPlanGeneration.RiskDef> defaultRisks() {
        return List.of(
            new PlanningPlanGeneration.RiskDef(
                "Venue unavailability at short notice",
                "LOW", "CRITICAL", "Secure venue contract early with cancellation terms"),
            new PlanningPlanGeneration.RiskDef(
                "Budget overrun due to unforeseen costs",
                "MEDIUM", "HIGH", "Include 15% contingency in budget planning"),
            new PlanningPlanGeneration.RiskDef(
                "Low attendee registration",
                "MEDIUM", "MEDIUM", "Launch registration early with multi-channel promotion"),
            new PlanningPlanGeneration.RiskDef(
                "AV equipment failure during event",
                "LOW", "HIGH", "Require backup equipment and on-site technician"),
            new PlanningPlanGeneration.RiskDef(
                "Key speaker cancellation",
                "LOW", "MEDIUM", "Identify backup speakers; build flexible agenda slots"),
            new PlanningPlanGeneration.RiskDef(
                "Dietary requirement gaps in catering",
                "MEDIUM", "MEDIUM",
                "Collect dietary info during registration; confirm with caterer"),
            new PlanningPlanGeneration.RiskDef(
                "Data protection breach in registration",
                "LOW", "HIGH", "Use GDPR-compliant platform; anonymise after event")
        );
    }

    PlanningPlanGeneration.ReadinessScoresDef buildReadinessScores(
        CorporateEventNormalization normalization
    ) {
        int planningScore = 40;
        String planningStatus = "NOT_READY";
        java.util.List<String> planningMissing = new java.util.ArrayList<>();

        if (normalization != null) {
            if (normalization.eventIdentity() != null
                && normalization.eventIdentity().eventName() != null) {
                planningScore += 15;
            } else planningMissing.add("eventName");

            if (normalization.eventIdentity() != null
                && normalization.eventIdentity().dates() != null
                && !normalization.eventIdentity().dates().isEmpty()) {
                planningScore += 15;
            } else planningMissing.add("eventDate");

            if (normalization.audience() != null
                && normalization.audience().expectedAttendance() != null) {
                planningScore += 15;
            } else planningMissing.add("expectedAttendance");

            if (normalization.objectives() != null
                && normalization.objectives().primaryObjective() != null) {
                planningScore += 15;
            } else planningMissing.add("primaryObjective");
        }

        if (planningScore >= 80) planningStatus = "READY_WITH_MINOR_GAPS";
        else if (planningScore >= 60) planningStatus = "PARTIALLY_READY";

        return new PlanningPlanGeneration.ReadinessScoresDef(
            new PlanningPlanGeneration.PhaseScoreDef(
                planningScore, planningStatus, planningMissing),
            new PlanningPlanGeneration.PhaseScoreDef(
                25, "NOT_READY",
                List.of("supplierContractStatus", "supplierContacts", "procurementApprovals")),
            new PlanningPlanGeneration.PhaseScoreDef(
                10, "NOT_READY",
                List.of("runOfShow", "securityPlan", "emergencyPlan", "loadInSchedule"))
        );
    }

    private List<String> buildFallbackObjectives(
        CorporateEventNormalization normalization,
        CorporateEventPlan plan
    ) {
        if (normalization != null && normalization.objectives() != null) {
            List<String> result = new ArrayList<>();
            if (normalization.objectives().primaryObjective() != null) {
                result.add(normalization.objectives().primaryObjective());
            }
            if (normalization.objectives().secondaryObjectives() != null) {
                result.addAll(normalization.objectives().secondaryObjectives());
            }
            if (!result.isEmpty()) return List.copyOf(result);
        }
        return List.of(
            plan.getEventName() != null
                ? "Deliver a successful " + plan.getEventName()
                : "Deliver a successful corporate event"
        );
    }

    private PlanningPlanGeneration enrichObjectivesFromNormalization(
        PlanningPlanGeneration plan,
        CorporateEventNormalization normalization
    ) {
        if (normalization == null || normalization.objectives() == null) return plan;
        if (normalization.objectives().primaryObjective() == null
            && (normalization.objectives().secondaryObjectives() == null
                || normalization.objectives().secondaryObjectives().isEmpty())) {
            return plan;
        }

        List<String> current = plan.objectives();
        boolean hasSpecificObjectives = current != null && !current.isEmpty()
            && current.stream().anyMatch(obj -> !isGenericObjective(obj));
        if (hasSpecificObjectives) return plan;

        List<String> merged = new ArrayList<>();
        if (normalization.objectives().primaryObjective() != null) {
            merged.add(normalization.objectives().primaryObjective());
        }
        if (normalization.objectives().secondaryObjectives() != null) {
            merged.addAll(normalization.objectives().secondaryObjectives());
        }

        log.info("Enriched plan with {} objectives from normalization", merged.size());
        return new PlanningPlanGeneration(
            plan.eventSummary(), List.copyOf(merged), plan.audienceProfile(),
            plan.planningAssumptions(), plan.workstreams(), plan.services(),
            plan.requiredServices(), plan.budgetStructure(), plan.programmeStructure(),
            plan.stakeholders(), plan.dependencies(), plan.risks(),
            plan.communications(), plan.sustainability(),
            plan.missingInformationReport(), plan.plannerQuestions(),
            plan.readinessScores(), plan.validationWarnings()
        );
    }

    private boolean isGenericObjective(String objective) {
        if (objective == null || objective.isBlank()) return true;
        String lower = objective.trim().toLowerCase();
        return lower.contains("deliver a successful")
            || lower.contains("successful corporate event")
            || lower.contains("successful event")
            || lower.equals("corporate event planning phase plan")
            || lower.startsWith("plan and execute")
            || lower.startsWith("ensure a successful");
    }

    private Priority parsePriority(String value) {
        if (value == null) return Priority.MEDIUM;
        try { return Priority.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return Priority.MEDIUM; }
    }

    private ServiceRequirementStatus parseServiceStatus(String value) {
        if (value == null) return ServiceRequirementStatus.REQUIRED;
        try { return ServiceRequirementStatus.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return ServiceRequirementStatus.REQUIRED; }
    }

    private PhaseScope parsePhaseScope(String value) {
        if (value == null) return PhaseScope.PLANNING;
        try { return PhaseScope.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return PhaseScope.PLANNING; }
    }

    private ServiceTiming parseServiceTiming(String value) {
        if (value == null) return ServiceTiming.PRE_EVENT;
        try { return ServiceTiming.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return ServiceTiming.PRE_EVENT; }
    }

    private DependencyType parseDependencyType(String value) {
        if (value == null) return DependencyType.FS;
        try { return DependencyType.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return DependencyType.FS; }
    }

    private DependencyNodeType parseDependencyNodeType(String value) {
        if (value == null) return DependencyNodeType.SERVICE;
        try { return DependencyNodeType.valueOf(value.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return DependencyNodeType.SERVICE; }
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "[]"; }
    }

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }

    @SuppressWarnings("unchecked")
    private <T> List<T> deserializeList(String json, Class<T> elementClass) {
        try {
            return objectMapper.readValue(json,
                objectMapper.getTypeFactory().constructCollectionType(List.class, elementClass));
        } catch (Exception e) { return List.of(); }
    }
}
