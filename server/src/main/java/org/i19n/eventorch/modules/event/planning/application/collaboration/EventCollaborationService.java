package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventCollaborationService {

    public static final String PLANNING_ISSUE = "PLANNING_ISSUE";
    public static final String SERVICE_REQUIREMENT = "SERVICE_REQUIREMENT";
    public static final String SERVICE_TASK = "SERVICE_TASK";
    public static final String PROPOSAL = "PROPOSAL";
    public static final String PROVIDER_ASSIGNMENT = "PROVIDER_ASSIGNMENT";
    public static final String PROVIDER_INVITATION = "PROVIDER_INVITATION";
    public static final String EVENT_BUDGET = "EVENT_BUDGET";
    public static final String BUDGET_LINE = "BUDGET_LINE";
    public static final String FINANCIAL_RECORD = "FINANCIAL_RECORD";

    private final ConversationPort conversationPort;
    private final WorkItemPort workItemPort;
    private final WorkCommentPort commentPort;
    private final ActivityEntryPort activityPort;
    private final UserNotificationPort notificationPort;

    @Transactional(readOnly = true)
    public List<WorkItem> listMyWork(UUID organizationId, UUID eventId, UUID userId) {
        return workItemPort
            .findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId,
                eventId,
                userId
            );
    }

    @Transactional
    public List<WorkComment> listComments(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId
    ) {
        Conversation conversation = ensureConversation(
            organizationId,
            eventId,
            contextType,
            contextId
        );
        return commentPort.findByOrganizationIdAndConversationIdOrderByCreatedAtAsc(
            organizationId,
            conversation.getId()
        );
    }

    @Transactional
    public WorkComment addComment(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId,
        UUID authorId,
        String body
    ) {
        if (body == null || body.isBlank()) {
            throw new IllegalArgumentException("Comment body is required.");
        }
        Conversation conversation = ensureConversation(
            organizationId,
            eventId,
            contextType,
            contextId
        );

        WorkComment comment = new WorkComment();
        comment.setOrganizationId(organizationId);
        comment.setEventId(eventId);
        comment.setConversationId(conversation.getId());
        comment.setAuthorId(authorId);
        comment.setBody(body.trim());
        WorkComment saved = commentPort.saveComment(comment);
        recordActivity(
            organizationId,
            eventId,
            "COMMENT_ADDED",
            contextType,
            contextId,
            authorId,
            "Comment added",
            null
        );
        return saved;
    }

    @Transactional
    public Conversation ensureConversation(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId
    ) {
        return conversationPort
            .findByOrganizationIdAndContextTypeAndContextId(
                organizationId,
                contextType,
                contextId
            )
            .map(conversation -> {
                if (!conversation.getEventId().equals(eventId)) {
                    throw new IllegalArgumentException(
                        "Conversation does not belong to this event."
                    );
                }
                return conversation;
            })
            .orElseGet(() -> {
                Conversation conversation = new Conversation();
                conversation.setOrganizationId(organizationId);
                conversation.setEventId(eventId);
                conversation.setContextType(contextType);
                conversation.setContextId(contextId);
                return conversationPort.saveConversation(conversation);
            });
    }

    @Transactional
    public WorkItem synchronizeWorkItem(WorkItemProjection projection) {
        Conversation conversation = ensureConversation(
            projection.organizationId(),
            projection.eventId(),
            projection.contextType(),
            projection.contextId()
        );
        WorkItem workItem = workItemPort
            .findByOrganizationIdAndContextTypeAndContextId(
                projection.organizationId(),
                projection.contextType(),
                projection.contextId()
            )
            .orElseGet(WorkItem::new);
        workItem.setOrganizationId(projection.organizationId());
        workItem.setEventId(projection.eventId());
        workItem.setConversationId(conversation.getId());
        workItem.setContextType(projection.contextType());
        workItem.setContextId(projection.contextId());
        workItem.setParentContextType(projection.parentContextType());
        workItem.setParentContextId(projection.parentContextId());
        workItem.setItemType(projection.itemType());
        workItem.setTitle(projection.title());
        workItem.setDescription(projection.description());
        workItem.setStatus(projection.status());
        workItem.setPriority(projection.priority());
        workItem.setAssignedTo(projection.assignedTo());
        workItem.setReportedBy(projection.reportedBy());
        workItem.setDueDate(projection.dueDate());
        workItem.setCompletedAt(projection.completedAt());
        return workItemPort.saveWorkItem(workItem);
    }

    @Transactional
    public void trackActivity(
        UUID organizationId,
        UUID eventId,
        String activityType,
        String entityType,
        UUID entityId,
        UUID actorId,
        String summary,
        String detailsJson
    ) {
        recordActivity(
            organizationId,
            eventId,
            activityType,
            entityType,
            entityId,
            actorId,
            summary,
            detailsJson
        );
    }

    @Transactional
    public void notifyUser(
        Event event,
        UUID recipientId,
        UUID actorId,
        String type,
        String title,
        String body,
        String entityType,
        UUID entityId
    ) {
        if (recipientId == null || recipientId.equals(actorId)) {
            return;
        }
        createNotification(event, recipientId, type, title, body, entityType, entityId);
    }

    @Transactional(readOnly = true)
    public List<ActivityEntry> listActivity(UUID organizationId, UUID eventId) {
        return activityPort.findTop100ByOrganizationIdAndEventIdOrderByCreatedAtDesc(
            organizationId,
            eventId
        );
    }

    @Transactional(readOnly = true)
    public List<UserNotification> listNotifications(
        UUID organizationId,
        UUID eventId,
        UUID userId
    ) {
        return notificationPort
            .findTop100ByOrganizationIdAndEventIdAndRecipientIdOrderByCreatedAtDesc(
            organizationId,
            eventId,
            userId
        );
    }

    @Transactional
    public UserNotification markNotificationRead(
        UUID organizationId,
        UUID eventId,
        UUID userId,
        UUID notificationId
    ) {
        UserNotification notification = notificationPort
            .findByIdAndOrganizationIdAndRecipientId(notificationId, organizationId, userId)
            .orElseThrow(() -> new IllegalArgumentException("Notification not found."));
        if (!notification.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Notification does not belong to this event.");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
        }
        return notificationPort.saveNotification(notification);
    }

    @Transactional
    public void synchronizePlanningIssue(
        PlanningIssue issue,
        Event event,
        UUID actorId,
        String activityType,
        String summary
    ) {
        Conversation conversation = conversationPort
            .findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(),
                PLANNING_ISSUE,
                issue.getId()
            )
            .orElseGet(() -> createConversation(issue, event));

        WorkItem workItem = workItemPort
            .findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(),
                PLANNING_ISSUE,
                issue.getId()
            )
            .orElseGet(WorkItem::new);
        workItem.setOrganizationId(event.getOrganizationId());
        workItem.setEventId(event.getId());
        workItem.setConversationId(conversation.getId());
        workItem.setContextType(PLANNING_ISSUE);
        workItem.setContextId(issue.getId());
        workItem.setParentContextType(null);
        workItem.setParentContextId(null);
        workItem.setItemType("CLARIFICATION");
        workItem.setTitle(issue.getQuestion());
        workItem.setDescription(issue.getReason());
        workItem.setStatus(issue.getStatus().name());
        workItem.setPriority(issue.getSeverity().name());
        workItem.setAssignedTo(issue.getAssignedTo());
        workItem.setReportedBy(issue.getAssignedBy());
        workItem.setDueDate(issue.getDueDate());
        workItem.setCompletedAt(issue.getResolvedAt());
        workItemPort.saveWorkItem(workItem);

        recordActivity(
            event.getOrganizationId(),
            event.getId(),
            activityType,
            PLANNING_ISSUE,
            issue.getId(),
            actorId,
            summary,
            null
        );
    }

    @Transactional
    public void notifyAssignment(PlanningIssue issue, Event event, UUID actorId) {
        if (issue.getAssignedTo() == null || issue.getAssignedTo().equals(actorId)) {
            return;
        }
        createNotification(
            event,
            issue.getAssignedTo(),
            "CLARIFICATION_ASSIGNED",
            "Clarification assigned to you",
            issue.getQuestion(),
            PLANNING_ISSUE,
            issue.getId()
        );
    }

    @Transactional
    public void notifyPlannerResolved(PlanningIssue issue, Event event, UUID actorId) {
        UUID plannerId = event.getLeadPlannerId() != null
            ? event.getLeadPlannerId()
            : event.getCreatedBy();
        if (plannerId == null || plannerId.equals(actorId)) {
            return;
        }
        createNotification(
            event,
            plannerId,
            "CLARIFICATION_RESOLVED",
            "Clarification resolved",
            issue.getQuestion(),
            PLANNING_ISSUE,
            issue.getId()
        );
    }

    private Conversation createConversation(PlanningIssue issue, Event event) {
        Conversation conversation = new Conversation();
        conversation.setOrganizationId(event.getOrganizationId());
        conversation.setEventId(event.getId());
        conversation.setContextType(PLANNING_ISSUE);
        conversation.setContextId(issue.getId());
        return conversationPort.saveConversation(conversation);
    }

    private void recordActivity(
        UUID organizationId,
        UUID eventId,
        String activityType,
        String entityType,
        UUID entityId,
        UUID actorId,
        String summary,
        String detailsJson
    ) {
        ActivityEntry entry = new ActivityEntry();
        entry.setOrganizationId(organizationId);
        entry.setEventId(eventId);
        entry.setActivityType(activityType);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setActorId(actorId);
        entry.setSummary(summary);
        entry.setDetailsJson(detailsJson);
        activityPort.saveActivity(entry);
    }

    private void createNotification(
        Event event,
        UUID recipientId,
        String type,
        String title,
        String body,
        String entityType,
        UUID entityId
    ) {
        UserNotification notification = new UserNotification();
        notification.setOrganizationId(event.getOrganizationId());
        notification.setEventId(event.getId());
        notification.setRecipientId(recipientId);
        notification.setNotificationType(type);
        notification.setTitle(title);
        notification.setBody(body);
        notification.setEntityType(entityType);
        notification.setEntityId(entityId);
        notificationPort.saveNotification(notification);
    }

    public record WorkItemProjection(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId,
        String parentContextType,
        UUID parentContextId,
        String itemType,
        String title,
        String description,
        String status,
        String priority,
        UUID assignedTo,
        UUID reportedBy,
        java.time.LocalDate dueDate,
        Instant completedAt
    ) {}
}
