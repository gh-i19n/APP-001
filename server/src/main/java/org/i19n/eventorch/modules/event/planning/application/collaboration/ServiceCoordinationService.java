package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProposalPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceTaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.invitation.application.port.ProviderInvitationPort;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;

import java.util.List;

import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ServiceCoordinationService {

    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final ServiceTaskPort taskPort;
    private final ActivityEntryPort activityEntryPort;
    private final ProposalPort proposalPort;
    private final ProviderAssignmentPort assignmentPort;
    private final ProviderInvitationPort invitationPort;
    private final ProviderCatalogPort providerCatalogPort;
    private final EventCollaborationService collaborationService;

    @Transactional
    public Workspace getWorkspace(UUID organizationId, UUID eventId, UUID serviceId) {
        ServiceContext context = requireContext(organizationId, eventId, serviceId);
        collaborationService.ensureConversation(
                organizationId,
                eventId,
                EventCollaborationService.SERVICE_REQUIREMENT,
                serviceId);
        synchronizeOwnerWork(context, null);
        return toWorkspace(context);
    }

    @Transactional
    public Workspace assignOwner(
            UUID organizationId,
            UUID eventId,
            UUID serviceId,
            UUID teamMemberId,
            UUID actorId) {
        ServiceContext context = requireContext(organizationId, eventId, serviceId);
        UUID previousTeamMemberId = context.service().getAssignedTeamMemberId();
        EventTeamMember member = null;
        if (teamMemberId != null) {
            member = teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, eventId)
                    .orElseThrow(() -> new IllegalArgumentException("Event team member not found."));
            if (member.getUserId() == null) {
                throw new IllegalArgumentException(
                        "Service owners must have an Eventorch user account.");
            }
        }

        context.service().setAssignedTeamMemberId(teamMemberId);
        serviceRequirementPort.saveServiceRequirement(context.service());
        ServiceContext updated = new ServiceContext(
                context.event(),
                context.plan(),
                context.service(),
                member);
        synchronizeOwnerWork(updated, actorId);
        String activityMessage = teamMemberId == null
                ? "Owner removed from " + context.service().getServiceName()
                : (member != null
                        ? member.getName() + " assigned to " + context.service().getServiceName()
                        : "Service owner assigned to team member");
        collaborationService.trackActivity(
                organizationId,
                eventId,
                teamMemberId == null ? "SERVICE_OWNER_REMOVED" : "SERVICE_OWNER_ASSIGNED",
                EventCollaborationService.SERVICE_REQUIREMENT,
                serviceId,
                actorId,
                activityMessage,
                previousTeamMemberId == null ? null : previousTeamMemberId.toString());
        if (member != null) {
            collaborationService.notifyUser(
                    context.event(),
                    member.getUserId(),
                    actorId,
                    "SERVICE_ASSIGNED",
                    "Service assigned to you",
                    context.service().getServiceName(),
                    EventCollaborationService.SERVICE_REQUIREMENT,
                    serviceId);
        }
        return toWorkspace(updated);
    }

    @Transactional
    public Workspace saveBrief(
            UUID organizationId,
            UUID eventId,
            UUID serviceId,
            String briefJson,
            UUID actorId) {
        if (briefJson == null || briefJson.isBlank()) {
            throw new IllegalArgumentException("Service brief is required.");
        }
        ServiceContext context = requireContext(organizationId, eventId, serviceId);
        context.service().setWorkspaceBriefJson(briefJson);
        serviceRequirementPort.saveServiceRequirement(context.service());
        collaborationService.trackActivity(
                organizationId,
                eventId,
                "SERVICE_BRIEF_UPDATED",
                EventCollaborationService.SERVICE_REQUIREMENT,
                serviceId,
                actorId,
                "Service brief updated for " + context.service().getServiceName(),
                null);
        return toWorkspace(context);
    }

    @Transactional
    public Workspace createTask(
            UUID organizationId,
            UUID eventId,
            UUID serviceId,
            UUID actorId,
            String title,
            String description,
            String priority,
            UUID assignedTo,
            LocalDate dueDate) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Task title is required.");
        }
        ServiceContext context = requireContext(organizationId, eventId, serviceId);
        requireEventTeamUser(eventId, assignedTo);
        List<ServiceTask> existingTasks = taskPort.findTasksByServiceRequirementId(serviceId);
        ServiceTask task = new ServiceTask();
        task.setServiceRequirementId(serviceId);
        task.setTitle(title.trim());
        task.setDescription(description);
        task.setPriority(priority == null ? "MEDIUM" : priority);
        task.setAssignedTo(assignedTo);
        task.setDueDate(dueDate);
        task.setSortOrder(existingTasks.size());
        task.setCreatedBy(actorId);
        ServiceTask saved = taskPort.saveServiceTask(task);
        synchronizeTaskWork(context, saved, actorId);
        collaborationService.trackActivity(
                organizationId,
                eventId,
                "SERVICE_TASK_CREATED",
                EventCollaborationService.SERVICE_TASK,
                saved.getId(),
                actorId,
                "Task created for " + context.service().getServiceName() + ": " + saved.getTitle(),
                null);
        collaborationService.notifyUser(
                context.event(),
                assignedTo,
                actorId,
                "SERVICE_TASK_ASSIGNED",
                "Service task assigned to you",
                saved.getTitle(),
                EventCollaborationService.SERVICE_TASK,
                saved.getId());
        return toWorkspace(context);
    }

    @Transactional
    public Workspace updateTask(
            UUID organizationId,
            UUID eventId,
            UUID serviceId,
            UUID taskId,
            UUID actorId,
            String title,
            String description,
            Boolean clearDescription,
            String status,
            String blockedReason,
            Boolean clearBlockedReason,
            String priority,
            UUID assignedTo,
            Boolean clearAssignedTo,
            LocalDate dueDate,
            Boolean clearDueDate) {
        ServiceContext context = requireContext(organizationId, eventId, serviceId);
        ServiceTask task = taskPort.findServiceTaskById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Service task not found."));
        if (!task.getServiceRequirementId().equals(serviceId)) {
            throw new IllegalArgumentException("Task does not belong to this service.");
        }
        UUID previousAssignee = task.getAssignedTo();
        LocalDate previousDueDate = task.getDueDate();
        String previousStatus = task.getStatus();
        if (title != null && !title.isBlank())
            task.setTitle(title.trim());
        if (Boolean.TRUE.equals(clearDescription)) {
            task.setDescription(null);
        } else if (description != null) {
            task.setDescription(description.isBlank() ? null : description);
        }
        if (status != null)
            task.setStatus(status);
        if (priority != null)
            task.setPriority(priority);
        if (Boolean.TRUE.equals(clearAssignedTo)) {
            task.setAssignedTo(null);
        } else if (assignedTo != null) {
            requireEventTeamUser(eventId, assignedTo);
            task.setAssignedTo(assignedTo);
        }
        if (Boolean.TRUE.equals(clearDueDate)) {
            task.setDueDate(null);
        } else if (dueDate != null) {
            task.setDueDate(dueDate);
        }
        if (!"BLOCKED".equals(task.getStatus())) {
            task.setBlockedReason(null);
        } else if (Boolean.TRUE.equals(clearBlockedReason)) {
            task.setBlockedReason(null);
        } else if (blockedReason != null) {
            task.setBlockedReason(blockedReason.isBlank() ? null : blockedReason.trim());
        }
        if ("BLOCKED".equals(task.getStatus())
                && (task.getBlockedReason() == null || task.getBlockedReason().isBlank())) {
            throw new IllegalArgumentException("Blocked tasks require a blocked reason.");
        }
        ServiceTask saved = taskPort.saveServiceTask(task);
        synchronizeTaskWork(context, saved, actorId);
        collaborationService.trackActivity(
                organizationId,
                eventId,
                "SERVICE_TASK_UPDATED",
                EventCollaborationService.SERVICE_TASK,
                saved.getId(),
                actorId,
                buildTaskUpdateSummary(saved, previousStatus, previousDueDate),
                null);
        if (assignedTo != null && !assignedTo.equals(previousAssignee)) {
            collaborationService.notifyUser(
                    context.event(),
                    assignedTo,
                    actorId,
                    "SERVICE_TASK_ASSIGNED",
                    "Service task assigned to you",
                    saved.getTitle(),
                    EventCollaborationService.SERVICE_TASK,
                    saved.getId());
        }
        return toWorkspace(context);
    }

    private void requireEventTeamUser(UUID eventId, UUID userId) {
        if (userId == null) {
            return;
        }
        teamMemberPort.findTeamMemberByUserIdAndEventId(userId, eventId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Task assignee must be a member of the event team."));
    }

    private String buildTaskUpdateSummary(
            ServiceTask task,
            String previousStatus,
            LocalDate previousDueDate) {
        if (!task.getStatus().equals(previousStatus)) {
            return task.getTitle() + " is now " + task.getStatus().replace('_', ' ').toLowerCase();
        }
        if (previousDueDate == null && task.getDueDate() != null) {
            return "Due date set for " + task.getTitle();
        }
        if (previousDueDate != null && task.getDueDate() == null) {
            return "Due date cleared for " + task.getTitle();
        }
        if (previousDueDate != null && !previousDueDate.equals(task.getDueDate())) {
            return "Due date updated for " + task.getTitle();
        }
        return "Task details updated for " + task.getTitle();
    }

    private void synchronizeOwnerWork(ServiceContext context, UUID actorId) {
        UUID assignedUserId = context.owner() == null ? null : context.owner().getUserId();
        collaborationService.synchronizeWorkItem(
                new EventCollaborationService.WorkItemProjection(
                        context.event().getOrganizationId(),
                        context.event().getId(),
                        EventCollaborationService.SERVICE_REQUIREMENT,
                        context.service().getId(),
                        null,
                        null,
                        "SERVICE",
                        "COORDINATION",
                        context.service().getServiceName(),
                        context.service().getDescription(),
                        assignedUserId == null ? "UNASSIGNED" : "ACTIVE",
                        context.service().getPriority().name(),
                        assignedUserId,
                        actorId,
                        null,
                        null));
    }

    private void synchronizeTaskWork(
            ServiceContext context,
            ServiceTask task,
            UUID actorId) {
        collaborationService.synchronizeWorkItem(
                new EventCollaborationService.WorkItemProjection(
                        context.event().getOrganizationId(),
                        context.event().getId(),
                        EventCollaborationService.SERVICE_TASK,
                        task.getId(),
                        EventCollaborationService.SERVICE_REQUIREMENT,
                        context.service().getId(),
                        "SERVICE_TASK",
                        "COORDINATION",
                        task.getTitle(),
                        task.getDescription(),
                        task.getStatus(),
                        task.getPriority(),
                        task.getAssignedTo(),
                        actorId,
                        task.getDueDate(),
                        "COMPLETED".equals(task.getStatus()) ? Instant.now() : null));
    }

    private Workspace toWorkspace(ServiceContext context) {
        List<ServiceTask> tasks = taskPort.findTasksByServiceRequirementId(context.service().getId());
        List<ProposalRecord> proposals = proposalPort
                .findByServiceRequirementIdOrderByCreatedAtDesc(context.service().getId())
                .stream()
                .map(proposal -> new ProposalRecord(
                        proposal,
                        providerName(context.event().getOrganizationId(), proposal.getProviderId())))
                .toList();
        List<AssignmentRecord> assignments = assignmentPort
                .findByServiceRequirementIdOrderByAssignedAtDesc(context.service().getId())
                .stream()
                .map(assignment -> new AssignmentRecord(
                        assignment,
                        providerName(context.event().getOrganizationId(), assignment.getProviderId())))
                .toList();
        List<InvitationRecord> invitations = invitationPort
                .findByServiceRequirementIdOrderBySentAtDesc(context.service().getId())
                .stream()
                .map(invitation -> new InvitationRecord(
                        invitation,
                        providerName(context.event().getOrganizationId(), invitation.getProviderId())))
                .toList();
        List<ActivityEntry> vendorActivity = recentVendorActivity(
                context,
                proposals,
                assignments,
                invitations);
        long completed = tasks.stream().filter(task -> "COMPLETED".equals(task.getStatus())).count();
        return new Workspace(
                context.service(),
                context.owner(),
                tasks,
                tasks.isEmpty() ? 0 : Math.round((float) completed * 100 / tasks.size()),
                proposals,
                assignments,
                invitations,
                vendorActivity);
    }

    private List<ActivityEntry> recentVendorActivity(
            ServiceContext context,
            List<ProposalRecord> proposals,
            List<AssignmentRecord> assignments,
            List<InvitationRecord> invitations) {
        Set<UUID> proposalIds = proposals.stream()
                .map(record -> record.proposal().getId())
                .collect(HashSet::new, Set::add, Set::addAll);
        Set<UUID> assignmentIds = assignments.stream()
                .map(record -> record.assignment().getId())
                .collect(HashSet::new, Set::add, Set::addAll);
        Set<UUID> invitationIds = invitations.stream()
                .map(record -> record.invitation().getId())
                .collect(HashSet::new, Set::add, Set::addAll);

        return activityEntryPort
                .findTop100ByOrganizationIdAndEventIdOrderByCreatedAtDesc(
                        context.event().getOrganizationId(),
                        context.event().getId())
                .stream()
                .filter(entry -> isVendorActivity(
                        entry,
                        proposalIds,
                        assignmentIds,
                        invitationIds))
                .limit(8)
                .toList();
    }

    private boolean isVendorActivity(
            ActivityEntry entry,
            Set<UUID> proposalIds,
            Set<UUID> assignmentIds,
            Set<UUID> invitationIds) {
        return switch (entry.getEntityType()) {
            case EventCollaborationService.PROPOSAL ->
                proposalIds.contains(entry.getEntityId());
            case EventCollaborationService.PROVIDER_ASSIGNMENT ->
                assignmentIds.contains(entry.getEntityId());
            case EventCollaborationService.PROVIDER_INVITATION ->
                invitationIds.contains(entry.getEntityId());
            default -> false;
        };
    }

    private String providerName(UUID organizationId, UUID providerId) {
        return providerCatalogPort.findProviderByIdAndOrganizationId(providerId, organizationId)
                .map(Provider::getName)
                .orElse(providerId.toString());
    }

    private ServiceContext requireContext(
            UUID organizationId,
            UUID eventId,
            UUID serviceId) {
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException("Service requirement not found."));
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(service.getPlanId())
                .orElseThrow(() -> new IllegalArgumentException("Event plan not found."));
        if (!eventId.equals(plan.getEventId())) {
            throw new IllegalArgumentException("Service does not belong to this event.");
        }
        Event event = eventPort.findEventById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Event not found."));
        if (!organizationId.equals(event.getOrganizationId())) {
            throw new IllegalArgumentException("Event does not belong to this organization.");
        }
        EventTeamMember owner = service.getAssignedTeamMemberId() == null
                ? null
                : teamMemberPort
                        .findTeamMemberByIdAndEventId(service.getAssignedTeamMemberId(), eventId)
                        .orElse(null);
        return new ServiceContext(event, plan, service, owner);
    }

    private record ServiceContext(
            Event event,
            CorporateEventPlan plan,
            ServiceRequirement service,
            EventTeamMember owner) {
    }

    public record Workspace(
            ServiceRequirement service,
            EventTeamMember owner,
            List<ServiceTask> tasks,
            int taskProgressPercent,
            List<ProposalRecord> proposals,
            List<AssignmentRecord> assignments,
            List<InvitationRecord> invitations,
            List<ActivityEntry> vendorActivity) {
    }

    public record ProposalRecord(Proposal proposal, String providerName) {
    }

    public record AssignmentRecord(ProviderAssignment assignment, String providerName) {
    }

    public record InvitationRecord(ProviderInvitation invitation, String providerName) {
    }
}
