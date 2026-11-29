package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ApprovalService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BigIdeaReviewTokenPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClientPortalService {

    private final ExternalPortalAccessService portalAccessService;
    private final ApprovalService approvalService;
    private final EventCollaborationPort eventPort;
    private final CorporateEventPlanPort planPort;
    private final BigIdeaReviewTokenPort reviewTokenPort;
    private final EventCollaborationService collaborationService;
    private final ApplicationTime applicationTime;

    private static final String BRIEF_UNDERSTANDING = "BRIEF_UNDERSTANDING";
    private static final String BIG_IDEA = "BIG_IDEA";

    public record ClientPortalApproval(
        UUID id,
        String title,
        String description,
        String status,
        String recipientName,
        java.time.LocalDate dueDate,
        java.time.Instant expiresAt,
        java.time.Instant sentAt,
        java.time.Instant decidedAt,
        String decision,
        String decisionComment,
        String snapshotJson,
        boolean expired,
        org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType subjectType,
        String yourDecision,
        java.time.Instant yourDecidedAt,
        String yourComment
    ) {}

    public record ClientPortalView(
        UUID accessId,
        String accessStatus,
        String stakeholderName,
        String stakeholderEmail,
        UUID eventId,
        String eventName,
        List<ClientPortalApproval> approvals,
        List<ClientPortalReviewTask> reviews
    ) {}

    public record ClientPortalReviewTask(
        String reviewType,
        String reviewToken,
        String title,
        String status,
        String clientComment,
        Instant expiresAt,
        boolean expired
    ) {}

    @Transactional
    public ClientPortalView getPortal(String token) {
        boolean firstActivation = portalAccessService
            .loadByToken(token, PortalAudience.CLIENT)
            .getActivatedAt() == null;
        ExternalPortalAccess access = portalAccessService.activate(token, PortalAudience.CLIENT);
        if (firstActivation) {
            notifyPortalActivated(access);
        }
        String eventName = eventPort.findEventById(access.getEventId())
            .map(event -> event.getName())
            .orElse("Event");
        List<ClientPortalApproval> approvals = approvalService
            .listByRecipientContact(access.getClientContactId())
            .stream()
            .map(approval -> toPortalApproval(approval, access.getClientContactId()))
            .toList();
        List<ClientPortalReviewTask> reviews = reviewTasksFor(access);
        return new ClientPortalView(
            access.getId(),
            access.getAccessStatus().name(),
            access.getDisplayName(),
            access.getEmail(),
            access.getEventId(),
            eventName,
            approvals,
            reviews
        );
    }

    @Transactional
    public void decideApproval(
        String token,
        UUID approvalId,
        String decision,
        String comment
    ) {
        ExternalPortalAccess access = portalAccessService.touch(token, PortalAudience.CLIENT);
        approvalService.recordDecisionForRecipient(
            approvalId,
            access.getClientContactId(),
            decision,
            comment
        );
    }

    private void notifyPortalActivated(ExternalPortalAccess access) {
        eventPort.findEventById(access.getEventId()).ifPresent(event ->
            notifyPlannerOfActivation(event, access));
    }

    private void notifyPlannerOfActivation(Event event, ExternalPortalAccess access) {
        UUID plannerId = event.getLeadPlannerId() != null
            ? event.getLeadPlannerId()
            : event.getCreatedBy();
        collaborationService.notifyUser(
            event,
            plannerId,
            null,
            "CLIENT_PORTAL_ACTIVATED",
            "Client portal opened",
            (access.getDisplayName() != null ? access.getDisplayName() : "A client")
                + " opened the client portal.",
            "CLIENT_PORTAL_ACCESS",
            access.getId()
        );
    }

    private ClientPortalApproval toPortalApproval(Approval approval, UUID contactId) {
        var yours = approvalService.recipientsOf(approval.getId()).stream()
            .filter(r -> r.getContactId().equals(contactId))
            .findFirst();
        return new ClientPortalApproval(
            approval.getId(),
            approval.getTitle(),
            approval.getDescription(),
            approval.getStatus().name(),
            approval.getRecipientName(),
            approval.getDueDate(),
            approval.getExpiresAt(),
            approval.getSentAt(),
            approval.getDecidedAt(),
            approval.getDecision(),
            approval.getDecisionComment(),
            approval.getSnapshotJson(),
            approval.isExpired(applicationTime.now()),
            approval.getSubjectType(),
            yours.map(r -> r.getDecision()).orElse(null),
            yours.map(r -> r.getDecidedAt()).orElse(null),
            yours.map(r -> r.getDecisionComment()).orElse(null)
        );
    }

    private List<ClientPortalReviewTask> reviewTasksFor(ExternalPortalAccess access) {
        if (access.getEmail() == null || access.getEmail().isBlank()) {
            return List.of();
        }
        UUID planId = planPort.findFirstByEventIdOrderByCreatedAtDesc(access.getEventId())
            .map(plan -> plan.getId())
            .orElse(null);
        if (planId == null) {
            return List.of();
        }

        List<ClientPortalReviewTask> tasks = new ArrayList<>();
        latestReview(planId, access.getEmail(), BRIEF_UNDERSTANDING)
            .map(token -> toReviewTask(token, "Understanding of the Brief"))
            .ifPresent(tasks::add);
        latestReview(planId, access.getEmail(), BIG_IDEA)
            .map(token -> toReviewTask(token, "Big Idea Blueprint"))
            .ifPresent(tasks::add);
        return tasks;
    }

    private Optional<BigIdeaReviewToken> latestReview(UUID planId, String email, String reviewType) {
        Optional<BigIdeaReviewToken> recipientReview = reviewTokenPort
            .findByPlanIdAndReviewTypeAndClientEmailIgnoreCaseOrderByCreatedAtDesc(
                planId,
                reviewType,
                email
            )
            .stream()
            .findFirst();
        if (!BIG_IDEA.equals(reviewType)) return recipientReview;
        return recipientReview.filter(token -> reviewTokenPort
            .findTopByPlanIdAndReviewTypeOrderByCreatedAtDesc(planId, BIG_IDEA)
            .map(latest -> latest.getBatchId().equals(token.getBatchId()))
            .orElse(false));
    }

    private ClientPortalReviewTask toReviewTask(BigIdeaReviewToken token, String title) {
        return new ClientPortalReviewTask(
            token.getReviewType(),
            token.getToken(),
            title,
            token.getStatus(),
            token.getClientComment(),
            token.getExpiresAt(),
            token.isExpired(applicationTime.now())
        );
    }
}
