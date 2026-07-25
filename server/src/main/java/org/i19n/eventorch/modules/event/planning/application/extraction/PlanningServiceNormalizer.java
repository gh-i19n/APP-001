package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyNodeType;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProviderContractStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProviderType;
import org.i19n.eventorch.modules.event.planning.domain.enums.RequirementType;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceLifecycleStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceReadinessValue;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Component
public class PlanningServiceNormalizer {

    private static final String GENERATED_SOURCE = "generated";

    public PlanningPlanGeneration normalize(PlanningPlanGeneration plan) {
        if (plan == null) return PlanningPlanGeneration.empty();

        List<String> warnings = new ArrayList<>(safe(plan.validationWarnings()));
        List<WorkstreamIdentity> workstreamIdentities = workstreamIdentities(plan.workstreams());
        Map<String, String> workstreamRefs = referenceMap(workstreamIdentities);
        List<ServiceIdentity> serviceIdentities = serviceIdentities(plan.effectiveServices(), warnings);
        Map<String, String> serviceRefs = referenceMap(serviceIdentities);
        Map<String, String> serviceNames = displayNameMap(serviceIdentities);

        List<PlanningPlanGeneration.RiskDef> risks = normalizeRisks(
            plan.risks(), serviceRefs, warnings);
        Set<String> riskIds = ids(risks.stream().map(PlanningPlanGeneration.RiskDef::id).toList());
        List<PlanningPlanGeneration.ServiceDef> services = normalizeServices(
            serviceIdentities, serviceRefs, workstreamRefs, riskIds, warnings);
        List<PlanningPlanGeneration.WorkstreamDef> workstreams = normalizeWorkstreams(
            workstreamIdentities, services, serviceRefs);
        Map<String, String> workstreamNames = workstreamDisplayNameMap(workstreams);

        PlanningPlanGeneration.BudgetStructureDef budget = normalizeBudget(
            plan.budgetStructure(), serviceRefs, warnings);
        PlanningPlanGeneration.ProgrammeStructureDef programme = normalizeProgramme(
            plan.programmeStructure(), serviceRefs, warnings);
        List<PlanningPlanGeneration.StakeholderDef> stakeholders = normalizeStakeholders(
            plan.stakeholders(), serviceRefs, warnings);
        List<PlanningPlanGeneration.DependencyDef> dependencies = normalizeDependencies(
            plan.dependencies(), serviceRefs, serviceNames, workstreamRefs, workstreamNames, warnings);

        return new PlanningPlanGeneration(
            plan.eventSummary(),
            safe(plan.objectives()),
            plan.audienceProfile(),
            safe(plan.planningAssumptions()),
            workstreams,
            services,
            services,
            budget,
            programme,
            stakeholders,
            dependencies,
            risks,
            plan.communications(),
            plan.sustainability(),
            safe(plan.missingInformationReport()),
            safe(plan.plannerQuestions()),
            plan.readinessScores(),
            List.copyOf(warnings)
        );
    }

    /**
     * Merges an AI-generated or deterministic plan with the event-type catalog baseline.
     * Every catalog entry becomes a service in the merged plan. AI-produced services
     * that match a catalog entry by slug are backfilled with missing catalog defaults.
     * Extra AI services that are brief-grounded are retained; others are dropped.
     */
    public PlanningPlanGeneration mergeWithCatalog(
        PlanningPlanGeneration plan,
        List<EventCatalogEntry> baseline
    ) {
        if (plan == null) return PlanningPlanGeneration.empty();
        if (baseline == null || baseline.isEmpty()) return plan;

        Map<String, PlanningPlanGeneration.ServiceDef> bySlug = new LinkedHashMap<>();
        for (PlanningPlanGeneration.ServiceDef service : safe(plan.effectiveServices())) {
            String slug = service.id() != null ? service.id() : slug(service.serviceName());
            if (slug != null) bySlug.put(slug, service);
        }

        List<PlanningPlanGeneration.ServiceDef> merged = new ArrayList<>();
        Set<String> baselineSlugs = new HashSet<>();
        for (EventCatalogEntry entry : baseline) {
            baselineSlugs.add(entry.slug());
            PlanningPlanGeneration.ServiceDef aiVersion = bySlug.get(entry.slug());
            merged.add(aiVersion != null ? backfill(aiVersion, entry) : synthesise(entry));
        }

        for (Map.Entry<String, PlanningPlanGeneration.ServiceDef> e : bySlug.entrySet()) {
            if (baselineSlugs.contains(e.getKey())) continue;
            PlanningPlanGeneration.ServiceDef extra = e.getValue();
            if (isBriefGrounded(extra.source())) {
                merged.add(extra);
            }
        }

        List<PlanningPlanGeneration.ServiceDef> finalServices = List.copyOf(merged);
        return new PlanningPlanGeneration(
            plan.eventSummary(), safe(plan.objectives()), plan.audienceProfile(),
            safe(plan.planningAssumptions()), safe(plan.workstreams()),
            finalServices, finalServices,
            plan.budgetStructure(), plan.programmeStructure(), safe(plan.stakeholders()),
            plan.dependencies(), plan.risks(), plan.communications(), plan.sustainability(),
            safe(plan.missingInformationReport()), safe(plan.plannerQuestions()),
            plan.readinessScores(), safe(plan.validationWarnings())
        );
    }

    private List<ServiceIdentity> serviceIdentities(
        List<PlanningPlanGeneration.ServiceDef> services,
        List<String> warnings
    ) {
        List<ServiceIdentity> identities = new ArrayList<>();
        Set<String> used = new HashSet<>();
        int index = 1;
        for (PlanningPlanGeneration.ServiceDef service : safe(services)) {
            String name = clean(service.serviceName());
            if (name == null) {
                name = "Service " + index;
                warnings.add("Service at position " + index + " was missing a name and was renamed.");
            }
            String id = uniqueCode(service.id(), name, "service", used);
            identities.add(new ServiceIdentity(service, id, name));
            index++;
        }
        return List.copyOf(identities);
    }

    private List<WorkstreamIdentity> workstreamIdentities(
        List<PlanningPlanGeneration.WorkstreamDef> workstreams
    ) {
        List<WorkstreamIdentity> identities = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.WorkstreamDef workstream : safe(workstreams)) {
            String name = clean(workstream.name());
            if (name == null) continue;
            identities.add(new WorkstreamIdentity(
                workstream,
                uniqueCode(workstream.id(), name, "workstream", used),
                name
            ));
        }
        return List.copyOf(identities);
    }

    private List<PlanningPlanGeneration.ServiceDef> normalizeServices(
        List<ServiceIdentity> identities,
        Map<String, String> serviceRefs,
        Map<String, String> workstreamRefs,
        Set<String> riskIds,
        List<String> warnings
    ) {
        List<PlanningPlanGeneration.ServiceDef> services = new ArrayList<>();
        for (ServiceIdentity identity : identities) {
            PlanningPlanGeneration.ServiceDef service = identity.source();
            PlanningPlanGeneration.ServiceSourceDef source = normalizeSource(
                service.source(), identity.name(), warnings);
            PlanningPlanGeneration.ServiceProviderDef provider = normalizeProvider(
                service.provider(), source, identity.name(), warnings);
            PlanningPlanGeneration.ServiceScopeDef scope = normalizeScope(service.scope(), service.description());
            List<PlanningPlanGeneration.ServiceRequirementDef> requirements =
                normalizeRequirements(service.requirements(), identity);
            List<PlanningPlanGeneration.ServiceDeliverableDef> deliverables =
                normalizeDeliverables(service.deliverables(), identity);
            PlanningPlanGeneration.ServiceDependenciesDef dependencies = normalizeServiceDependencies(
                service, serviceRefs, identity.name(), warnings);
            List<String> riskRefs = validRefs(
                service.riskIds(), riskIds, "risk", identity.name(), warnings);
            List<String> missingFieldIds = safe(service.missingFieldIds());

            services.add(new PlanningPlanGeneration.ServiceDef(
                identity.id(),
                identity.name(),
                normalizeCategory(service.category()),
                enumName(ServiceRequirementStatus.class, service.status(), ServiceRequirementStatus.REQUIRED),
                enumName(Priority.class, service.priority(), Priority.MEDIUM),
                enumName(PhaseScope.class, service.requiredPhase(), PhaseScope.PLANNING),
                enumName(ServiceTiming.class, service.timing(), ServiceTiming.PRE_EVENT),
                service.description(),
                source,
                normalizeOwner(service.owner(), service.suggestedOwnerRole()),
                provider,
                scope,
                requirements,
                deliverables,
                normalizeTimingDetails(service.timingDetails()),
                dependencies,
                safe(service.constraints()),
                riskRefs,
                safe(service.budgetLineIds()),
                safe(service.programmeItemIds()),
                missingFieldIds,
                safe(service.coordinationRules()),
                normalizeReadiness(service.readiness(), source, scope, missingFieldIds),
                normalizeLifecycle(service.lifecycle(), service.status()),
                normalizeWorkstreamId(service.workstreamId(), workstreamRefs),
                dependencies.dependsOn().stream()
                    .map(PlanningPlanGeneration.ServiceDependencyRefDef::serviceId)
                    .toList(),
                service.riskIfMissing(),
                service.suggestedOwnerRole()
            ));
        }
        return List.copyOf(services);
    }

    private PlanningPlanGeneration.ServiceSourceDef normalizeSource(
        PlanningPlanGeneration.ServiceSourceDef source,
        String serviceName,
        List<String> warnings
    ) {
        if (source == null) {
            return new PlanningPlanGeneration.ServiceSourceDef(
                false,
                null,
                null,
                null,
                true,
                "Generated from Planning Phase plan synthesis.",
                true
            );
        }

        boolean inferred = Boolean.TRUE.equals(source.isInferred());
        boolean needsReview = Boolean.TRUE.equals(source.needsHumanReview()) || inferred;
        if (inferred && !Boolean.TRUE.equals(source.needsHumanReview())) {
            warnings.add(serviceName + " is inferred and was marked for human review.");
        }
        return new PlanningPlanGeneration.ServiceSourceDef(
            source.derivedFromBrief(),
            source.sourceSection(),
            source.sourceText(),
            source.confidence(),
            inferred,
            source.inferenceReason(),
            needsReview
        );
    }

    private PlanningPlanGeneration.ServiceProviderDef normalizeProvider(
        PlanningPlanGeneration.ServiceProviderDef provider,
        PlanningPlanGeneration.ServiceSourceDef source,
        String serviceName,
        List<String> warnings
    ) {
        if (provider == null) {
            return new PlanningPlanGeneration.ServiceProviderDef(
                false, null, ProviderType.UNKNOWN.name(), ProviderContractStatus.UNKNOWN.name(),
                null, null, false
            );
        }

        String contractStatus = enumName(
            ProviderContractStatus.class,
            provider.contractStatus(),
            ProviderContractStatus.UNKNOWN
        );
        if (ProviderContractStatus.SIGNED.name().equals(contractStatus)
            && !hasSignedContractEvidence(source)) {
            warnings.add(serviceName + " claimed SIGNED provider status without source evidence.");
            contractStatus = ProviderContractStatus.NEEDS_REVIEW.name();
        }

        return new PlanningPlanGeneration.ServiceProviderDef(
            Boolean.TRUE.equals(provider.providerKnown()) || clean(provider.providerName()) != null,
            provider.providerName(),
            enumName(ProviderType.class, provider.providerType(), ProviderType.UNKNOWN),
            contractStatus,
            provider.contactName(),
            provider.contactEmail(),
            Boolean.TRUE.equals(provider.needsHumanReview())
        );
    }

    private PlanningPlanGeneration.ServiceOwnerDef normalizeOwner(
        PlanningPlanGeneration.ServiceOwnerDef owner,
        String fallbackOwnerRole
    ) {
        if (owner == null) {
            return new PlanningPlanGeneration.ServiceOwnerDef(
                fallbackOwnerRole, null, null, null);
        }
        return new PlanningPlanGeneration.ServiceOwnerDef(
            owner.ownerRole() != null ? owner.ownerRole() : fallbackOwnerRole,
            owner.stakeholderId(),
            owner.ownerName(),
            owner.responsibleTeam()
        );
    }

    private PlanningPlanGeneration.ServiceScopeDef normalizeScope(
        PlanningPlanGeneration.ServiceScopeDef scope,
        String description
    ) {
        if (scope == null) {
            return new PlanningPlanGeneration.ServiceScopeDef(
                description == null ? List.of() : List.of(description),
                List.of("Detailed service scope"),
                List.of(),
                List.of("What exact scope, quantities, and acceptance criteria apply?")
            );
        }
        return new PlanningPlanGeneration.ServiceScopeDef(
            safe(scope.known()),
            safe(scope.unknown()),
            safe(scope.excluded()),
            safe(scope.openQuestions())
        );
    }

    private List<PlanningPlanGeneration.ServiceRequirementDef> normalizeRequirements(
        List<PlanningPlanGeneration.ServiceRequirementDef> requirements,
        ServiceIdentity identity
    ) {
        List<PlanningPlanGeneration.ServiceRequirementDef> values = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.ServiceRequirementDef requirement : safe(requirements)) {
            String description = clean(requirement.description());
            if (description == null) continue;
            values.add(new PlanningPlanGeneration.ServiceRequirementDef(
                uniqueCode(requirement.id(), description, identity.id() + "-req", used),
                enumName(RequirementType.class, requirement.type(), RequirementType.OTHER),
                description,
                requirement.source() != null ? requirement.source() : GENERATED_SOURCE,
                enumName(Priority.class, requirement.priority(), Priority.MEDIUM),
                Boolean.TRUE.equals(requirement.needsHumanReview())
            ));
        }
        if (values.isEmpty()) {
            values.add(new PlanningPlanGeneration.ServiceRequirementDef(
                identity.id() + "-req-scope",
                RequirementType.OTHER.name(),
                "Confirm scope and acceptance criteria for " + identity.name() + ".",
                GENERATED_SOURCE,
                Priority.MEDIUM.name(),
                true
            ));
        }
        return List.copyOf(values);
    }

    private List<PlanningPlanGeneration.ServiceDeliverableDef> normalizeDeliverables(
        List<PlanningPlanGeneration.ServiceDeliverableDef> deliverables,
        ServiceIdentity identity
    ) {
        List<PlanningPlanGeneration.ServiceDeliverableDef> values = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.ServiceDeliverableDef deliverable : safe(deliverables)) {
            String name = clean(deliverable.name());
            if (name == null) continue;
            values.add(new PlanningPlanGeneration.ServiceDeliverableDef(
                uniqueCode(deliverable.id(), name, identity.id() + "-deliverable", used),
                identity.id(),
                name,
                deliverable.description(),
                deliverable.dueDate(),
                deliverable.status() != null ? deliverable.status() : "NEEDS_REVIEW",
                deliverable.phase() != null ? deliverable.phase() : PhaseScope.PLANNING.name(),
                safe(deliverable.dependsOn())
            ));
        }
        if (values.isEmpty()) {
            values.add(new PlanningPlanGeneration.ServiceDeliverableDef(
                identity.id() + "-deliverable-scope",
                identity.id(),
                identity.name() + " scope confirmed",
                "Planning deliverable confirming scope, assumptions, owner, and handoff criteria.",
                null,
                "NEEDS_REVIEW",
                PhaseScope.PLANNING.name(),
                List.of()
            ));
        }
        return List.copyOf(values);
    }

    private PlanningPlanGeneration.ServiceTimingDef normalizeTimingDetails(
        PlanningPlanGeneration.ServiceTimingDef timing
    ) {
        if (timing == null) {
            return new PlanningPlanGeneration.ServiceTimingDef(null, null, null, List.of());
        }
        return new PlanningPlanGeneration.ServiceTimingDef(
            timing.planningStartDate(),
            timing.requiredByDate(),
            timing.executionWindow(),
            safe(timing.milestones())
        );
    }

    private PlanningPlanGeneration.ServiceDependenciesDef normalizeServiceDependencies(
        PlanningPlanGeneration.ServiceDef service,
        Map<String, String> serviceRefs,
        String serviceName,
        List<String> warnings
    ) {
        if (service.serviceDependencies() != null) {
            return new PlanningPlanGeneration.ServiceDependenciesDef(
                normalizeDependencyRefs(
                    service.serviceDependencies().dependsOn(), serviceRefs, serviceName, warnings),
                normalizeDependencyRefs(
                    service.serviceDependencies().blocks(), serviceRefs, serviceName, warnings)
            );
        }

        List<PlanningPlanGeneration.ServiceDependencyRefDef> dependsOn = new ArrayList<>();
        for (String dependency : safe(service.dependencies())) {
            String dependencyId = resolveReference(dependency, serviceRefs);
            if (dependencyId == null) {
                warnings.add(serviceName + " references unknown dependency service: " + dependency);
                continue;
            }
            dependsOn.add(new PlanningPlanGeneration.ServiceDependencyRefDef(
                dependencyId,
                DependencyType.FS.name(),
                Priority.MEDIUM.name(),
                "Listed as a Planning Phase dependency."
            ));
        }
        return new PlanningPlanGeneration.ServiceDependenciesDef(List.copyOf(dependsOn), List.of());
    }

    private List<PlanningPlanGeneration.ServiceDependencyRefDef> normalizeDependencyRefs(
        List<PlanningPlanGeneration.ServiceDependencyRefDef> refs,
        Map<String, String> serviceRefs,
        String serviceName,
        List<String> warnings
    ) {
        List<PlanningPlanGeneration.ServiceDependencyRefDef> values = new ArrayList<>();
        for (PlanningPlanGeneration.ServiceDependencyRefDef ref : safe(refs)) {
            String serviceId = resolveReference(ref.serviceId(), serviceRefs);
            if (serviceId == null) {
                warnings.add(serviceName + " references unknown dependency service: " + ref.serviceId());
                continue;
            }
            values.add(new PlanningPlanGeneration.ServiceDependencyRefDef(
                serviceId,
                enumName(DependencyType.class, ref.dependencyType(), DependencyType.FS),
                enumName(Priority.class, ref.criticality(), Priority.MEDIUM),
                ref.reason()
            ));
        }
        return List.copyOf(values);
    }

    private PlanningPlanGeneration.ServiceReadinessDef normalizeReadiness(
        PlanningPlanGeneration.ServiceReadinessDef readiness,
        PlanningPlanGeneration.ServiceSourceDef source,
        PlanningPlanGeneration.ServiceScopeDef scope,
        List<String> missingFieldIds
    ) {
        if (readiness != null) {
            return new PlanningPlanGeneration.ServiceReadinessDef(
                enumName(ServiceReadinessValue.class, readiness.planning(),
                    ServiceReadinessValue.PARTIALLY_READY),
                enumName(ServiceReadinessValue.class, readiness.coordination(),
                    ServiceReadinessValue.NOT_READY),
                enumName(ServiceReadinessValue.class, readiness.execution(),
                    ServiceReadinessValue.NOT_READY),
                safe(readiness.missingFields())
            );
        }

        boolean needsReview = Boolean.TRUE.equals(source.needsHumanReview())
            || !scope.unknown().isEmpty()
            || !missingFieldIds.isEmpty();
        return new PlanningPlanGeneration.ServiceReadinessDef(
            needsReview
                ? ServiceReadinessValue.PARTIALLY_READY.name()
                : ServiceReadinessValue.READY_WITH_MINOR_GAPS.name(),
            ServiceReadinessValue.NOT_READY.name(),
            ServiceReadinessValue.NOT_READY.name(),
            missingFieldIds
        );
    }

    private PlanningPlanGeneration.ServiceLifecycleDef normalizeLifecycle(
        PlanningPlanGeneration.ServiceLifecycleDef lifecycle,
        String serviceStatus
    ) {
        if (lifecycle != null) {
            return new PlanningPlanGeneration.ServiceLifecycleDef(
                lifecycle.currentPhase() != null ? lifecycle.currentPhase() : PhaseScope.PLANNING.name(),
                enumName(ServiceLifecycleStatus.class, lifecycle.currentStatus(),
                    lifecycleStatusFor(serviceStatus)),
                safe(lifecycle.allowedNextStatuses())
            );
        }
        return new PlanningPlanGeneration.ServiceLifecycleDef(
            PhaseScope.PLANNING.name(),
            lifecycleStatusFor(serviceStatus).name(),
            List.of(
                ServiceLifecycleStatus.SCOPED.name(),
                ServiceLifecycleStatus.VALIDATED.name(),
                ServiceLifecycleStatus.READY_FOR_COORDINATION.name()
            )
        );
    }

    private List<PlanningPlanGeneration.WorkstreamDef> normalizeWorkstreams(
        List<WorkstreamIdentity> identities,
        List<PlanningPlanGeneration.ServiceDef> services,
        Map<String, String> serviceRefs
    ) {
        List<PlanningPlanGeneration.WorkstreamDef> workstreams = new ArrayList<>();
        for (WorkstreamIdentity identity : identities) {
            List<String> serviceIds = new ArrayList<>(resolveReferences(
                identity.source().serviceIds(), serviceRefs));
            for (PlanningPlanGeneration.ServiceDef service : services) {
                if (identity.id().equals(service.workstreamId()) && !serviceIds.contains(service.id())) {
                    serviceIds.add(service.id());
                }
            }
            workstreams.add(new PlanningPlanGeneration.WorkstreamDef(
                identity.id(),
                identity.name(),
                identity.source().description(),
                identity.source().ownerRole(),
                enumName(Priority.class, identity.source().priority(), Priority.MEDIUM),
                identity.source().costCategoryCode(),
                List.copyOf(serviceIds),
                safe(identity.source().responsibilities()),
                safe(identity.source().tasks())
            ));
        }
        return List.copyOf(workstreams);
    }

    private PlanningPlanGeneration.BudgetStructureDef normalizeBudget(
        PlanningPlanGeneration.BudgetStructureDef budget,
        Map<String, String> serviceRefs,
        List<String> warnings
    ) {
        if (budget == null) return null;
        List<PlanningPlanGeneration.BudgetLineDef> lines = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.BudgetLineDef line : safe(budget.lines())) {
            String category = clean(line.category());
            if (category == null) continue;
            lines.add(new PlanningPlanGeneration.BudgetLineDef(
                uniqueCode(line.id(), category, "budget", used),
                category,
                line.estimatedCost(),
                line.notes(),
                validRefs(line.serviceIds(), serviceRefs, "service", category, warnings)
            ));
        }
        return new PlanningPlanGeneration.BudgetStructureDef(
            budget.totalBudget(), budget.currency(), List.copyOf(lines));
    }

    private PlanningPlanGeneration.ProgrammeStructureDef normalizeProgramme(
        PlanningPlanGeneration.ProgrammeStructureDef programme,
        Map<String, String> serviceRefs,
        List<String> warnings
    ) {
        if (programme == null) return null;
        List<PlanningPlanGeneration.SessionDef> sessions = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.SessionDef session : safe(programme.sessions())) {
            String title = clean(session.title());
            if (title == null) continue;
            sessions.add(new PlanningPlanGeneration.SessionDef(
                uniqueCode(session.id(), title, "programme", used),
                title,
                session.startTime(),
                session.endTime(),
                session.type(),
                session.lead(),
                validRefs(session.requiredServiceIds(), serviceRefs, "service", title, warnings)
            ));
        }
        return new PlanningPlanGeneration.ProgrammeStructureDef(
            programme.format(), programme.duration(), List.copyOf(sessions));
    }

    private List<PlanningPlanGeneration.StakeholderDef> normalizeStakeholders(
        List<PlanningPlanGeneration.StakeholderDef> stakeholders,
        Map<String, String> serviceRefs,
        List<String> warnings
    ) {
        List<PlanningPlanGeneration.StakeholderDef> values = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.StakeholderDef stakeholder : safe(stakeholders)) {
            String label = clean(stakeholder.role());
            if (label == null) label = clean(stakeholder.name());
            if (label == null) continue;
            values.add(new PlanningPlanGeneration.StakeholderDef(
                uniqueCode(stakeholder.id(), label, "stakeholder", used),
                stakeholder.role(),
                stakeholder.name(),
                stakeholder.organisation(),
                stakeholder.involvement(),
                stakeholder.isDecisionMaker(),
                validRefs(stakeholder.ownsServiceIds(), serviceRefs, "service", label, warnings)
            ));
        }
        return List.copyOf(values);
    }

    private List<PlanningPlanGeneration.DependencyDef> normalizeDependencies(
        List<PlanningPlanGeneration.DependencyDef> dependencies,
        Map<String, String> serviceRefs,
        Map<String, String> serviceNames,
        Map<String, String> workstreamRefs,
        Map<String, String> workstreamNames,
        List<String> warnings
    ) {
        List<PlanningPlanGeneration.DependencyDef> values = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.DependencyDef dependency : safe(dependencies)) {
            DependencyNodeType fromType = enumValue(
                DependencyNodeType.class, dependency.fromType(), DependencyNodeType.SERVICE);
            DependencyNodeType toType = enumValue(
                DependencyNodeType.class, dependency.toType(), DependencyNodeType.SERVICE);
            NodeRef from = resolveNode(
                fromType, dependency.fromId(), dependency.fromNode(), serviceRefs, serviceNames,
                workstreamRefs, workstreamNames);
            NodeRef to = resolveNode(
                toType, dependency.toId(), dependency.toNode(), serviceRefs, serviceNames,
                workstreamRefs, workstreamNames);
            if (from == null || to == null) {
                warnings.add("Dropped dependency with unresolved endpoint: "
                    + dependency.fromNode() + " -> " + dependency.toNode());
                continue;
            }
            if (from.type() == to.type() && from.id().equals(to.id())) {
                warnings.add("Dropped self dependency for " + from.label() + ".");
                continue;
            }
            values.add(new PlanningPlanGeneration.DependencyDef(
                uniqueCode(
                    dependency.id(),
                    from.id() + "-" + to.id(),
                    "dependency",
                    used
                ),
                from.type().name(),
                from.id(),
                from.label(),
                to.type().name(),
                to.id(),
                to.label(),
                enumName(DependencyType.class, dependency.type(), DependencyType.FS),
                enumName(Priority.class, dependency.criticality(), Priority.MEDIUM),
                dependency.reason(),
                dependency.phase() != null ? dependency.phase() : PhaseScope.PLANNING.name()
            ));
        }
        return List.copyOf(values);
    }

    private List<PlanningPlanGeneration.RiskDef> normalizeRisks(
        List<PlanningPlanGeneration.RiskDef> risks,
        Map<String, String> serviceRefs,
        List<String> warnings
    ) {
        List<PlanningPlanGeneration.RiskDef> values = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (PlanningPlanGeneration.RiskDef risk : safe(risks)) {
            String riskText = clean(risk.risk());
            if (riskText == null) continue;
            values.add(new PlanningPlanGeneration.RiskDef(
                uniqueCode(risk.id(), riskText, "risk", used),
                riskText,
                enumName(Priority.class, risk.likelihood(), Priority.MEDIUM),
                enumName(Priority.class, risk.impact(), Priority.MEDIUM),
                risk.mitigation(),
                validRefs(risk.linkedServiceIds(), serviceRefs, "service", riskText, warnings)
            ));
        }
        return List.copyOf(values);
    }

    private NodeRef resolveNode(
        DependencyNodeType type,
        String id,
        String label,
        Map<String, String> serviceRefs,
        Map<String, String> serviceNames,
        Map<String, String> workstreamRefs,
        Map<String, String> workstreamNames
    ) {
        return switch (type) {
            case SERVICE -> resolveTypedNode(type, id, label, serviceRefs, serviceNames);
            case WORKSTREAM -> resolveTypedNode(type, id, label, workstreamRefs, workstreamNames);
            default -> {
                String nodeId = clean(id);
                String nodeLabel = clean(label);
                if (nodeId == null || nodeLabel == null) yield null;
                yield new NodeRef(type, nodeId, nodeLabel);
            }
        };
    }

    private NodeRef resolveTypedNode(
        DependencyNodeType type,
        String id,
        String label,
        Map<String, String> refs,
        Map<String, String> names
    ) {
        String resolvedId = resolveReference(id, refs);
        if (resolvedId == null) resolvedId = resolveReference(label, refs);
        if (resolvedId == null) return null;
        String resolvedLabel = names.getOrDefault(resolvedId, clean(label));
        return new NodeRef(type, resolvedId, resolvedLabel);
    }

    private List<String> validRefs(
        List<String> refs,
        Set<String> validIds,
        String type,
        String owner,
        List<String> warnings
    ) {
        List<String> values = new ArrayList<>();
        for (String ref : safe(refs)) {
            String value = clean(ref);
            if (value == null) continue;
            if (validIds.contains(value)) {
                values.add(value);
            } else {
                warnings.add(owner + " references unknown " + type + ": " + ref);
            }
        }
        return List.copyOf(values);
    }

    private List<String> validRefs(
        List<String> refs,
        Map<String, String> validRefs,
        String type,
        String owner,
        List<String> warnings
    ) {
        List<String> values = new ArrayList<>();
        for (String ref : safe(refs)) {
            String value = resolveReference(ref, validRefs);
            if (value != null) {
                values.add(value);
            } else {
                warnings.add(owner + " references unknown " + type + ": " + ref);
            }
        }
        return List.copyOf(values);
    }

    private List<String> resolveReferences(List<String> refs, Map<String, String> validRefs) {
        List<String> values = new ArrayList<>();
        for (String ref : safe(refs)) {
            String value = resolveReference(ref, validRefs);
            if (value != null) values.add(value);
        }
        return List.copyOf(values);
    }

    private String resolveReference(String value, Map<String, String> refs) {
        String cleaned = clean(value);
        if (cleaned == null) return null;
        String direct = refs.get(cleaned);
        return direct != null ? direct : refs.get(key(cleaned));
    }

    private String normalizeCategory(String value) {
        String cleaned = clean(value);
        if (cleaned == null) return ServiceCategory.OTHER.name();
        String normalized = cleaned.toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_');
        String mapped = switch (normalized) {
            case "VENUE", "VENUE_SPACE", "VENUE_AND_SPACES" -> ServiceCategory.VENUE_AND_SPACE.name();
            case "PROGRAMME", "CONTENT" -> ServiceCategory.PROGRAMME_AND_CONTENT.name();
            case "REGISTRATION" -> ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT.name();
            case "CATERING" -> ServiceCategory.CATERING_AND_HOSPITALITY.name();
            case "TRANSPORT", "LOGISTICS" -> ServiceCategory.TRANSPORT_AND_LOGISTICS.name();
            case "AV", "AV_PRODUCTION", "AUDIO_VISUAL" -> ServiceCategory.AV_AND_PRODUCTION.name();
            case "TECH", "EVENT_TECH" -> ServiceCategory.EVENT_TECHNOLOGY.name();
            case "BRANDING", "SIGNAGE", "BRANDING_PRINT" -> ServiceCategory.BRANDING_AND_SIGNAGE.name();
            case "MARKETING", "COMMUNICATIONS" -> ServiceCategory.COMMUNICATIONS_AND_MARKETING.name();
            case "SECURITY" -> ServiceCategory.SECURITY_AND_ACCESS_CONTROL.name();
            case "SUSTAINABILITY" -> ServiceCategory.SUSTAINABILITY_AND_ESG.name();
            case "LEGAL", "COMPLIANCE", "INSURANCE" ->
                ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE.name();
            case "PHOTOGRAPHY", "VIDEOGRAPHY", "MEDIA" -> ServiceCategory.MEDIA_PHOTO_VIDEO.name();
            case "FINANCE", "PROCUREMENT" -> ServiceCategory.FINANCE_AND_PROCUREMENT.name();
            case "GOVERNANCE", "STAKEHOLDER" ->
                ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT.name();
            default -> normalized;
        };
        return enumName(ServiceCategory.class, mapped, ServiceCategory.OTHER);
    }

    private String normalizeWorkstreamId(String value, Map<String, String> refs) {
        if (value == null) return null;
        String resolved = resolveReference(value, refs);
        return resolved != null ? resolved : slug(value);
    }

    private ServiceLifecycleStatus lifecycleStatusFor(String serviceStatus) {
        ServiceRequirementStatus status = enumValue(
            ServiceRequirementStatus.class, serviceStatus, ServiceRequirementStatus.REQUIRED);
        return switch (status) {
            case IDENTIFIED, OPTIONAL, NOT_APPLICABLE -> ServiceLifecycleStatus.IDENTIFIED;
            case SCOPED -> ServiceLifecycleStatus.SCOPED;
            case VALIDATED -> ServiceLifecycleStatus.VALIDATED;
            case READY_FOR_COORDINATION, CONFIRMED -> ServiceLifecycleStatus.READY_FOR_COORDINATION;
            case MISSING, NEEDS_REVIEW, REQUIRED -> ServiceLifecycleStatus.REQUIRED;
        };
    }

    private boolean hasSignedContractEvidence(PlanningPlanGeneration.ServiceSourceDef source) {
        if (source == null || source.sourceText() == null) return false;
        String text = source.sourceText().toLowerCase(Locale.ROOT);
        return text.contains("signed") || text.contains("contracted") || text.contains("contract is in place");
    }

    private <E extends Enum<E>> String enumName(Class<E> type, String value, E fallback) {
        return enumValue(type, value, fallback).name();
    }

    private <E extends Enum<E>> E enumValue(Class<E> type, String value, E fallback) {
        String cleaned = clean(value);
        if (cleaned == null) return fallback;
        try {
            return Enum.valueOf(type, cleaned.toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_'));
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    private String uniqueCode(String preferred, String fallback, String prefix, Set<String> used) {
        String base = slug(preferred != null ? preferred : fallback);
        if (base == null || base.isBlank()) base = prefix;
        if (!base.startsWith(prefix + "-") && !base.equals(prefix)) {
            base = prefix + "-" + base;
        }

        String candidate = base;
        int suffix = 2;
        while (!used.add(candidate)) {
            candidate = base + "-" + suffix;
            suffix++;
        }
        return candidate;
    }

    private String slug(String value) {
        String cleaned = clean(value);
        if (cleaned == null) return null;
        String slug = cleaned.toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", "-")
            .replaceAll("(^-|-$)", "");
        return slug.isBlank() ? null : slug;
    }

    private Map<String, String> referenceMap(List<? extends Identity> identities) {
        Map<String, String> refs = new HashMap<>();
        for (Identity identity : identities) {
            refs.put(identity.id(), identity.id());
            refs.put(key(identity.id()), identity.id());
            refs.put(key(identity.name()), identity.id());
            if (identity.sourceId() != null) refs.put(key(identity.sourceId()), identity.id());
        }
        return refs;
    }

    private Map<String, String> displayNameMap(List<? extends Identity> identities) {
        Map<String, String> names = new LinkedHashMap<>();
        for (Identity identity : identities) {
            names.put(identity.id(), identity.name());
        }
        return names;
    }

    private Map<String, String> workstreamDisplayNameMap(
        List<PlanningPlanGeneration.WorkstreamDef> workstreams
    ) {
        Map<String, String> names = new LinkedHashMap<>();
        for (PlanningPlanGeneration.WorkstreamDef workstream : workstreams) {
            names.put(workstream.id(), workstream.name());
        }
        return names;
    }

    private Set<String> ids(List<String> ids) {
        Set<String> values = new HashSet<>();
        for (String id : safe(ids)) {
            String cleaned = clean(id);
            if (cleaned != null) values.add(cleaned);
        }
        return values;
    }

    private String key(String value) {
        String cleaned = clean(value);
        return cleaned == null ? null : cleaned.toLowerCase(Locale.ROOT);
    }

    private String clean(String value) {
        if (value == null) return null;
        String cleaned = value.trim();
        return cleaned.isBlank() ? null : cleaned;
    }

    private static PlanningPlanGeneration.ServiceDef synthesise(EventCatalogEntry entry) {
        return new PlanningPlanGeneration.ServiceDef(
            entry.slug(),
            entry.displayName(),
            entry.category().name(),
            entry.defaultStatus().name(),
            entry.defaultPriority().name(),
            entry.requiredPhase().name(),
            entry.defaultTiming().name(),
            entry.riskIfMissing(),
            new PlanningPlanGeneration.ServiceSourceDef(
                false, null, null, null, true, "Synthesised from event catalog", true),
            new PlanningPlanGeneration.ServiceOwnerDef(
                entry.defaultOwnerRole(), null, null, null),
            new PlanningPlanGeneration.ServiceProviderDef(
                false, null, "UNKNOWN", "UNKNOWN", null, null, true),
            new PlanningPlanGeneration.ServiceScopeDef(
                List.of(), List.of(), List.of(), List.of()),
            List.of(),
            List.of(),
            null,
            null,
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            new PlanningPlanGeneration.ServiceReadinessDef(null, null, null, List.of()),
            new PlanningPlanGeneration.ServiceLifecycleDef(
                "PLANNING", "IDENTIFIED",
                List.of("IDENTIFIED", "SCOPED", "VALIDATED", "READY_FOR_COORDINATION")),
            entry.workstreamSlug(),
            entry.dependsOnSlugs(),
            entry.riskIfMissing(),
            entry.defaultOwnerRole()
        );
    }

    private static PlanningPlanGeneration.ServiceDef backfill(
        PlanningPlanGeneration.ServiceDef service, EventCatalogEntry entry
    ) {
        return new PlanningPlanGeneration.ServiceDef(
            service.id() != null ? service.id() : entry.slug(),
            service.serviceName() != null ? service.serviceName() : entry.displayName(),
            service.category() != null ? service.category() : entry.category().name(),
            service.status() != null ? service.status() : entry.defaultStatus().name(),
            service.priority() != null ? service.priority() : entry.defaultPriority().name(),
            service.requiredPhase() != null
                ? service.requiredPhase() : entry.requiredPhase().name(),
            service.timing() != null ? service.timing() : entry.defaultTiming().name(),
            service.description(),
            service.source(),
            service.owner() != null ? service.owner()
                : new PlanningPlanGeneration.ServiceOwnerDef(
                    entry.defaultOwnerRole(), null, null, null),
            service.provider(),
            service.scope(),
            service.requirements() != null ? service.requirements() : List.of(),
            service.deliverables() != null ? service.deliverables() : List.of(),
            service.timingDetails(),
            service.serviceDependencies(),
            service.constraints() != null ? service.constraints() : List.of(),
            service.riskIds(),
            service.budgetLineIds(),
            service.programmeItemIds(),
            service.missingFieldIds(),
            service.coordinationRules() != null ? service.coordinationRules() : List.of(),
            service.readiness(),
            service.lifecycle(),
            service.workstreamId() != null ? service.workstreamId() : entry.workstreamSlug(),
            service.dependencies() != null ? service.dependencies() : List.of(),
            service.riskIfMissing(),
            service.suggestedOwnerRole()
        );
    }

    private static boolean isBriefGrounded(PlanningPlanGeneration.ServiceSourceDef source) {
        if (source == null) return false;
        return Boolean.TRUE.equals(source.derivedFromBrief());
    }

    private <T> List<T> safe(List<T> values) {
        return values == null ? List.of() : values;
    }

    private sealed interface Identity permits ServiceIdentity, WorkstreamIdentity {
        String id();
        String name();
        String sourceId();
    }

    private record ServiceIdentity(
        PlanningPlanGeneration.ServiceDef source,
        String id,
        String name
    ) implements Identity {
        @Override
        public String sourceId() {
            return source.id();
        }
    }

    private record WorkstreamIdentity(
        PlanningPlanGeneration.WorkstreamDef source,
        String id,
        String name
    ) implements Identity {
        @Override
        public String sourceId() {
            return source.id();
        }
    }

    private record NodeRef(DependencyNodeType type, String id, String label) {}
}
