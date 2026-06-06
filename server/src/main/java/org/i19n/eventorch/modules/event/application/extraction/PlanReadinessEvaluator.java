package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class PlanReadinessEvaluator {

    private static final int PLANNING_APPROVAL_THRESHOLD = 80;

    public List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> evaluate(
        CorporateEventPlan plan,
        PlanningPlanGeneration generatedPlan,
        List<ServiceRequirement> services,
        List<Workstream> workstreams,
        List<MissingField> missingFields,
        List<DependencyEdge> dependencies,
        List<RiskItem> risks,
        boolean graphValid,
        List<String> graphIssues,
        Integer planProgressPercent,
        boolean bigIdeaApproved
    ) {
        boolean hasGeneratedPlan = generatedPlan != null;
        List<ServiceRequirement> criticalServices = services.stream()
            .filter(s -> s.getPriority() == Priority.HIGH || s.getPriority() == Priority.CRITICAL)
            .filter(s -> s.getStatus() != ServiceRequirementStatus.NOT_APPLICABLE)
            .toList();
        List<String> unscopedCritical = criticalServices.stream()
            .filter(s -> !isScopedOrBetter(s.getStatus()))
            .map(ServiceRequirement::getServiceName)
            .toList();
        boolean criticalServicesScoped = !criticalServices.isEmpty() && unscopedCritical.isEmpty();
        boolean dependencyReasonsComplete = !dependencies.isEmpty() && dependencies.stream()
            .allMatch(edge -> edge.getReason() != null && !edge.getReason().isBlank());
        boolean severeRisksMitigated = !risks.isEmpty() && risks.stream()
            .filter(risk -> risk.getImpact() == Priority.HIGH || risk.getImpact() == Priority.CRITICAL)
            .allMatch(risk -> risk.getMitigation() != null && !risk.getMitigation().isBlank());
        int progress = planProgressPercent != null ? planProgressPercent : 0;

        boolean hasBigIdeaJson = plan.getBigIdeaJson() != null && !plan.getBigIdeaJson().isBlank();

        // Every workstream must have at least one active (non-NA) service mapped to it
        List<String> emptyWorkstreamNames = workstreams.stream()
            .filter(w -> services.stream().noneMatch(s ->
                w.getWorkstreamCode() != null
                && w.getWorkstreamCode().equals(s.getWorkstreamId())
                && s.getStatus() != ServiceRequirementStatus.NOT_APPLICABLE))
            .map(Workstream::getName)
            .toList();
        boolean allWorkstreamsServiced = !workstreams.isEmpty() && emptyWorkstreamNames.isEmpty();

        // All open planning items (missing fields) must be resolved
        long openItemCount = missingFields.stream()
            .filter(f -> f.getStatus() == MissingField.MissingFieldStatus.OPEN)
            .count();
        boolean openItemsResolved = openItemCount == 0;

        return List.of(
            item("PLAN_GENERATED", "Plan generated", hasGeneratedPlan,
                hasGeneratedPlan ? "Workstreams, services, dependencies, and risks are available."
                    : "Generate the plan before review."),
            item("CRITICAL_SERVICES_SCOPED", "Critical services scoped", criticalServicesScoped,
                criticalServicesScoped
                    ? "Every high or critical service is scoped or further along."
                    : unscopedCritical.size() + " critical service(s) still unscoped: "
                        + String.join(", ", unscopedCritical) + "."),
            item("SERVICES_DEFINED", "Required services defined", !services.isEmpty(),
                !services.isEmpty() ? services.size() + " planning service requirements defined."
                    : "Add at least one Planning Phase service requirement."),
            item("WORKSTREAMS_SERVICED", "All workstreams have services", allWorkstreamsServiced,
                allWorkstreamsServiced
                    ? "Every workstream has at least one service mapped."
                    : emptyWorkstreamNames.size() + " workstream(s) have no services: "
                        + String.join(", ", emptyWorkstreamNames) + "."),
            item("DEPENDENCY_GRAPH_VALID", "Dependency graph valid",
                !dependencies.isEmpty() && graphValid,
                graphValid ? "No cycles or malformed planning dependencies detected."
                    : String.join("; ", graphIssues)),
            item("DEPENDENCY_REASONS_COMPLETE", "Dependency reasons complete", dependencyReasonsComplete,
                dependencyReasonsComplete ? "Every planning dependency has a reason."
                    : "Every planning dependency needs a planning reason."),
            item("SEVERE_RISKS_MITIGATED", "Severe risks mitigated", severeRisksMitigated,
                severeRisksMitigated ? "High and critical planning risks have mitigations."
                    : "Add mitigations for high and critical planning risks."),
            item("OPEN_ITEMS_RESOLVED", "Open planning items resolved", openItemsResolved,
                openItemsResolved
                    ? "All planning gaps and missing fields have been resolved."
                    : openItemCount + " open planning item(s) need resolution before advancing."),
            item("BIG_IDEA_APPROVED", "The Big Idea approved",
                bigIdeaApproved,
                bigIdeaApproved
                    ? "The Big Idea blueprint has been reviewed and approved."
                    : hasBigIdeaJson
                        ? "The Big Idea blueprint is generated but not yet approved. Review and approve it before advancing."
                        : "Generate and approve the Big Idea blueprint before advancing to coordination."),
            item("PLANNING_PROGRESS_THRESHOLD", "Planning progress threshold met",
                progress >= PLANNING_APPROVAL_THRESHOLD,
                "Planning progress is " + progress + "%. Target is "
                    + PLANNING_APPROVAL_THRESHOLD + "%."),
            item("PLANNER_APPROVED", "Planner approved",
                plan.getStatus() == EventPlanStatus.PLANNING_APPROVED,
                plan.getApprovedAt() != null
                    ? "Approved at " + plan.getApprovedAt() + "."
                    : "Planner approval is still pending.")
        );
    }

    /** All non-PLANNER_APPROVED items must be complete (mirrors the snapshot's canApprove). */
    public boolean canApprove(List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> items) {
        return items.stream()
            .filter(i -> !"PLANNER_APPROVED".equals(i.code()))
            .allMatch(PlanningDashboardSnapshotResponse.DefinitionOfDoneItem::complete);
    }

    /** Labels of the incomplete (non-PLANNER_APPROVED) items, for error reporting. */
    public List<String> incompleteLabels(List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> items) {
        return items.stream()
            .filter(i -> !"PLANNER_APPROVED".equals(i.code()))
            .filter(i -> !i.complete())
            .map(PlanningDashboardSnapshotResponse.DefinitionOfDoneItem::label)
            .toList();
    }

    private boolean isScopedOrBetter(ServiceRequirementStatus status) {
        return status == ServiceRequirementStatus.SCOPED
            || status == ServiceRequirementStatus.VALIDATED
            || status == ServiceRequirementStatus.READY_FOR_COORDINATION
            || status == ServiceRequirementStatus.CONFIRMED;
    }

    private PlanningDashboardSnapshotResponse.DefinitionOfDoneItem item(
        String code, String label, boolean complete, String detail
    ) {
        return new PlanningDashboardSnapshotResponse.DefinitionOfDoneItem(code, label, complete, detail);
    }
}
