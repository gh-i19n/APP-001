package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlanningDashboardSnapshotPort {

    Optional<SnapshotData> findByPlanId(UUID planId);

    Optional<SnapshotData> findByEventId(UUID eventId);

    record SnapshotData(
        CorporateEventPlan plan,
        Event event,
        String createdByName,
        List<EventClientContact> clientContacts,
        List<EventTeamMember> teamMembers,
        List<Workstream> workstreams,
        List<ServiceRequirement> services,
        List<DependencyEdge> dependencies,
        List<RiskItem> risks,
        List<PlannerAssumption> assumptions,
        List<PlanObjective> objectives,
        List<PlanningIssue> issues,
        List<ServiceTask> tasks,
        List<Deliverable> deliverables,
        List<Approval> approvals,
        List<BudgetLine> budgetLines
    ) {}
}
