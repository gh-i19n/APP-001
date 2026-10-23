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
    private final ObjectMapper mapper = JsonMapper.builder().build();

    /** Generates and stores an unconfirmed suggestion draft against approved packages. */
    public SuggestionSet generate(String eventIdOrSlug) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        var plan = requirePlan(workspace.coordinationPlan());
        requireApprovedPackages(workspace.packages().stream()
            .map(view -> view.deliveryPackage()).toList());

        var packages = workspace.packages().stream()
            .map(view -> view.deliveryPackage())
            .filter(this::isActivePackage)
            .map(item -> new CorporateEventAIPort.DependencyPackageCandidate(
                item.getId().toString(), item.getName(), item.getOutcome(), item.getScope(),
                text(item.getTargetStartDate()), text(item.getTargetEndDate())))
            .toList();
        boolean requirePackageCoverage = hasEligiblePackagePair(packages, workspace.dependencies());
        var services = workspace.packages().stream()
            .filter(view -> isActivePackage(view.deliveryPackage()))
            .flatMap(view -> view.serviceEngagements().stream()
                .filter(item -> item.isActive()
                    && item.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
                    && item.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED)
                .map(item ->
                new CorporateEventAIPort.DependencyServiceCandidate(
                    item.getId().toString(), item.getName(), item.getBrief(),
                    view.deliveryPackage().getId().toString(), view.deliveryPackage().getName(),
                    text(item.getTargetDeliveryDate()))))
            .toList();
        StoredSuggestionDraft draft = new StoredSuggestionDraft(
            List.of(), packageVersions(workspace.packages()), serviceVersions(workspace.packages()));
        var existing = new ArrayList<CorporateEventAIPort.ExistingDependencyCandidate>();
        workspace.dependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> existing.add(new CorporateEventAIPort.ExistingDependencyCandidate(
                "PACKAGE", item.getPredecessorPackageId().toString(),
                item.getSuccessorPackageId().toString(), item.isBlocking(), item.getReason())));
        workspace.serviceDependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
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
                    packages, services, existing, requirePackageCoverage, false));
            if (response == null || response.suggestions() == null) {
                throw new IllegalStateException("AI returned no usable dependency review.");
            }
            modelSuggestions = response.suggestions();
        } catch (RuntimeException exception) {
            log.warn("Dependency suggestions could not be prepared: {}",
                exception.getClass().getSimpleName());
            throw new IllegalStateException(
                "Suggested links could not be prepared. Add package and service links yourself.");
        }

        List<Suggestion> safeSuggestions = validateSuggestions(
            modelSuggestions, packages, services, workspace.dependencies(), workspace.serviceDependencies());
        if (requirePackageCoverage && safeSuggestions.stream().noneMatch(item -> "PACKAGE".equals(item.kind()))) {
            safeSuggestions = retryPackageCoverage(
                packages, services, existing, modelSuggestions, workspace.dependencies(), workspace.serviceDependencies());
        }
        String json;
        try {
            json = mapper.writeValueAsString(new StoredSuggestionDraft(
                safeSuggestions, draft.packageVersions(), draft.serviceVersions()));
        } catch (Exception exception) {
            throw new IllegalStateException(
                "Suggested links could not be saved. Add package and service links yourself.");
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
                || !serviceVersions(currentWorkspace.packages()).equals(draft.serviceVersions())) {
                throw new IllegalStateException(
                    "Approved packages changed while links were being prepared. Add the links manually.");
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
                "Saved suggested links could not be loaded. Add package and service links manually.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())) {
            throw new IllegalStateException(
                "Package or service plans changed after links were prepared. Add the links manually.");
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
            throw new IllegalStateException("The prepared links are no longer available. Add links manually.");
        }
        StoredSuggestionDraft draft;
        try {
            draft = mapper.readValue(plan.getDependencySuggestionsJson(), StoredSuggestionDraft.class);
        } catch (Exception exception) {
            throw new IllegalStateException("The saved links are invalid. Add package and service links manually.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())) {
            throw new IllegalStateException(
                "Package or service plans changed after links were prepared. Add the links manually.");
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
            if ("PACKAGE".equals(choice.kind())) {
                packageCommandService.createDependency(eventIdOrSlug,
                    new DeliveryPackageCommandService.CreateDependencyCommand(
                        UUID.fromString(choice.predecessorId()), UUID.fromString(choice.successorId()),
                        DependencyType.FS, 0, choice.blocking(), Priority.MEDIUM,
                        choice.reason().trim(), null));
            } else if ("SERVICE".equals(choice.kind())) {
                packageCommandService.createServiceDependency(eventIdOrSlug,
                    new DeliveryPackageCommandService.CreateServiceDependencyCommand(
                        UUID.fromString(choice.predecessorId()), UUID.fromString(choice.successorId()),
                        choice.blocking(), choice.reason().trim()));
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

    /** Keeps only suggestions that refer to active work and add a meaningful new link. */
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
            if (blocking == null) continue;
            result.add(new Suggestion(UUID.randomUUID().toString(), kind, from, to,
                blocking, trim(item.reason(), 1000), trim(item.rationale(), 1000), confidence, "AI"));
        }
        return filterCyclicSuggestions(result, existingPackages, existingServices);
    }

    /** Retries a service-only response with an explicit package-level review before saving a draft. */
    private List<Suggestion> retryPackageCoverage(
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<CorporateEventAIPort.ExistingDependencyCandidate> existing,
        List<CorporateEventAIPort.CoordinationDependencySuggestion> initialSuggestions,
        List<PackageDependency> existingPackages,
        List<ServiceDependency> existingServices
    ) {
        try {
            var retry = aiPort.suggestCoordinationDependencies(
                new CorporateEventAIPort.CoordinationDependencyPrompt(
                    packages, services, existing, true, true));
            if (retry != null && retry.suggestions() != null) {
                List<CorporateEventAIPort.CoordinationDependencySuggestion> combined = new ArrayList<>(
                    retry.suggestions());
                combined.addAll(initialSuggestions);
                List<Suggestion> safe = validateSuggestions(
                    combined, packages, services, existingPackages, existingServices);
                if (safe.stream().anyMatch(item -> "PACKAGE".equals(item.kind()))) return safe;
            }
        } catch (RuntimeException exception) {
            log.warn("Package dependency coverage retry failed: {}",
                exception.getClass().getSimpleName());
        }
        throw new IllegalStateException(
            "The package-link review could not be completed. The saved draft and dependency links were left unchanged. "
                + "Retry or add a package link manually.");
    }

    /** Checks whether any active package pair can accept a new directed link without redundancy or a cycle. */
    private boolean hasEligiblePackagePair(
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<PackageDependency> dependencies
    ) {
        Map<String, Set<String>> graph = new HashMap<>();
        dependencies.stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> addEdge(graph,
                item.getPredecessorPackageId().toString(), item.getSuccessorPackageId().toString()));
        for (var predecessor : packages) {
            for (var successor : packages) {
                if (predecessor.id().equals(successor.id())) continue;
                boolean alreadyConnected = reachable(
                    graph, predecessor.id(), successor.id(), new HashSet<>());
                boolean reverseWouldCycle = reachable(
                    graph, successor.id(), predecessor.id(), new HashSet<>());
                if (!alreadyConnected && !reverseWouldCycle) return true;
            }
        }
        return false;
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

    /** Avoids proposing a link that already exists outside waived history. */
    private boolean hasExisting(String kind, String from, String to,
        List<PackageDependency> packages, List<ServiceDependency> services) {
        if ("PACKAGE".equals(kind)) return packages.stream().anyMatch(item ->
            item.getPredecessorPackageId().toString().equals(from)
                && item.getSuccessorPackageId().toString().equals(to)
                && item.getStatus() != PackageDependencyStatus.WAIVED);
        return services.stream().anyMatch(item -> item.getPredecessorServiceId().toString().equals(from)
            && item.getSuccessorServiceId().toString().equals(to)
            && item.getStatus() != PackageDependencyStatus.WAIVED);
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
        boolean blocking, String reason, String rationale, String confidence, String source
    ) {}

    public record SuggestionSet(List<Suggestion> suggestions, String status) {}

    private record StoredSuggestionDraft(
        List<Suggestion> suggestions,
        Map<String, Long> packageVersions,
        Map<String, Long> serviceVersions
    ) {}

    public record ApplySuggestion(
        String kind, String predecessorId, String successorId, boolean blocking, String reason
    ) {}
}
