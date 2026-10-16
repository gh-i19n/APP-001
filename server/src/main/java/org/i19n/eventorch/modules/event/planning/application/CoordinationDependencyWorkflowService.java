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
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/** Owns the reviewable event-wide dependency setup journey. */
@Service
@RequiredArgsConstructor
public class CoordinationDependencyWorkflowService {

    private static final Logger log = LoggerFactory.getLogger(CoordinationDependencyWorkflowService.class);
    private static final Pattern WORD_SEPARATOR = Pattern.compile("[^a-z0-9]+");
    private static final Set<String> GENERIC_WORK_WORDS = Set.of(
        "about", "after", "also", "before", "being", "between", "clear", "complete", "coordinate",
        "coordination", "delivery", "deliver", "event", "from", "into", "must", "operations", "package",
        "packages", "plan", "planning", "provide", "ready", "service", "services", "should", "team", "their",
        "through", "work", "with"
    );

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
        if (plan.getDependencySetupStatus() == DependencySetupStatus.COMPLETED) {
            throw new IllegalStateException("Dependency setup is complete. Reopen the plan before generating new suggestions.");
        }
        requireApprovedPackages(workspace.packages().stream()
            .map(view -> view.deliveryPackage()).toList());

        var packages = workspace.packages().stream()
            .map(view -> view.deliveryPackage())
            .filter(this::isActivePackage)
            .map(item -> new CorporateEventAIPort.DependencyPackageCandidate(
                item.getId().toString(), item.getName(), item.getOutcome(), item.getScope(),
                text(item.getTargetStartDate()), text(item.getTargetEndDate())))
            .toList();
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

        List<CorporateEventAIPort.CoordinationDependencySuggestion> modelSuggestions = List.of();
        String fallbackSource = "RULES_FALLBACK_AI_UNAVAILABLE";
        try {
            if (aiPort.available()) {
                var response = aiPort.suggestCoordinationDependencies(
                    new CorporateEventAIPort.CoordinationDependencyPrompt(packages, services, existing));
                if (response != null && response.suggestions() != null) {
                    modelSuggestions = response.suggestions();
                    fallbackSource = modelSuggestions.isEmpty()
                        ? "RULES_FALLBACK_AI_EMPTY" : "RULES_FALLBACK_INCOMPLETE";
                }
            }
        } catch (RuntimeException exception) {
            log.warn("Dependency suggestions fell back after provider failure: {}",
                exception.getClass().getSimpleName());
        }

        List<Suggestion> safeSuggestions = validateSuggestions(
            modelSuggestions, packages, services, workspace.dependencies(), workspace.serviceDependencies());
        safeSuggestions = ensureSuggestionCoverage(safeSuggestions, fallbackSource, packages, services,
            workspace.dependencies(), workspace.serviceDependencies());
        String json;
        try {
            json = mapper.writeValueAsString(new StoredSuggestionDraft(
                safeSuggestions, draft.packageVersions(), draft.serviceVersions()));
        } catch (Exception exception) {
            throw new IllegalStateException("The suggestions could not be saved. Retry generation.");
        }

        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        tx.executeWithoutResult(status -> {
            CoordinationPlan current = commercialPort.lockPlanByEventId(workspace.eventId())
                .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
            if (current.getDependencySetupStatus() == DependencySetupStatus.COMPLETED) {
                throw new IllegalStateException("Dependency setup is complete. Reopen the plan before generating new suggestions.");
            }
            List<org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage> currentPackages =
                commercialPort.findPackagesByPlanId(current.getId());
            requireApprovedPackages(currentPackages);
            var currentWorkspace = queryService.getWorkspace(eventIdOrSlug);
            if (!packageVersions(currentWorkspace.packages()).equals(draft.packageVersions())
                || !serviceVersions(currentWorkspace.packages()).equals(draft.serviceVersions())) {
                throw new IllegalStateException(
                    "Approved packages changed while suggestions were being prepared. Generate them again.");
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
            throw new IllegalStateException("Saved suggestions could not be loaded. Generate them again.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())) {
            throw new IllegalStateException(
                "Package or service plans changed after these suggestions were prepared. Generate them again.");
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
            throw new IllegalStateException("There is no AI draft to apply. Generate suggestions again.");
        }
        StoredSuggestionDraft draft;
        try {
            draft = mapper.readValue(plan.getDependencySuggestionsJson(), StoredSuggestionDraft.class);
        } catch (Exception exception) {
            throw new IllegalStateException("The saved AI draft is invalid. Generate suggestions again.");
        }
        if (!packageVersions(workspace.packages()).equals(draft.packageVersions())
            || !serviceVersions(workspace.packages()).equals(draft.serviceVersions())) {
            throw new IllegalStateException(
                "Package or service plans changed after these suggestions were prepared. Generate them again.");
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
        if (next == DependencySetupStatus.COMPLETED
            && plan.getDependencySetupStatus() != DependencySetupStatus.IN_PROGRESS) {
            throw new IllegalStateException("Start manual dependency setup before marking it complete.");
        }
        if (plan.getDependencySetupStatus() == DependencySetupStatus.COMPLETED) {
            throw new IllegalStateException("Dependency setup is already complete.");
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
            result.add(new Suggestion(UUID.randomUUID().toString(), kind, from, to,
                item.blocking(), trim(item.reason(), 1000), trim(item.rationale(), 1000), confidence, "AI"));
        }
        return filterCyclicSuggestions(result, existingPackages, existingServices);
    }

    /** Ensures every eligible work type has at least one honest, review-only recommendation. */
    private List<Suggestion> ensureSuggestionCoverage(
        List<Suggestion> suggestions,
        String fallbackSource,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<PackageDependency> existingPackages,
        List<ServiceDependency> existingServices
    ) {
        List<Suggestion> result = new ArrayList<>(suggestions);
        if (result.stream().noneMatch(item -> "PACKAGE".equals(item.kind()))) {
            addFallbackSuggestion(result, "PACKAGE", fallbackSource, packages, services,
                existingPackages, existingServices);
        }
        Map<String, String> packageByService = new HashMap<>();
        services.forEach(item -> packageByService.put(item.id(), item.packageId()));
        boolean hasCrossPackageServiceLink = result.stream()
            .filter(item -> "SERVICE".equals(item.kind()))
            .anyMatch(item -> !java.util.Objects.equals(
                packageByService.get(item.predecessorId()), packageByService.get(item.successorId())));
        if (!hasCrossPackageServiceLink) {
            addFallbackSuggestion(result, "SERVICE", fallbackSource, packages, services,
                existingPackages, existingServices);
        }
        return List.copyOf(result);
    }

    /** Adds one low-confidence, non-blocking coordination prompt when a type is missing. */
    private void addFallbackSuggestion(
        List<Suggestion> into,
        String kind,
        String source,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<PackageDependency> existingPackages,
        List<ServiceDependency> existingServices
    ) {
        List<FallbackPair> pairs = "PACKAGE".equals(kind)
            ? packageFallbackPairs(packages)
            : serviceFallbackPairs(services);
        for (FallbackPair pair : pairs) {
            Suggestion candidate = new Suggestion(UUID.randomUUID().toString(), kind,
                pair.predecessorId(), pair.successorId(), false,
                "Confirm the coordination handoff from " + pair.predecessorName()
                    + " to " + pair.successorName() + ".",
                fallbackRationale(source), "LOW", source);
            if (!hasExisting(kind, candidate.predecessorId(), candidate.successorId(),
                existingPackages, existingServices)
                && filterCyclicSuggestions(List.of(candidate), existingPackages, existingServices).size() == 1) {
                into.add(candidate);
                return;
            }
        }
    }

    private String fallbackRationale(String source) {
        return switch (source) {
            case "RULES_FALLBACK_AI_EMPTY" ->
                "The AI returned no usable links. Eventorch prepared this low-confidence, non-blocking prompt "
                    + "from the approved work descriptions. Keep it only if the teams need this handoff.";
            case "RULES_FALLBACK_INCOMPLETE" ->
                "The AI did not cover this type of handoff. Eventorch prepared this low-confidence, non-blocking "
                    + "prompt from the approved work descriptions. Keep it only if the teams need this handoff.";
            default ->
                "The AI could not prepare a complete set. Eventorch prepared this low-confidence, non-blocking "
                    + "prompt from the approved work descriptions. Keep it only if the teams need this handoff.";
        };
    }

    private List<FallbackPair> packageFallbackPairs(
        List<CorporateEventAIPort.DependencyPackageCandidate> packages
    ) {
        List<FallbackPair> pairs = new ArrayList<>();
        for (int i = 0; i < packages.size(); i++) {
            var first = packages.get(i);
            for (int j = i + 1; j < packages.size(); j++) {
                var second = packages.get(j);
                var ordered = orderByDate(first.id(), first.name(), first.targetStartDate(),
                    second.id(), second.name(), second.targetStartDate());
                pairs.add(new FallbackPair(ordered.predecessorId(), ordered.predecessorName(),
                    ordered.successorId(), ordered.successorName(),
                    similarity(tokens(first.name(), first.outcome(), first.scope()),
                        tokens(second.name(), second.outcome(), second.scope()))));
            }
        }
        return pairs.stream().sorted(fallbackPairOrder()).toList();
    }

    private List<FallbackPair> serviceFallbackPairs(
        List<CorporateEventAIPort.DependencyServiceCandidate> services
    ) {
        List<FallbackPair> pairs = new ArrayList<>();
        for (int i = 0; i < services.size(); i++) {
            var first = services.get(i);
            for (int j = i + 1; j < services.size(); j++) {
                var second = services.get(j);
                if (java.util.Objects.equals(first.packageId(), second.packageId())) continue;
                var ordered = orderByDate(first.id(), first.name(), first.targetDeliveryDate(),
                    second.id(), second.name(), second.targetDeliveryDate());
                pairs.add(new FallbackPair(ordered.predecessorId(), ordered.predecessorName(),
                    ordered.successorId(), ordered.successorName(),
                    similarity(tokens(first.name(), first.description(), first.packageName()),
                        tokens(second.name(), second.description(), second.packageName()))));
            }
        }
        return pairs.stream().sorted(fallbackPairOrder()).toList();
    }

    private Comparator<FallbackPair> fallbackPairOrder() {
        return Comparator.comparingDouble(FallbackPair::similarity).reversed()
            .thenComparing(FallbackPair::predecessorName)
            .thenComparing(FallbackPair::successorName);
    }

    private FallbackPair orderByDate(
        String firstId, String firstName, String firstDate,
        String secondId, String secondName, String secondDate
    ) {
        String firstOrder = firstDate == null ? "" : firstDate;
        String secondOrder = secondDate == null ? "" : secondDate;
        boolean firstBeforeSecond = firstOrder.isEmpty() || secondOrder.isEmpty()
            ? firstName.compareToIgnoreCase(secondName) <= 0
            : firstOrder.compareTo(secondOrder) <= 0;
        return firstBeforeSecond
            ? new FallbackPair(firstId, firstName, secondId, secondName, 0)
            : new FallbackPair(secondId, secondName, firstId, firstName, 0);
    }

    private Set<String> tokens(String... values) {
        Set<String> result = new HashSet<>();
        for (String value : values) {
            if (value == null) continue;
            for (String token : WORD_SEPARATOR.split(value.toLowerCase(Locale.ROOT))) {
                if (token.length() >= 4 && !GENERIC_WORK_WORDS.contains(token)) result.add(token);
            }
        }
        return result;
    }

    private double similarity(Set<String> first, Set<String> second) {
        if (first.isEmpty() || second.isEmpty()) return 0;
        Set<String> union = new HashSet<>(first);
        union.addAll(second);
        Set<String> intersection = new HashSet<>(first);
        intersection.retainAll(second);
        return (double) intersection.size() / union.size();
    }

    private record FallbackPair(
        String predecessorId, String predecessorName, String successorId, String successorName, double similarity
    ) {}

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
