package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.ServiceCoordinationService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ServiceCoordinationWorkspaceResponse(
    UUID serviceId,
    UUID planId,
    String serviceName,
    String category,
    String lifecycleStatus,
    String priority,
    UUID assignedTeamMemberId,
    Owner owner,
    String workspaceBriefJson,
    int taskProgressPercent,
    List<Task> tasks,
    List<VendorProposal> proposals,
    List<VendorAssignment> assignments,
    List<VendorInvitation> invitations,
    List<VendorActivity> vendorActivity
) {
    public static ServiceCoordinationWorkspaceResponse from(
        ServiceCoordinationService.Workspace workspace
    ) {
        ServiceRequirement service = workspace.service();
        return new ServiceCoordinationWorkspaceResponse(
            service.getId(),
            service.getPlanId(),
            service.getServiceName(),
            service.getCategory(),
            service.getLifecycleStatus().name(),
            service.getPriority().name(),
            service.getAssignedTeamMemberId(),
            Owner.from(workspace.owner()),
            service.getWorkspaceBriefJson(),
            workspace.taskProgressPercent(),
            workspace.tasks().stream().map(Task::from).toList(),
            workspace.proposals().stream().map(VendorProposal::from).toList(),
            workspace.assignments().stream().map(VendorAssignment::from).toList(),
            workspace.invitations().stream().map(VendorInvitation::from).toList(),
            workspace.vendorActivity().stream().map(VendorActivity::from).toList()
        );
    }

    public record Owner(UUID teamMemberId, UUID userId, String name, String role) {
        private static Owner from(EventTeamMember member) {
            return member == null
                ? null
                : new Owner(member.getId(), member.getUserId(), member.getName(), member.getRole());
        }
    }

    public record Task(
        UUID id,
        String title,
        String description,
        String status,
        String priority,
        UUID assignedTo,
        LocalDate dueDate,
        String blockedReason,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt
    ) {
        private static Task from(ServiceTask task) {
            return new Task(
                task.getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getPriority(),
                task.getAssignedTo(),
                task.getDueDate(),
                task.getBlockedReason(),
                task.getSortOrder(),
                task.getCreatedAt(),
                task.getUpdatedAt()
            );
        }
    }

    public record VendorProposal(
        UUID id,
        UUID providerId,
        String providerName,
        UUID offeringId,
        UUID invitationId,
        String title,
        String proposedScope,
        java.math.BigDecimal proposedAmount,
        String currency,
        LocalDate validUntil,
        String status,
        Instant submittedAt,
        Instant reviewedAt,
        String reviewNotes,
        Instant createdAt,
        Instant updatedAt
    ) {
        private static VendorProposal from(ServiceCoordinationService.ProposalRecord record) {
            Proposal proposal = record.proposal();
            return new VendorProposal(
                proposal.getId(),
                proposal.getProviderId(),
                record.providerName(),
                proposal.getOfferingId(),
                proposal.getInvitationId(),
                proposal.getTitle(),
                proposal.getProposedScope(),
                proposal.getProposedAmount(),
                proposal.getCurrency(),
                proposal.getValidUntil(),
                proposal.getStatus().name(),
                proposal.getSubmittedAt(),
                proposal.getReviewedAt(),
                proposal.getReviewNotes(),
                proposal.getCreatedAt(),
                proposal.getUpdatedAt()
            );
        }
    }

    public record VendorAssignment(
        UUID id,
        UUID providerId,
        String providerName,
        UUID offeringId,
        String status,
        String agreedScope,
        java.math.BigDecimal agreedCost,
        String contractReference,
        LocalDate startDate,
        LocalDate endDate,
        UUID invitationId,
        UUID assignedBy,
        Instant assignedAt,
        Instant createdAt,
        Instant updatedAt
    ) {
        private static VendorAssignment from(ServiceCoordinationService.AssignmentRecord record) {
            ProviderAssignment assignment = record.assignment();
            return new VendorAssignment(
                assignment.getId(),
                assignment.getProviderId(),
                record.providerName(),
                assignment.getOfferingId(),
                assignment.getStatus(),
                assignment.getAgreedScope(),
                assignment.getAgreedCost(),
                assignment.getContractReference(),
                assignment.getStartDate(),
                assignment.getEndDate(),
                assignment.getInvitationId(),
                assignment.getAssignedBy(),
                assignment.getAssignedAt(),
                assignment.getCreatedAt(),
                assignment.getUpdatedAt()
            );
        }
    }

    public record VendorInvitation(
        UUID id,
        UUID providerId,
        String providerName,
        String status,
        String channel,
        String phoneSnapshot,
        Instant sentAt,
        Instant respondedAt,
        Instant expiresAt
    ) {
        private static VendorInvitation from(ServiceCoordinationService.InvitationRecord record) {
            ProviderInvitation invitation = record.invitation();
            return new VendorInvitation(
                invitation.getId(),
                invitation.getProviderId(),
                record.providerName(),
                invitation.getStatus().name(),
                invitation.getChannel().name(),
                invitation.getPhoneSnapshot(),
                invitation.getSentAt(),
                invitation.getRespondedAt(),
                invitation.getExpiresAt()
            );
        }
    }

    public record VendorActivity(
        UUID id,
        String activityType,
        String entityType,
        UUID entityId,
        UUID actorId,
        String summary,
        String detailsJson,
        Instant createdAt
    ) {
        private static VendorActivity from(ActivityEntry activity) {
            return new VendorActivity(
                activity.getId(),
                activity.getActivityType(),
                activity.getEntityType(),
                activity.getEntityId(),
                activity.getActorId(),
                activity.getSummary(),
                activity.getDetailsJson(),
                activity.getCreatedAt()
            );
        }
    }
}
