package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencySetupStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

/** Owns the reviewable event-wide dependency setup journey. */
@Service
@RequiredArgsConstructor
public class CoordinationDependencyWorkflowService {

    private static final Logger log = LoggerFactory.getLogger(CoordinationDependencyWorkflowService.class);
    private final CoordinationCommercialQueryService queryService;
    private final CoordinationCommercialPort commercialPort;
    private final CorporateEventAIPort aiPort;
    private final DeliveryPackageCommandService packageCommandService;
    private final PlatformTransactionManager transactionManager;
    private final org.i19n.eventorch.shared.TenantContext tenantContext;
    private final org.i19n.eventorch.shared.util.time.ApplicationTime applicationTime;
    private final ObjectMapper mapper = JsonMapper.builder().build();

    /** Generates and stores an unconfirmed suggestion draft against approved packages. */
    public SuggestionSet generate(String eventIdOrSlug) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        var plan = requirePlan(workspace.coordinationPlan());
        requireApprovedPackages(workspace.packages().stream()
            .map(view -> view.deliveryPackage()).toList());

        var packages = workspace.packages().stream().filter(view -> isActivePackage(view.deliveryPackage()))
            .map(view -> {
                var item = view.deliveryPackage();
                return new CorporateEventAIPort.DependencyPackageCandidate(item.getId().toString(), item.getName(),
                    item.getOutcome(), item.getScope(), text(item.getTargetStartDate()), text(item.getTargetEndDate()),
                    text(item.getScheduleWindow()), readinessOutputs(view, null));
            }).toList();
        var services = workspace.packages().stream().filter(view -> isActivePackage(view.deliveryPackage()))
            .flatMap(view -> view.serviceEngagements().stream().filter(item -> item.isActive()
                && item.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
                && item.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED)
                .map(item -> new CorporateEventAIPort.DependencyServiceCandidate(item.getId().toString(), item.getName(),
                    item.getBrief(), view.deliveryPackage().getId().toString(), view.deliveryPackage().getName(),
                    text(item.getTargetDeliveryDate()), text(item.getScheduleWindow()), item.getCompletionCheck(),
                    readinessOutputs(view, item.getId())))).toList();
        StoredSuggestionDraft draft = new StoredSuggestionDraft(
            List.of(), packageVersions(workspace.packages()), serviceVersions(workspace.packages()), outputVersions(workspace.packages()));
        var existing = new ArrayList<CorporateEventAIPort.ExistingDependencyCandidate>();
        workspace.dependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null)
            .forEach(item -> existing.add(new CorporateEventAIPort.ExistingDependencyCandidate(
                "PACKAGE", item.getPredecessorPackageId().toString(),
                item.getSuccessorPackageId().toString(), item.isBlocking(), item.getReason())));
        workspace.serviceDependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null)
            .forEach(item -> existing.add(new CorporateEventAIPort.ExistingDependencyCandidate(
                "SERVICE", item.getPredecessorServiceId().toString(),
                item.getSuccessorServiceId().toString(), item.isBlocking(), item.getReason())));

        List<CorporateEventAIPort.CoordinationDependencySuggestion> modelSuggestions;
        try {
            if (!aiPort.available()) {
                throw new IllegalStateException("AI dependency suggestions are unavailable.");
            }
            var response = aiPort.suggestCoordinationDependencies(
                new CorporateEventAIPort.CoordinationDependencyPrompt(
                    packages, services, existing, false, false, text(workspace.eventStartDate()),
                    text(workspace.eventEndDate()), "PRE_EVENT_PREPARATION"));
            if (response == null || response.suggestions() == null) {
                throw new IllegalStateException("AI returned no usable dependency review.");
            }
            modelSuggestions = response.suggestions();
        } catch (RuntimeException exception) {
            log.warn("Dependency suggestions could not be prepared: {}",
                exception.getClass().getSimpleName());
            throw new IllegalStateException(
                "Dependencies could not be checked right now. Your saved links are unchanged. Try again shortly.");
        }

        List<Suggestion> safeSuggestions = validateSuggestions(
            modelSuggestions, packages, services, workspace.dependencies(), workspace.serviceDependencies());
        String json;
        try {
            json = mapper.writeValueAsString(new StoredSuggestionDraft(
                safeSuggestions, draft.packageVersions(), draft.serviceVersions(), draft.outputVersions()));
        } catch (Exception exception) {
            throw new IllegalStateException(
                "Dependencies could not be saved for review. Your current plan is unchanged. Try again.");
        }

        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        tx.executeWithoutResult(status -> {
            CoordinationPlan current = commercialPort.lockPlanByEventId(workspace.eventId())
                .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
            List<org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage> currentPackages =
                commercialPort.findPackagesByPlanId(current.getId());
            requireApprovedPackages(currentPackages);
            var currentWorkspace = queryService.getWorkspace(eventIdOrSlug);
            if (!packageVersions(currentWorkspace.packages()).equals(draft.packageVersions())
                || !serviceVersions(currentWorkspace.packages()).equals(draft.serviceVersions())
                || !outputVersions(currentWorkspace.packages()).equals(draft.outputVersions())) {
                throw new IllegalStateException(
                    "The plan changed while dependencies were checked. Check again to use the latest plan.");
            }
            current.setDependencySuggestionsJson(json);
            current.setDependencySetupStatus(DependencySetupStatus.AI_REVIEW);
            commercialPort.savePlan(current);
        });
        return new SuggestionSet(safeSuggestions, DependencySetupStatus.AI_REVIEW.name());
    }

    /** Returns an unfinished AI draft after a refresh. */
    public SuggestionSet getSuggestions(String eventIdOrSlug) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        var plan = workspace.coordinationPlan();
        if (plan == null || plan.getDependencySuggestionsJson() == null) {
            return new SuggestionSet(List.of(), plan == null
                ? DependencySetupStatus.NOT_STARTED.name() : plan.getDependencySetupStatus().name());
        }
        StoredSuggestionDraft draft;
        try {
            draft = mapper.readValue(plan.getDependencySuggestionsJson(), StoredSuggestionDraft.class);
        } catch (Exception exception) {
            throw new IllegalStateException(
                "Saved suggestions could not be loaded. Check dependencies again.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())
            || !outputVersions(workspace.packages()).equals(draft.outputVersions())) {
            throw new IllegalStateException(
                "The plan changed after these suggestions were prepared. Check dependencies again.");
        }
        return new SuggestionSet(draft.suggestions(), plan.getDependencySetupStatus().name());
    }

    /** Applies only suggestions in the saved draft, in one transaction. */
    @org.springframework.transaction.annotation.Transactional
    public void applySuggestions(String eventIdOrSlug, List<ApplySuggestion> selected) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        CoordinationPlan plan = commercialPort.lockPlanByEventId(workspace.eventId())
            .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
        requireApprovedPackages(workspace.packages().stream().map(view -> view.deliveryPackage()).toList());
        if (plan.getDependencySetupStatus() != DependencySetupStatus.AI_REVIEW
            || plan.getDependencySuggestionsJson() == null) {
            throw new IllegalStateException("These suggestions are no longer available. Check dependencies again.");
        }
        StoredSuggestionDraft draft;
        try {
            draft = mapper.readValue(plan.getDependencySuggestionsJson(), StoredSuggestionDraft.class);
        } catch (Exception exception) {
            throw new IllegalStateException("These suggestions are out of date. Check dependencies again.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())
            || !outputVersions(workspace.packages()).equals(draft.outputVersions())) {
            throw new IllegalStateException(
                "The plan changed after these suggestions were prepared. Check dependencies again.");
        }
        List<Suggestion> saved = draft.suggestions();
        List<ApplySuggestion> choices = selected == null ? List.of() : selected;
        if (choices.size() > 100) throw new IllegalArgumentException("Review fewer than 100 suggestions at a time.");
        Set<String> applied = new HashSet<>();
        for (ApplySuggestion choice : choices) {
            if (choice == null || choice.kind() == null || choice.predecessorId() == null
                || choice.successorId() == null || choice.reason() == null || choice.reason().isBlank()) {
                throw new IllegalArgumentException("Each selected dependency needs two items and a reason.");
            }
            String key = key(choice.kind(), choice.predecessorId(), choice.successorId());
            if (!applied.add(key) || !containsSuggestion(saved, key)) {
                throw new IllegalArgumentException("A selected dependency is duplicated or is not in this draft.");
            }
        }
        validateSelectedGraph(choices, workspace.dependencies(), workspace.serviceDependencies());
        for (ApplySuggestion choice : choices) {
            Suggestion original = saved.stream().filter(item -> key(item.kind(), item.predecessorId(), item.successorId())
                .equals(key(choice.kind(), choice.predecessorId(), choice.successorId()))).findFirst().orElseThrow();
            if (original.handoff() == null) throw new IllegalStateException("These suggestions need a new evidence review. Regenerate them before applying.");
            var h = original.handoff();
            if (choice.blocking() && !original.blocking()
                && (!containsQuote(preparationEvidence(workspace, choice.kind(), choice.predecessorId()), h.predecessorEvidence())
                    || !containsQuote(preparationEvidence(workspace, choice.kind(), choice.successorId()), h.successorEvidence()))) {
                throw new IllegalArgumentException("This suggestion does not establish that the work must wait. Check dependencies again.");
            }
            var reviewed = new org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff(
                h.scope(), h.prerequisite(), h.waitingWork(), h.predecessorEvidence(), h.successorEvidence(),
                original.rationale(), "AI_REVIEWED", tenantContext.getUserId(), applicationTime.now());
            if (original.existingDependencyId() != null) {
                packageCommandService.reviewSuggestedDependency(eventIdOrSlug,
                    UUID.fromString(original.existingDependencyId()), "SERVICE".equals(choice.kind()),
                    original.existingDependencyVersion(), choice.blocking(), choice.reason().trim(), reviewed);
                continue;
            }
            if (activeDependencyId(choice.kind(), choice.predecessorId(), choice.successorId(),
                workspace.dependencies(), workspace.serviceDependencies()) != null) {
                throw new IllegalStateException("A dependency changed after these suggestions were prepared. Check dependencies again.");
            }
            if ("PACKAGE".equals(choice.kind())) {
                var from = workspace.packages().stream().map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
                    .filter(item -> item.getId().toString().equals(choice.predecessorId())).findFirst().orElseThrow();
                var to = workspace.packages().stream().map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
                    .filter(item -> item.getId().toString().equals(choice.successorId())).findFirst().orElseThrow();
                DeliveryPackageCommandService.validateSequence(reviewed, from, to, DependencyType.FS, 0);
                var link = packageCommandService.createDependency(eventIdOrSlug,
                    new DeliveryPackageCommandService.CreateDependencyCommand(
                        UUID.fromString(choice.predecessorId()), UUID.fromString(choice.successorId()),
                        DependencyType.FS, 0, choice.blocking(), Priority.MEDIUM,
                        choice.reason().trim(), null, new DeliveryPackageCommandService.HandoffInput(h.scope(), h.prerequisite(), h.waitingWork())));
                link.setHandoff(reviewed); commercialPort.saveDependency(link);
            } else if ("SERVICE".equals(choice.kind())) {
                var link = packageCommandService.createServiceDependency(eventIdOrSlug,
                    new DeliveryPackageCommandService.CreateServiceDependencyCommand(
                        UUID.fromString(choice.predecessorId()), UUID.fromString(choice.successorId()),
                        choice.blocking(), choice.reason().trim(), new DeliveryPackageCommandService.HandoffInput(h.scope(), h.prerequisite(), h.waitingWork())));
                link.setHandoff(reviewed); commercialPort.saveServiceDependency(link);
            } else {
                throw new IllegalArgumentException("Unknown dependency type.");
            }
        }
        plan.setDependencySetupStatus(DependencySetupStatus.COMPLETED);
        plan.setDependencySuggestionsJson(null);
        commercialPort.savePlan(plan);
    }

    /** Saves defer, manual-progress, or completion state. */
    @org.springframework.transaction.annotation.Transactional
    public void setStatus(String eventIdOrSlug, DependencySetupStatus next) {
        if (next != DependencySetupStatus.DEFERRED && next != DependencySetupStatus.IN_PROGRESS
            && next != DependencySetupStatus.COMPLETED) {
            throw new IllegalArgumentException("Choose a valid dependency setup action.");
        }
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        requireApprovedPackages(workspace.packages().stream().map(view -> view.deliveryPackage()).toList());
        CoordinationPlan plan = commercialPort.lockPlanByEventId(workspace.eventId())
            .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
        if (plan.getDependencySetupStatus() == DependencySetupStatus.COMPLETED) {
            throw new IllegalStateException("Dependency setup is already complete.");
        }
        if (next == DependencySetupStatus.COMPLETED
            && plan.getDependencySetupStatus() != DependencySetupStatus.IN_PROGRESS) {
            throw new IllegalStateException("Start manual dependency setup before marking it complete.");
        }
        plan.setDependencySetupStatus(next);
        if (next == DependencySetupStatus.IN_PROGRESS) plan.setDependencySuggestionsJson(null);
        if (next == DependencySetupStatus.COMPLETED) plan.setDependencySuggestionsJson(null);
        commercialPort.savePlan(plan);
    }

    /** Prepares new links and evidence-backed replacements for unconfirmed saved links. */
    private List<Suggestion> validateSuggestions(
        List<CorporateEventAIPort.CoordinationDependencySuggestion> candidates,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<PackageDependency> existingPackages,
        List<ServiceDependency> existingServices
    ) {
        Set<String> packageIds = packages.stream().map(CorporateEventAIPort.DependencyPackageCandidate::id)
            .collect(java.util.stream.Collectors.toSet());
        Set<String> serviceIds = services.stream().map(CorporateEventAIPort.DependencyServiceCandidate::id)
            .collect(java.util.stream.Collectors.toSet());
        List<Suggestion> result = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (var item : candidates.stream().limit(100).toList()) {
            if (item == null || item.kind() == null) continue;
            String kind = item.kind().trim().toUpperCase(Locale.ROOT);
            Set<String> allowed = "PACKAGE".equals(kind) ? packageIds
                : "SERVICE".equals(kind) ? serviceIds : Set.of();
            String from = item.predecessorId();
            String to = item.successorId();
            if (from == null || to == null || from.equals(to)
                || !allowed.contains(from) || !allowed.contains(to)
                || item.reason() == null || item.reason().isBlank()
                || item.rationale() == null || item.rationale().isBlank()) continue;
            String key = key(kind, from, to);
            if (!seen.add(key)) continue;
            if (hasExisting(kind, from, to, existingPackages, existingServices)) continue;
            String confidence = item.confidence() == null ? "LOW"
                : item.confidence().trim().toUpperCase(Locale.ROOT);
            if (!Set.of("HIGH", "MEDIUM", "LOW").contains(confidence)) confidence = "LOW";
            Boolean blocking = blockingDecision(item);
            if (blocking == null || !supportedHandoff(item, kind, packages, services, blocking)) continue;
            String existingId = activeDependencyId(kind, from, to, existingPackages, existingServices);
            Long existingVersion = existingId == null ? null : "PACKAGE".equals(kind)
                ? existingPackages.stream().filter(link -> link.getId().toString().equals(existingId)).findFirst().orElseThrow().getVersion()
                : existingServices.stream().filter(link -> link.getId().toString().equals(existingId)).findFirst().orElseThrow().getVersion();
            result.add(new Suggestion(UUID.randomUUID().toString(), kind, from, to,
                blocking, trim(item.reason(), 1000), trim(item.rationale(), 1000), confidence, "AI", item.handoff(),
                existingId, existingVersion));
        }
        return filterCyclicSuggestions(result, existingPackages, existingServices);
    }

    private String preparationEvidence(CoordinationCommercialQueryService.Workspace workspace, String kind, String id) {
        for (var view : workspace.packages()) {
            if ("PACKAGE".equals(kind) && view.deliveryPackage().getId().toString().equals(id))
                return evidence(readinessOutputs(view, null));
            for (var service : view.serviceEngagements()) {
                if ("SERVICE".equals(kind) && service.getId().toString().equals(id))
                    return evidence(readinessOutputs(view, service.getId())) + " " + java.util.Objects.toString(service.getCompletionCheck(), "");
            }
        }
        return "";
    }

    private List<CorporateEventAIPort.DependencyReadinessOutput> readinessOutputs(
        CoordinationCommercialQueryService.PackageView view, UUID serviceId) {
        return view.deliverables().stream()
            .filter(item -> item.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus.WAIVED)
            .filter(item -> serviceId == null || serviceId.equals(item.getServiceEngagementId()))
            .map(item -> new CorporateEventAIPort.DependencyReadinessOutput(item.getId().toString(), item.getName(),
                item.getDescription(), item.getAcceptanceCriteria(), text(item.getDueDate()))).toList();
    }

    private Map<String, Long> outputVersions(List<CoordinationCommercialQueryService.PackageView> packages) {
        Map<String, Long> result = new HashMap<>();
        packages.stream().filter(view -> isActivePackage(view.deliveryPackage())).flatMap(view -> view.deliverables().stream())
            .forEach(item -> result.put(item.getId().toString(), item.getVersion()));
        return result;
    }

    /** Quotes prove source presence, not causality. The planner still decides whether work must wait. */
    private boolean supportedHandoff(CorporateEventAIPort.CoordinationDependencySuggestion item, String kind,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services, boolean blocking) {
        var h = item.handoff();
        if (h == null || h.scope() == null || !Set.of("HANDOFF", "PACKAGE_SEQUENCE").contains(h.scope())
            || h.prerequisite() == null || h.prerequisite().isBlank() || h.prerequisite().length() > 1000
            || h.waitingWork() == null || h.waitingWork().isBlank() || h.waitingWork().length() > 1000) return false;
        String before, after;
        if ("PACKAGE".equals(kind)) {
            var from = packages.stream().filter(p -> p.id().equals(item.predecessorId())).findFirst().orElseThrow();
            var to = packages.stream().filter(p -> p.id().equals(item.successorId())).findFirst().orElseThrow();
            before = evidence(from.readinessOutputs()); after = evidence(to.readinessOutputs());
            if ("PACKAGE_SEQUENCE".equals(h.scope())) {
                if (from.targetEndDate() == null || to.targetStartDate() == null
                    || from.targetEndDate().compareTo(to.targetStartDate()) >= 0) return false;
            }
            if (!blocking) { before += " " + from.scope(); after += " " + to.scope(); }
        } else {
            if (!"HANDOFF".equals(h.scope())) return false;
            var from = services.stream().filter(p -> p.id().equals(item.predecessorId())).findFirst().orElseThrow();
            var to = services.stream().filter(p -> p.id().equals(item.successorId())).findFirst().orElseThrow();
            before = evidence(from.readinessOutputs()) + " " + java.util.Objects.toString(from.completionCheck(), "");
            after = evidence(to.readinessOutputs()) + " " + java.util.Objects.toString(to.completionCheck(), "");
            if (!blocking) { before += " " + from.description(); after += " " + to.description(); }
        }
        return containsQuote(before, h.predecessorEvidence()) && containsQuote(after, h.successorEvidence());
    }

    private String evidence(List<CorporateEventAIPort.DependencyReadinessOutput> outputs) {
        return outputs == null ? "" : outputs.stream().map(item -> java.util.stream.Stream.of(
            item.name(), item.description(), item.acceptanceCriteria()).filter(java.util.Objects::nonNull)
            .collect(java.util.stream.Collectors.joining(" "))).collect(java.util.stream.Collectors.joining(" "));
    }

    private boolean containsQuote(String source, String quote) {
        return quote != null && quote.strip().length() >= 12 && quote.length() <= 2000
            && normalizeEvidence(source).contains(normalizeEvidence(quote));
    }

    private String normalizeEvidence(String value) {
        return value.replaceAll("\\s+", " ").strip().toLowerCase(Locale.ROOT);
    }

    /** Normalizes the AI's plain-language relationship label for the review draft. */
    private Boolean blockingDecision(CorporateEventAIPort.CoordinationDependencySuggestion item) {
        if (item.relationship() != null) {
            return switch (item.relationship().trim().toUpperCase(Locale.ROOT)) {
                case "MUST_HAPPEN_FIRST" -> true;
                case "COORDINATION_ONLY" -> false;
                default -> null;
            };
        }
        return item.blocking();
    }

    /** Drops only suggestions that would add a cycle, preserving other valid recommendations. */
    private List<Suggestion> filterCyclicSuggestions(
        List<Suggestion> candidates,
        List<PackageDependency> packageDependencies,
        List<ServiceDependency> serviceDependencies
    ) {
        Map<String, Set<String>> packageGraph = new HashMap<>();
        packageDependencies.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> addEdge(packageGraph,
                item.getPredecessorPackageId().toString(), item.getSuccessorPackageId().toString()));
        Map<String, Set<String>> serviceGraph = new HashMap<>();
        serviceDependencies.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> addEdge(serviceGraph,
                item.getPredecessorServiceId().toString(), item.getSuccessorServiceId().toString()));
        List<Suggestion> safe = new ArrayList<>();
        for (Suggestion item : candidates) {
            Map<String, Set<String>> graph = "PACKAGE".equals(item.kind()) ? packageGraph : serviceGraph;
            if (reachable(graph, item.successorId(), item.predecessorId(), new HashSet<>())) continue;
            addEdge(graph, item.predecessorId(), item.successorId());
            safe.add(item);
        }
        return List.copyOf(safe);
    }

    /** Checks the planner's selection against the current saved graph before any write. */
    private void validateSelectedGraph(
        List<ApplySuggestion> choices,
        List<PackageDependency> packageDependencies,
        List<ServiceDependency> serviceDependencies
    ) {
        Map<String, Set<String>> packageGraph = new HashMap<>();
        packageDependencies.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> addEdge(packageGraph, item.getPredecessorPackageId().toString(), item.getSuccessorPackageId().toString()));
        Map<String, Set<String>> serviceGraph = new HashMap<>();
        serviceDependencies.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> addEdge(serviceGraph, item.getPredecessorServiceId().toString(), item.getSuccessorServiceId().toString()));
        for (ApplySuggestion item : choices) {
            Map<String, Set<String>> graph = "PACKAGE".equals(item.kind()) ? packageGraph : serviceGraph;
            if (reachable(graph, item.successorId(), item.predecessorId(), new HashSet<>())) {
                throw new IllegalArgumentException("These choices would create a circular dependency.");
            }
            addEdge(graph, item.predecessorId(), item.successorId());
        }
    }

    /** Prevents a request from applying a link that was not in its saved draft. */
    private boolean containsSuggestion(List<Suggestion> suggestions, String key) {
        for (Suggestion item : suggestions) {
            if (key(item.kind(), item.predecessorId(), item.successorId()).equals(key)) return true;
        }
        return false;
    }

    /** Confirmed links stay intact; older links can receive a prepared explanation. */
    private boolean hasExisting(String kind, String from, String to,
        List<PackageDependency> packages, List<ServiceDependency> services) {
        if ("PACKAGE".equals(kind)) return packages.stream().anyMatch(item ->
            item.getPredecessorPackageId().toString().equals(from)
                && item.getSuccessorPackageId().toString().equals(to)
                && item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null);
        return services.stream().anyMatch(item -> item.getPredecessorServiceId().toString().equals(from)
            && item.getSuccessorServiceId().toString().equals(to)
            && item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null);
    }

    private String activeDependencyId(String kind, String from, String to,
        List<PackageDependency> packages, List<ServiceDependency> services) {
        if ("PACKAGE".equals(kind)) return packages.stream().filter(item ->
            item.getStatus() != PackageDependencyStatus.WAIVED
                && item.getPredecessorPackageId().toString().equals(from)
                && item.getSuccessorPackageId().toString().equals(to))
            .map(item -> item.getId().toString()).findFirst().orElse(null);
        return services.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED
            && item.getPredecessorServiceId().toString().equals(from)
            && item.getSuccessorServiceId().toString().equals(to))
            .map(item -> item.getId().toString()).findFirst().orElse(null);
    }

    /** Captures the active package versions used to prepare the AI draft. */
    private Map<String, Long> packageVersions(
        List<CoordinationCommercialQueryService.PackageView> packages
    ) {
        Map<String, Long> result = new HashMap<>();
        packages.stream().map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
            .filter(this::isActivePackage)
            .forEach(item -> result.put(item.getId().toString(), item.getVersion()));
        return result;
    }

    /** Captures active service versions so changed plans invalidate old suggestions. */
    private Map<String, Long> serviceVersions(
        List<CoordinationCommercialQueryService.PackageView> packages
    ) {
        Map<String, Long> result = new HashMap<>();
        packages.stream().filter(view -> isActivePackage(view.deliveryPackage()))
            .flatMap(view -> view.serviceEngagements().stream()
                .filter(item -> item.isActive()
                    && item.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
                    && item.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED))
            .forEach(item -> result.put(item.getId().toString(), item.getVersion()));
        return result;
    }

    /** Starts setup only after each active package has passed its planning approval. */
    private void requireApprovedPackages(List<org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage> packages) {
        List<org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage> active = packages.stream()
            .filter(this::isActivePackage).toList();
        if (active.isEmpty() || active.stream().anyMatch(item ->
            item.getLifecycleStatus() == DeliveryPackageStatus.DRAFT
                || item.getLifecycleStatus() == DeliveryPackageStatus.PLANNED)) {
            throw new IllegalStateException("Approve every active package plan before setting dependencies.");
        }
    }

    /** Reports a missing Coordination plan before calling the AI provider. */
    private CoordinationPlan requirePlan(CoordinationPlan plan) {
        if (plan == null) throw new NoSuchElementException("Coordination plan not found.");
        return plan;
    }

    /** Excludes cancelled and closed packages from the setup scope. */
    private boolean isActivePackage(
        org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage item
    ) {
        return item.getLifecycleStatus() != DeliveryPackageStatus.CANCELLED
            && item.getLifecycleStatus() != DeliveryPackageStatus.CLOSED;
    }

    /** Detects whether a proposed edge would complete a directed cycle. */
    private boolean reachable(Map<String, Set<String>> graph, String from, String target, Set<String> visited) {
        if (from.equals(target)) return true;
        if (!visited.add(from)) return false;
        return graph.getOrDefault(from, Set.of()).stream().anyMatch(item -> reachable(graph, item, target, visited));
    }

    /** Adds one directed handoff to the in-memory review graph. */
    private void addEdge(Map<String, Set<String>> graph, String from, String to) {
        graph.computeIfAbsent(from, ignored -> new HashSet<>()).add(to);
    }

    /** Identifies a package or service link independently of its description. */
    private String key(String kind, String from, String to) {
        return kind + ":" + from + ":" + to;
    }

    /** Bounds AI text before saving or displaying it. */
    private String trim(String text, int max) {
        String normalized = text == null ? "" : text.trim();
        return normalized.length() <= max ? normalized : normalized.substring(0, max);
    }

    /** Converts optional dates to a provider-safe string. */
    private String text(Object value) { return value == null ? null : value.toString(); }

    public record Suggestion(
        String id, String kind, String predecessorId, String successorId,
        boolean blocking, String reason, String rationale, String confidence, String source,
        CorporateEventAIPort.DependencyHandoffEvidence handoff,
        String existingDependencyId, Long existingDependencyVersion
    ) {}

    public record SuggestionSet(List<Suggestion> suggestions, String status) {}

    private record StoredSuggestionDraft(
        List<Suggestion> suggestions,
        Map<String, Long> packageVersions,
        Map<String, Long> serviceVersions, Map<String, Long> outputVersions
    ) {}

    public record ApplySuggestion(
        String kind, String predecessorId, String successorId, boolean blocking, String reason
    ) {}
}
