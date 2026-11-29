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

    /** Generates a review, including an explained empty result, without changing saved links. */
    public SuggestionSet generate(String eventIdOrSlug) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        requirePlan(workspace.coordinationPlan());
        requireApprovedPackages(workspace.packages().stream().map(view -> view.deliveryPackage()).toList());
        PreparedInput input = prepareInput(workspace);
        ReviewAccumulator review = new ReviewAccumulator();
        List<CorporateEventAIPort.CoordinationDependencySuggestion> candidates = new ArrayList<>();
        List<Suggestion> safeSuggestions = List.of();
        boolean eligible = input.packages().size() > 1 || input.services().size() > 1;
        if (eligible) {
            if (!aiPort.available()) throw unavailableReview();
            review.attempts++;
            var first = requestReview(workspace, input, List.of());
            review.include(first);
            candidates.addAll(first.suggestions().stream().limit(50).toList());
            ValidationResult checked = validateSuggestions(candidates, input.packages(), input.services(),
                workspace.dependencies(), workspace.serviceDependencies());
            safeSuggestions = checked.suggestions();
            boolean packageReviewMissing = input.packages().size() > 1
                && safeSuggestions.stream().noneMatch(item -> "PACKAGE".equals(item.kind()));
            boolean serviceReviewMissing = input.services().size() > 1
                && safeSuggestions.stream().noneMatch(item -> "SERVICE".equals(item.kind()));
            if (packageReviewMissing || serviceReviewMissing) {
                List<String> focus = new ArrayList<>();
                if (packageReviewMissing) focus.add("Review grounded package exchanges independently; no package proposal passed the first review.");
                if (serviceReviewMissing) focus.add("Review grounded service exchanges independently; no service proposal passed the first review.");
                focus.add("Propose complementary supplied inputs as INFERRED COORDINATION_ONLY when a mandatory prerequisite is not established. Do not invent a link to fill a category.");
                if (!checked.excluded().isEmpty()) focus.add("First-review exclusions: " + checked.excluded());
                try {
                    review.attempts++;
                    var followUp = requestReview(workspace, input, focus);
                    review.include(followUp);
                    candidates.addAll(followUp.suggestions().stream().limit(50).toList());
                } catch (IllegalStateException exception) {
                    review.followUpFailed = true;
                }
                checked = validateSuggestions(candidates, input.packages(), input.services(),
                    workspace.dependencies(), workspace.serviceDependencies());
                safeSuggestions = checked.suggestions();
            }
            review.excluded = checked.excluded();
            review.downgradedCount = checked.downgradedCount();
        }
        ReviewDiagnostics diagnostics = review.finish(safeSuggestions);
        String outcome = reviewOutcome(safeSuggestions, diagnostics, eligible);
        String message = reviewMessage(outcome);
        StoredSuggestionDraft draft = new StoredSuggestionDraft(safeSuggestions,
            packageVersions(workspace.packages()), serviceVersions(workspace.packages()), outputVersions(workspace.packages()),
            input.fingerprint(), outcome, message, diagnostics);
        String json;
        try { json = mapper.writeValueAsString(draft); }
        catch (Exception exception) { throw new IllegalStateException("The dependency review could not be saved. Your current plan is unchanged."); }
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        tx.executeWithoutResult(transaction -> {
            CoordinationPlan current = commercialPort.lockPlanByEventId(workspace.eventId())
                .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
            requireApprovedPackages(commercialPort.findPackagesByPlanId(current.getId()));
            if (!input.fingerprint().equals(prepareInput(queryService.getWorkspace(eventIdOrSlug)).fingerprint()))
                throw new IllegalStateException("The plan changed while dependencies were checked. Check again to use the latest plan.");
            current.setDependencySuggestionsJson(json);
            current.setDependencySetupStatus(DependencySetupStatus.AI_REVIEW);
            commercialPort.savePlan(current);
        });
        log.info("Dependency review for event {}: attempts={}, proposed={}, accepted={}, excluded={}",
            workspace.eventId(), diagnostics.attempts(), diagnostics.proposedCount(), diagnostics.acceptedCount(), diagnostics.excluded());
        return new SuggestionSet(safeSuggestions, DependencySetupStatus.AI_REVIEW.name(), outcome, message, diagnostics);
    }

    private CorporateEventAIPort.CoordinationDependencySuggestions requestReview(
        CoordinationCommercialQueryService.Workspace workspace, PreparedInput input, List<String> focus) {
        try {
            var response = aiPort.suggestCoordinationDependencies(new CorporateEventAIPort.CoordinationDependencyPrompt(
                input.packages(), input.services(), input.existing(), false, !focus.isEmpty(),
                text(workspace.eventStartDate()), text(workspace.eventEndDate()), "PRE_EVENT_PREPARATION", focus));
            if (response == null || response.suggestions() == null) throw unavailableReview();
            return response;
        } catch (RuntimeException exception) {
            log.warn("Dependency review provider failed: {}", exception.getClass().getSimpleName());
            throw unavailableReview();
        }
    }

    private IllegalStateException unavailableReview() {
        return new IllegalStateException("Dependencies could not be checked right now. Your saved review and links are unchanged. Try again shortly.");
    }

    /** Read returns an actionable outcome for stale/older drafts instead of a misleading load error. */
    public SuggestionSet getSuggestions(String eventIdOrSlug) {
        var workspace = queryService.getWorkspace(eventIdOrSlug);
        var plan = workspace.coordinationPlan();
        String status = plan == null ? DependencySetupStatus.NOT_STARTED.name() : plan.getDependencySetupStatus().name();
        if (plan == null || plan.getDependencySuggestionsJson() == null)
            return new SuggestionSet(List.of(), status, "NOT_CHECKED", "No saved dependency review is available. Check the current plan to prepare proposals.", null);
        StoredSuggestionDraft draft;
        try { draft = mapper.readValue(plan.getDependencySuggestionsJson(), StoredSuggestionDraft.class); }
        catch (Exception exception) {
            return new SuggestionSet(List.of(), status, "REVIEW_UNAVAILABLE", "This older review cannot be read. Check the current plan again; your saved links are unchanged.", null);
        }
        if (!currentDraft(workspace, draft))
            return new SuggestionSet(List.of(), status, "STALE", "The plan details or saved links changed after this review. Check the current plan again before keeping proposals.", draft.diagnostics());
        List<Suggestion> suggestions = draft.suggestions() == null ? List.of() : draft.suggestions();
        String outcome = draft.outcome() == null ? suggestions.isEmpty() ? "LEGACY_EMPTY" : "READY" : draft.outcome();
        String message = draft.message() == null ? suggestions.isEmpty()
            ? "This older check saved no proposals and no explanation. Check again to get a review with a result summary."
            : reviewMessage("READY") : draft.message();
        return new SuggestionSet(suggestions, status, outcome, message, draft.diagnostics());
    }

    private boolean currentDraft(CoordinationCommercialQueryService.Workspace workspace, StoredSuggestionDraft draft) {
        if (draft.inputFingerprint() != null) return draft.inputFingerprint().equals(prepareInput(workspace).fingerprint());
        return packageVersions(workspace.packages()).equals(draft.packageVersions())
            && serviceVersions(workspace.packages()).equals(draft.serviceVersions())
            && outputVersions(workspace.packages()).equals(draft.outputVersions());
    }

    private PreparedInput prepareInput(CoordinationCommercialQueryService.Workspace workspace) {
        var packages = workspace.packages().stream().filter(view -> isActivePackage(view.deliveryPackage()))
            .map(view -> {
                var item = view.deliveryPackage();
                return new CorporateEventAIPort.DependencyPackageCandidate(item.getId().toString(), item.getName(),
                    item.getOutcome(), item.getScope(), text(item.getTargetStartDate()), text(item.getTargetEndDate()),
                    text(item.getScheduleWindow()), readinessOutputs(view, null));
            }).sorted(java.util.Comparator.comparing(CorporateEventAIPort.DependencyPackageCandidate::id)).toList();
        var services = workspace.packages().stream().filter(view -> isActivePackage(view.deliveryPackage()))
            .flatMap(view -> view.serviceEngagements().stream().filter(item -> item.isActive()
                && item.getLifecycleStatus() != ServiceEngagementStatus.CLOSED && item.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED)
                .map(item -> new CorporateEventAIPort.DependencyServiceCandidate(item.getId().toString(), item.getName(),
                    item.getBrief(), view.deliveryPackage().getId().toString(), view.deliveryPackage().getName(),
                    text(item.getTargetDeliveryDate()), text(item.getScheduleWindow()), item.getCompletionCheck(), readinessOutputs(view, item.getId()))))
            .sorted(java.util.Comparator.comparing(CorporateEventAIPort.DependencyServiceCandidate::id)).toList();
        List<CorporateEventAIPort.ExistingDependencyCandidate> existing = new ArrayList<>();
        workspace.dependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null)
            .forEach(item -> existing.add(new CorporateEventAIPort.ExistingDependencyCandidate("PACKAGE",
                item.getPredecessorPackageId().toString(), item.getSuccessorPackageId().toString(), item.isBlocking(), item.getReason())));
        workspace.serviceDependencies().stream().filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED && item.getHandoff() != null)
            .forEach(item -> existing.add(new CorporateEventAIPort.ExistingDependencyCandidate("SERVICE",
                item.getPredecessorServiceId().toString(), item.getSuccessorServiceId().toString(), item.isBlocking(), item.getReason())));
        existing.sort(java.util.Comparator.comparing(item -> key(item.kind(), item.predecessorId(), item.successorId())));
        List<String> graphVersions = new ArrayList<>();
        workspace.dependencies().forEach(item -> graphVersions.add("PACKAGE:" + item.getId() + ":" + item.getVersion()));
        workspace.serviceDependencies().forEach(item -> graphVersions.add("SERVICE:" + item.getId() + ":" + item.getVersion()));
        graphVersions.sort(String::compareTo);
        try {
            String content = mapper.writeValueAsString(new CorporateEventAIPort.CoordinationDependencyPrompt(
                packages, services, existing, false, false, text(workspace.eventStartDate()), text(workspace.eventEndDate()), "PRE_EVENT_PREPARATION"))
                + mapper.writeValueAsString(graphVersions);
            String fingerprint = java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                .digest(content.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            return new PreparedInput(packages, services, List.copyOf(existing), fingerprint);
        } catch (Exception exception) { throw new IllegalStateException("The dependency plan details could not be read."); }
    }

    /** Applies only suggestions in the saved draft, in one transaction. */
    @org.springframework.transaction.annotation.Transactional
    public void applySuggestions(String eventIdOrSlug, List<ApplySuggestion> selected) {
        UUID eventId = queryService.resolveWorkspaceEventId(eventIdOrSlug);
        CoordinationPlan plan = commercialPort.lockPlanByEventId(eventId)
            .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
        var workspace = queryService.getWorkspace(eventIdOrSlug);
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
        if (!currentDraft(workspace, draft)) {
            throw new IllegalStateException(
                "The plan changed after these suggestions were prepared. Check dependencies again.");
        }
        if (draft.suggestions() == null) throw new IllegalStateException("This saved review is incomplete. Check the current plan again.");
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
                && (!"EXPLICIT".equals(h.evidenceBasis()) || !containsQuote(preparationEvidence(workspace, choice.kind(), choice.predecessorId()), h.predecessorEvidence())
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

    private ValidationResult validateSuggestions(
        List<CorporateEventAIPort.CoordinationDependencySuggestion> candidates,
        List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<PackageDependency> existingPackages, List<ServiceDependency> existingServices) {
        Set<String> packageIds = packages.stream().map(CorporateEventAIPort.DependencyPackageCandidate::id).collect(java.util.stream.Collectors.toSet());
        Set<String> serviceIds = services.stream().map(CorporateEventAIPort.DependencyServiceCandidate::id).collect(java.util.stream.Collectors.toSet());
        List<Suggestion> result = new ArrayList<>();
        Map<String, Integer> excluded = new java.util.TreeMap<>();
        Set<String> seen = new HashSet<>();
        Set<String> downgraded = new HashSet<>();
        for (var item : candidates.stream().limit(200).toList()) {
            if (item == null || item.kind() == null) { exclude(excluded, "INVALID_ITEM"); continue; }
            String kind = item.kind().trim().toUpperCase(Locale.ROOT);
            Set<String> allowed = "PACKAGE".equals(kind) ? packageIds : "SERVICE".equals(kind) ? serviceIds : Set.of();
            String from = item.predecessorId(), to = item.successorId();
            if (from == null || to == null || from.equals(to) || !allowed.contains(from) || !allowed.contains(to)) {
                exclude(excluded, "INVALID_ENDPOINT"); continue;
            }
            if (item.reason() == null || item.reason().isBlank() || item.rationale() == null || item.rationale().isBlank()) {
                exclude(excluded, "MISSING_EXPLANATION"); continue;
            }
            String key = key(kind, from, to);
            if (hasExisting(kind, from, to, existingPackages, existingServices)) { exclude(excluded, "ALREADY_SAVED"); continue; }
            Boolean requestedBlocking = blockingDecision(item);
            if (requestedBlocking == null) { exclude(excluded, "INVALID_RELATIONSHIP"); continue; }
            var evidence = CoordinationDependencyEvidence.resolve(item, kind, packages, services, requestedBlocking);
            if (evidence == null) { exclude(excluded, "UNSUPPORTED_EVIDENCE"); continue; }
            if (!seen.add(key)) { exclude(excluded, "DUPLICATE"); continue; }
            String confidence = item.confidence() == null ? "LOW" : item.confidence().trim().toUpperCase(Locale.ROOT);
            if (!Set.of("HIGH", "MEDIUM", "LOW").contains(confidence)) confidence = "LOW";
            String existingId = activeDependencyId(kind, from, to, existingPackages, existingServices);
            Long existingVersion = existingId == null ? null : "PACKAGE".equals(kind)
                ? existingPackages.stream().filter(link -> link.getId().toString().equals(existingId)).findFirst().orElseThrow().getVersion()
                : existingServices.stream().filter(link -> link.getId().toString().equals(existingId)).findFirst().orElseThrow().getVersion();
            String rationale = item.rationale();
            String reason = item.reason();
            if (evidence.downgraded()) {
                downgraded.add(key);
                reason = "Proposed coordination: " + evidence.handoff().prerequisite() + " / " + evidence.handoff().waitingWork();
                rationale = "The model proposed a prerequisite, but mandatory preparation order is not established. Review this as coordination only. Original rationale: " + rationale;
            }
            result.add(new Suggestion(UUID.randomUUID().toString(), kind, from, to, evidence.blocking(),
                trim(reason, 1000), trim(rationale, 1000), confidence, "AI", evidence.handoff(), existingId, existingVersion));
        }
        if (candidates.size() > 200) excluded.put("REVIEW_LIMIT", candidates.size() - 200);
        var safe = filterCyclicSuggestions(result, existingPackages, existingServices);
        if (safe.size() < result.size()) excluded.put("CYCLE", result.size() - safe.size());
        return new ValidationResult(safe, Map.copyOf(excluded),
            (int) safe.stream().filter(item -> downgraded.contains(key(item.kind(), item.predecessorId(), item.successorId()))).count());
    }

    private static void exclude(Map<String, Integer> exclusions, String reason) { exclusions.merge(reason, 1, Integer::sum); }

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
            .sorted(java.util.Comparator.comparing(item -> item.getId().toString()))
            .map(item -> new CorporateEventAIPort.DependencyReadinessOutput(item.getId().toString(), item.getName(),
                item.getDescription(), item.getAcceptanceCriteria(), text(item.getDueDate()))).toList();
    }

    private Map<String, Long> outputVersions(List<CoordinationCommercialQueryService.PackageView> packages) {
        Map<String, Long> result = new HashMap<>();
        packages.stream().filter(view -> isActivePackage(view.deliveryPackage())).flatMap(view -> view.deliverables().stream())
            .forEach(item -> result.put(item.getId().toString(), item.getVersion()));
        return result;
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

    public record SuggestionSet(List<Suggestion> suggestions, String status, String outcome,
        String message, ReviewDiagnostics diagnostics) {
        public SuggestionSet(List<Suggestion> suggestions, String status) {
            this(suggestions, status, suggestions.isEmpty() ? "LEGACY_EMPTY" : "READY", null, null);
        }
    }

    public record ReviewDiagnostics(int attempts, int proposedCount, int acceptedCount,
        int packageCount, int serviceCount, int inferredCount, int downgradedCount,
        Map<String, Integer> excluded, List<String> missingInformation, List<String> summaries, boolean followUpFailed) {}

    private record PreparedInput(List<CorporateEventAIPort.DependencyPackageCandidate> packages,
        List<CorporateEventAIPort.DependencyServiceCandidate> services,
        List<CorporateEventAIPort.ExistingDependencyCandidate> existing, String fingerprint) {}

    private record ValidationResult(List<Suggestion> suggestions, Map<String, Integer> excluded, int downgradedCount) {}

    private record StoredSuggestionDraft(List<Suggestion> suggestions,
        Map<String, Long> packageVersions, Map<String, Long> serviceVersions, Map<String, Long> outputVersions,
        String inputFingerprint, String outcome, String message, ReviewDiagnostics diagnostics) {}

    private static String reviewOutcome(List<Suggestion> suggestions, ReviewDiagnostics diagnostics, boolean eligible) {
        if (!suggestions.isEmpty()) return "READY";
        if (!eligible) return "INSUFFICIENT_ITEMS";
        boolean rejected = diagnostics.excluded().keySet().stream().anyMatch(code -> !Set.of("ALREADY_SAVED", "DUPLICATE").contains(code));
        if (rejected) return "VALIDATION_REJECTED";
        if (!diagnostics.missingInformation().isEmpty()) return "NEEDS_CONTEXT";
        return "NO_NEW_LINKS";
    }

    private static String reviewMessage(String outcome) {
        return switch (outcome) {
            case "READY" -> "Review the proposed links before keeping them. Inferred relationships start as coordination links, not mandatory prerequisites.";
            case "VALIDATION_REJECTED" -> "Candidates were returned, but none passed the plan-reference and relationship checks. No links were changed. Review the check details or add a link manually.";
            case "NEEDS_CONTEXT" -> "No grounded proposals were prepared. The review identified plan details to clarify below. No links were changed.";
            case "INSUFFICIENT_ITEMS" -> "At least two active packages or two active services are needed to propose a link. Your saved links are unchanged.";
            default -> "The review found no additional supported links. This does not confirm that the event has no dependencies. Your saved links are unchanged.";
        };
    }

    private static class ReviewAccumulator {
        int attempts;
        int downgradedCount;
        int proposedCount;
        int overLimit;
        boolean followUpFailed;
        Map<String, Integer> excluded = Map.of();
        List<String> missingInformation = new ArrayList<>();
        List<String> summaries = new ArrayList<>();

        void include(CorporateEventAIPort.CoordinationDependencySuggestions result) {
            proposedCount += result.suggestions().size();
            overLimit += Math.max(0, result.suggestions().size() - 50);
            missingInformation.clear();
            if (result.missingInformation() != null) result.missingInformation().stream()
                .filter(value -> value != null && !value.isBlank()).limit(10)
                .map(value -> value.length() > 500 ? value.substring(0, 500) : value)
                .forEach(value -> { if (!missingInformation.contains(value) && missingInformation.size() < 10) missingInformation.add(value); });
            if (result.summary() != null && !result.summary().isBlank() && summaries.size() < 2) {
                String summary = result.summary().strip();
                summaries.add("Review " + attempts + ": " + (summary.length() > 500 ? summary.substring(0, 500) : summary));
            }
        }

        ReviewDiagnostics finish(List<Suggestion> accepted) {
            Map<String, Integer> reasons = new java.util.TreeMap<>(excluded);
            if (overLimit > 0) reasons.merge("REVIEW_LIMIT", overLimit, Integer::sum);
            return new ReviewDiagnostics(attempts, proposedCount, accepted.size(),
                (int) accepted.stream().filter(item -> "PACKAGE".equals(item.kind())).count(),
                (int) accepted.stream().filter(item -> "SERVICE".equals(item.kind())).count(),
                (int) accepted.stream().filter(item -> "INFERRED".equals(item.handoff().evidenceBasis())).count(),
                downgradedCount, Map.copyOf(reasons), List.copyOf(missingInformation), List.copyOf(summaries), followUpFailed);
        }
    }

    public record ApplySuggestion(
        String kind, String predecessorId, String successorId, boolean blocking, String reason
    ) {}
}
