package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageConditionEvaluator;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;
import java.util.HashMap;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Finds explainable signals in current delivery state and reviewed graph links. */
@Service
@RequiredArgsConstructor
public class EventRiskAnalysisService {

    private final ApplicationTime applicationTime;
    private final CoordinationCommercialQueryService coordination;
    private final CorporateEventPlanRepository plans;
    private final RiskItemRepository risks;
    private final CorporateEventAIPort aiPort;
    private final ControlCentreService controlCentre;

    /** AI enriches the inbox, never the authoritative risk register. */
    public void analyzeAi(String eventId) {
        var workspace = coordination.getWorkspace(eventId);
        var plan = plans.findFirstByEventIdOrderByCreatedAtDesc(workspace.eventId())
            .orElseThrow(() -> new NoSuchElementException("This event has no planning record yet."));
        if (!aiPort.available()) throw new IllegalStateException("Risk suggestions are unavailable right now.");
        var packageFacts = workspace.packages().stream()
            .map(view -> view.deliveryPackage())
            .filter(DeliveryPackage::isActive)
            .map(item -> new CorporateEventAIPort.DependencyPackageCandidate(
                item.getId().toString(), item.getName(), item.getOutcome(), item.getScope(),
                date(item.getTargetStartDate()), date(item.getTargetEndDate())))
            .toList();
        var linkFacts = workspace.dependencies().stream()
            .filter(item -> item.getStatus() == PackageDependencyStatus.ACTIVE)
            // This projection has package-level timing, not the readiness of an individual gate.
            .filter(this::isReviewedPackageSequence)
            .map(item -> new CorporateEventAIPort.ExistingDependencyCandidate(
                "PACKAGE", item.getPredecessorPackageId().toString(),
                item.getSuccessorPackageId().toString(), item.isBlocking(), item.getReason()))
            .toList();
        var controlFacts = controlCentre.getControlCentre(eventId).report().exceptions().stream()
            .filter(item -> !item.type().startsWith("RISK_"))
            .limit(30)
            .map(item -> new CorporateEventAIPort.ControlExceptionCandidate(
                item.type(), item.title(), item.detail()))
            .toList();
        CorporateEventAIPort.EventRiskSuggestions result = aiPort.suggestEventRisks(
            new CorporateEventAIPort.EventRiskPrompt(packageFacts, linkFacts, controlFacts));
        if (result == null || result.suggestions() == null)
            throw new IllegalStateException("Risk suggestions could not be generated. Existing risks are unchanged.");
        var validIds = packageFacts.stream().map(CorporateEventAIPort.DependencyPackageCandidate::id)
            .collect(Collectors.toSet());
        for (var suggestion : result.suggestions().stream().limit(8).toList()) {
            if (suggestion == null || suggestion.risk() == null || suggestion.risk().isBlank()
                || suggestion.evidence() == null || suggestion.evidence().isBlank()
                || suggestion.packageId() == null || !validIds.contains(suggestion.packageId())) continue;
            Priority likelihood = priority(suggestion.likelihood());
            Priority impact = priority(suggestion.impact());
            if (likelihood == null || impact == null) continue;
            UUID packageId = UUID.fromString(suggestion.packageId());
            String normalized = suggestion.risk().strip().toLowerCase(java.util.Locale.ROOT);
            String key = "AI:" + UUID.nameUUIDFromBytes((packageId + ":" + normalized)
                .getBytes(StandardCharsets.UTF_8));
            RiskItem item = risks.findByPlanIdAndSourceKey(plan.getId(), key).orElse(null);
            if (item != null) continue;
            item = new RiskItem();
            item.setPlanId(plan.getId());
            item.setSourceKey(key);
            item.setSourceKind("AI_SUGGESTION");
            item.setAffectedPackageId(packageId);
            item.setPhase(riskPhase(workspace.coordinationPlan()));
            item.setStatus(RiskStatus.CANDIDATE);
            item.setRisk(suggestion.risk().strip());
            item.setHeadline(RiskHeadlinePolicy.clean(suggestion.headline()));
            item.setEvidence(suggestion.evidence().strip());
            item.setTriggerCondition(suggestion.triggerCondition());
            item.setMitigation(suggestion.mitigation());
            item.setLikelihood(likelihood);
            item.setImpact(impact);
            item.setConfidence(confidence(suggestion.confidence()));
            item.setLastObservedAt(applicationTime.now());
            risks.save(item);
        }
    }

    /** Summarizes older and long-form risks in batches while preserving their recorded descriptions. */
    public void refreshHeadlines(String eventId) {
        var workspace = coordination.getWorkspace(eventId);
        var plan = plans.findFirstByEventIdOrderByCreatedAtDesc(workspace.eventId())
            .orElseThrow(() -> new NoSuchElementException("This event has no planning record yet."));
        var missing = risks.findByPlanIdOrderByLikelihoodDescImpactDesc(plan.getId()).stream()
            .filter(item -> item.getHeadline() == null || item.getHeadline().isBlank())
            .toList();
        if (missing.isEmpty()) return;
        if (!aiPort.available()) throw new IllegalStateException("Risk headlines are unavailable right now.");
        for (int start = 0; start < missing.size(); start += 20) {
            var batch = missing.subList(start, Math.min(start + 20, missing.size()));
            var input = batch.stream().map(item -> new CorporateEventAIPort.EventRiskHeadlineInput(
                item.getId().toString(), item.getRisk(), item.getEvidence())).toList();
            var result = aiPort.summarizeEventRisks(new CorporateEventAIPort.EventRiskHeadlinePrompt(input));
            if (result == null || result.headlines() == null)
                throw new IllegalStateException("Some risk headlines could not be generated. Risk descriptions are unchanged.");
            var byId = batch.stream().collect(Collectors.toMap(RiskItem::getId, Function.identity()));
            for (var suggestion : result.headlines()) {
                if (suggestion == null || suggestion.id() == null) continue;
                UUID id;
                try { id = UUID.fromString(suggestion.id()); }
                catch (IllegalArgumentException ignored) { continue; }
                var original = byId.get(id);
                String headline = RiskHeadlinePolicy.clean(suggestion.headline());
                if (original == null || headline == null) continue;
                risks.findByIdAndPlanId(id, plan.getId()).ifPresent(current -> {
                    if ((current.getHeadline() == null || current.getHeadline().isBlank())
                        && current.getRisk().equals(original.getRisk())) {
                        current.setHeadline(headline);
                        risks.save(current);
                    }
                });
            }
        }
    }

    @Transactional
    public void analyze(String eventId) {
        var workspace = coordination.getWorkspace(eventId);
        var plan = plans.findFirstByEventIdOrderByCreatedAtDesc(workspace.eventId())
            .orElseThrow(() -> new NoSuchElementException("This event has no planning record yet."));
        String phase = riskPhase(workspace.coordinationPlan());
        Map<UUID, CoordinationCommercialQueryService.PackageView> packageViews = workspace.packages().stream()
            .collect(Collectors.toMap(view -> view.deliveryPackage().getId(), Function.identity()));
        Map<UUID, PackageConditionEvaluator.Assessment> conditions = new HashMap<>();
        packageViews.values().forEach(view -> conditions.put(
            view.deliveryPackage().getId(),
            PackageConditionEvaluator.evaluate(
                view.deliveryPackage(), view.serviceEngagements(), view.deliverables(),
                view.tasks(), view.decisions(), workspace.eventToday())));
        Map<UUID, DeliveryPackage> packages = packageViews.values().stream()
            .map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
            .collect(Collectors.toMap(DeliveryPackage::getId, Function.identity()));
        Set<String> observed = new HashSet<>();

        for (DeliveryPackage item : packages.values()) {
            PackageConditionEvaluator.Assessment condition = conditions.get(item.getId());
            if (!item.isActive() || condition == null
                || condition.health() == PackageHealth.ON_TRACK) continue;
            boolean blocked = condition.health() == PackageHealth.BLOCKED;
            observed.add("PACKAGE_HEALTH:" + item.getId());
            signal(plan.getId(), phase, "PACKAGE_HEALTH:" + item.getId(), "DELIVERY_HEALTH",
                item.getId(), item.getId(),
                item.getName() + (blocked ? " is blocked" : " may miss its delivery outcome"),
                "Package condition: " + condition.health() + ". " + condition.summary(item),
                "Package condition remains " + condition.health() + ".",
                blocked ? Priority.HIGH : Priority.MEDIUM,
                blocked ? Priority.HIGH : Priority.MEDIUM,
                blocked ? "HIGH" : "MEDIUM");
        }

        for (PackageDependency link : workspace.dependencies()) {
            if (link.getStatus() != PackageDependencyStatus.ACTIVE || !link.isBlocking()) continue;
            // An unhealthy package does not establish that a particular handoff is unavailable.
            // Keep partial and unreviewed gates out of whole-package delay inference.
            if (!isReviewedPackageSequence(link)) continue;
            DeliveryPackage before = packages.get(link.getPredecessorPackageId());
            DeliveryPackage after = packages.get(link.getSuccessorPackageId());
            if (before == null || after == null || !before.isActive() || !after.isActive()) continue;
            PackageConditionEvaluator.Assessment predecessorCondition = conditions.get(before.getId());
            boolean unhealthy = predecessorCondition != null
                && predecessorCondition.health() != PackageHealth.ON_TRACK;
            if (unhealthy) {
                observed.add("HANDOFF_HEALTH:" + link.getId());
                signal(plan.getId(), phase, "HANDOFF_HEALTH:" + link.getId(), "DEPENDENCY_GRAPH",
                    link.getId(), after.getId(),
                    after.getName() + " may be delayed by " + before.getName(),
                    "Active blocking link from " + before.getName() + " to " + after.getName()
                        + "; predecessor condition is " + predecessorCondition.health() + ". "
                        + predecessorCondition.summary(before) + " " + safe(link.getReason()),
                    "The predecessor is not ready when the successor needs to start.",
                    predecessorCondition.health() == PackageHealth.BLOCKED
                        ? Priority.HIGH : Priority.MEDIUM,
                    link.getCriticality(), "HIGH");
            }
            if (link.getDependencyType() == DependencyType.FS
                && before.getTargetEndDate() != null && after.getTargetStartDate() != null
                && (link.getLagDays() < 0 || !before.getTargetEndDate().plusDays(link.getLagDays())
                    .isBefore(after.getTargetStartDate()))) {
                observed.add("HANDOFF_DATES:" + link.getId());
                signal(plan.getId(), phase, "HANDOFF_DATES:" + link.getId(), "DEPENDENCY_GRAPH",
                    link.getId(), after.getId(),
                    "Planned handoff to " + after.getName() + " cannot fit the target windows",
                    before.getName() + " is due " + before.getTargetEndDate() + ", with "
                        + link.getLagDays() + " days of lag, while " + after.getName() + " starts "
                        + after.getTargetStartDate()
                        + ". Review the dates or reclassify the gate as a specific handoff if preparation can overlap.",
                    "The reviewed whole-package sequence conflicts with the preparation windows.",
                    Priority.MEDIUM, link.getCriticality(), "MEDIUM");
            }
        }
        for (var exception : controlCentre.getControlCentre(eventId).report().exceptions()) {
            if (exception.type().startsWith("RISK_")
                || exception.severity() != ControlExceptionEvaluator.Severity.CRITICAL) continue;
            String key = "CONTROL:" + exception.type() + ":" + exception.entityId();
            observed.add(key);
            signal(plan.getId(), phase, key, "CONTROL_EXCEPTION", exception.entityId(),
                "DELIVERY_PACKAGE".equals(exception.entityType()) ? exception.entityId() : null,
                "Unresolved control exception may affect delivery: " + exception.title(),
                exception.type() + ": " + exception.detail(),
                "The control exception remains unresolved at the next review.",
                Priority.MEDIUM,
                exception.severity() == ControlExceptionEvaluator.Severity.CRITICAL
                    ? Priority.HIGH : Priority.MEDIUM,
                "HIGH");
        }
        risks.findByPlanIdOrderByLikelihoodDescImpactDesc(plan.getId()).stream()
            .filter(item -> item.getStatus() == RiskStatus.CANDIDATE)
            .filter(item -> "DELIVERY_HEALTH".equals(item.getSourceKind())
                || "DEPENDENCY_GRAPH".equals(item.getSourceKind())
                || "CONTROL_EXCEPTION".equals(item.getSourceKind()))
            .filter(item -> observed.stream().noneMatch(key -> item.getSourceKey().equals(key)
                || item.getSourceKey().startsWith(key + ":")))
            .filter(item -> item.getEvidence() != null
                && !item.getEvidence().startsWith("This signal is no longer present."))
            .forEach(item -> {
                item.setEvidence("This signal is no longer present. Last observed: " + item.getEvidence());
                item.setConfidence("LOW");
                risks.save(item);
            });
    }

    private boolean isReviewedPackageSequence(PackageDependency link) {
        return link.getHandoff() != null
            && "PACKAGE_SEQUENCE".equals(link.getHandoff().scope());
    }

    private void signal(UUID planId, String phase, String key, String sourceKind, UUID sourceId,
                        UUID affectedPackageId, String title, String evidence, String trigger,
                        Priority likelihood, Priority impact, String confidence) {
        String fingerprint = UUID.nameUUIDFromBytes(evidence.getBytes(StandardCharsets.UTF_8)).toString();
        RiskItem item = risks.findByPlanIdAndSourceKey(planId, key).orElse(null);
        if (item != null && item.getStatus() == RiskStatus.DISMISSED) {
            if (fingerprint.equals(item.getSourceFingerprint())) return;
            key += ":" + fingerprint;
            item = risks.findByPlanIdAndSourceKey(planId, key).orElse(null);
        }
        if (item == null) {
            item = new RiskItem();
            item.setPlanId(planId);
            item.setRisk(title);
            item.setLikelihood(likelihood);
            item.setImpact(impact);
            item.setPhase(phase);
            item.setStatus(RiskStatus.CANDIDATE);
            item.setSourceKind(sourceKind);
            item.setSourceKey(key);
            item.setSourceId(sourceId);
            item.setAffectedPackageId(affectedPackageId);
            item.setTriggerCondition(trigger);
            item.setConfidence(confidence);
        }
        if (!fingerprint.equals(item.getSourceFingerprint()) || !evidence.equals(item.getEvidence())) {
            item.setEvidence(evidence);
            item.setSourceFingerprint(fingerprint);
            item.setLastObservedAt(applicationTime.now());
            risks.save(item);
        }
    }

    private String safe(String value) {
        return value == null ? "" : value.trim();
    }

    private String riskPhase(CoordinationPlan coordinationPlan) {
        return coordinationPlan != null && coordinationPlan.getLatestBaselineVersion() > 0
            ? "CONTROL" : "COORDINATION";
    }

    private String date(java.time.LocalDate value) { return value == null ? null : value.toString(); }

    private Priority priority(String value) {
        try { return Priority.valueOf(value); } catch (Exception ignored) { return null; }
    }

    private String confidence(String value) {
        return List.of("LOW", "MEDIUM", "HIGH").contains(value) ? value : "LOW";
    }
}
