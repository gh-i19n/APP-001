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
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;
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
    /** Planner-created work with no owning source record; spans all stages. */
    public static final String AD_HOC = "AD_HOC";

    private static final Set<String> WORK_ITEM_STATUSES =
        Set.of("OPEN", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED");
    private static final Set<String> WORK_ITEM_PRIORITIES =
        Set.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
    private static final Set<String> WORK_ITEM_STAGES =
        Set.of("CONCEPT", "COORDINATION", "CONTROL", "CULMINATION", "CLOSEOUT");

    private final ConversationPort conversationPort;
    private final WorkItemPort workItemPort;
    private final WorkCommentPort commentPort;
    private final ActivityEntryPort activityPort;
    private final UserNotificationPort notificationPort;
    private final org.springframework.context.ApplicationEventPublisher eventPublisher;

    /**
     * Work assigned to the user, plus ad-hoc items the user reported —
     * otherwise an item created unassigned would be visible to no one.
     */
    @Transactional(readOnly = true)
    public List<WorkItem> listMyWork(UUID organizationId, UUID eventId, UUID userId) {
        return mergeAssignedAndReported(
            workItemPort.findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId,
                eventId,
                userId
            ),
            workItemPort.findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
                organizationId,
                eventId,
                AD_HOC,
                userId
            )
        ).stream().filter(item -> !"CANCELLED".equals(item.getStatus())).toList();
    }

    /**
     * Same assigned-to-me + reported-by-me-for-AD_HOC union as
     * {@link #listMyWork}, unscoped to one event — backs the portfolio-level
     * "your open items" view across every event in the organization.
     */
    @Transactional(readOnly = true)
    public List<WorkItem> listMyWorkAcrossOrg(UUID organizationId, UUID userId) {
        return mergeAssignedAndReported(
            workItemPort.findByOrganizationIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId,
                userId
            ),
            workItemPort.findByOrganizationIdAndContextTypeAndReportedBy(
                organizationId,
                AD_HOC,
                userId
            )
        ).stream().filter(item -> !"CANCELLED".equals(item.getStatus())).toList();
    }

    /** Finds work items belonging directly to a package or other parent record. */
    @Transactional(readOnly = true)
    public List<WorkItem> findWorkItemsByParent(
        UUID organizationId,
        UUID eventId,
        String parentContextType,
        UUID parentContextId
    ) {
        return workItemPort.findByOrganizationIdAndEventIdAndParentContextTypeAndParentContextId(
            organizationId, eventId, parentContextType, parentContextId);
    }

    /** Saves a lifecycle update while keeping persistence behind the collaboration boundary. */
    @Transactional
    public WorkItem saveWorkItem(WorkItem workItem) {
        return workItemPort.saveWorkItem(workItem);
    }

    private List<WorkItem> mergeAssignedAndReported(
        List<WorkItem> assigned,
        List<WorkItem> reported
    ) {
        var byId = new LinkedHashMap<UUID, WorkItem>();
        assigned.forEach(item -> byId.put(item.getId(), item));
        reported.forEach(item -> byId.putIfAbsent(item.getId(), item));
        return byId.values().stream()
            .sorted(Comparator
                .comparing(WorkItem::getDueDate,
                    Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(WorkItem::getCreatedAt, Comparator.reverseOrder()))
            .toList();
    }

    /** Event-wide work list, optionally scoped to one lifecycle stage. */
    @Transactional(readOnly = true)
    public List<WorkItem> listWorkItems(UUID organizationId, UUID eventId, String stage) {
        String normalizedStage = stage == null || stage.isBlank()
            ? null
            : normalizeChoice(stage, WORK_ITEM_STAGES, null);
        if (normalizedStage == null) {
            return workItemPort
                .findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
                    organizationId, eventId);
        }
        return workItemPort
            .findByOrganizationIdAndEventIdAndStageOrderByDueDateAscCreatedAtDesc(
                organizationId, eventId, normalizedStage);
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
        notifyWorkItemParticipants(
            organizationId,
            eventId,
            contextType,
            contextId,
            authorId,
            body.trim()
        );
        return saved;
    }

    /**
     * Comments notify the people attached to the work: the item's assignee
     * and its reporter, never the comment author.
     */
    private void notifyWorkItemParticipants(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId,
        UUID authorId,
        String body
    ) {
        WorkItem workItem = workItemPort
            .findByOrganizationIdAndContextTypeAndContextId(
                organizationId,
                contextType,
                contextId
            )
            .orElse(null);
        if (workItem == null) return;

        String preview = body.length() > 200 ? body.substring(0, 200) + "…" : body;
        Set<UUID> recipients = new LinkedHashSet<>();
        if (workItem.getAssignedTo() != null) recipients.add(workItem.getAssignedTo());
        if (workItem.getReportedBy() != null) recipients.add(workItem.getReportedBy());
        recipients.remove(authorId);
        for (UUID recipientId : recipients) {
            createNotificationRaw(
                organizationId,
                eventId,
                recipientId,
                "COMMENT_ADDED",
                "New comment on \"" + workItem.getTitle() + "\"",
                preview,
                contextType,
                contextId
            );
        }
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

    /**
     * Creates planner-authored work with no owning source record — the
     * lifecycle-spanning half of the unified WorkItem model (a closeout
     * action or a run-of-show duty is the same kind of record as a planning
     * task).
     */
    @Transactional
    public WorkItem createWorkItem(
        Event event,
        UUID actorId,
        String title,
        String description,
        String stage,
        UUID assignedTo,
        java.time.LocalDate dueDate,
        String priority
    ) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("A work item title is required.");
        }
        String normalizedStage = normalizeChoice(stage, WORK_ITEM_STAGES, "COORDINATION");
        String normalizedPriority = normalizeChoice(priority, WORK_ITEM_PRIORITIES, "MEDIUM");

        UUID contextId = UUID.randomUUID();
        Conversation conversation = ensureConversation(
            event.getOrganizationId(),
            event.getId(),
            AD_HOC,
            contextId
        );

        WorkItem workItem = new WorkItem();
        workItem.setOrganizationId(event.getOrganizationId());
        workItem.setEventId(event.getId());
        workItem.setConversationId(conversation.getId());
        workItem.setContextType(AD_HOC);
        workItem.setContextId(contextId);
        workItem.setItemType("TASK");
        workItem.setTitle(title.trim());
        workItem.setDescription(description != null && !description.isBlank()
            ? description.trim()
            : null);
        workItem.setStage(normalizedStage);
        workItem.setStatus("OPEN");
        workItem.setPriority(normalizedPriority);
        workItem.setAssignedTo(assignedTo);
        workItem.setReportedBy(actorId);
        workItem.setDueDate(dueDate);
        WorkItem saved = workItemPort.saveWorkItem(workItem);

        recordActivity(
            event.getOrganizationId(),
            event.getId(),
            "WORK_ITEM_CREATED",
            AD_HOC,
            saved.getContextId(),
            actorId,
            "Work item created: " + saved.getTitle(),
            null
        );
        notifyUser(
            event,
            assignedTo,
            actorId,
            "WORK_ITEM_ASSIGNED",
            "Work assigned to you",
            saved.getTitle(),
            AD_HOC,
            saved.getContextId()
        );
        return saved;
    }

    /**
     * Updates planner-authored work. Synced projections (clarifications,
     * service tasks, …) are owned by their source records and must be edited
     * there — the next sync would overwrite direct edits.
     */
    @Transactional
    public WorkItem updateWorkItem(
        UUID organizationId,
        Event event,
        UUID actorId,
        UUID workItemId,
        Long expectedVersion,
        String title,
        String description,
        String stage,
        String status,
        UUID assignedTo,
        Boolean clearAssignedTo,
        java.time.LocalDate dueDate,
        Boolean clearDueDate,
        String priority
    ) {
        WorkItem workItem = workItemPort
            .findByIdAndOrganizationId(workItemId, organizationId)
            .orElseThrow(() -> new NoSuchElementException("Work item not found."));
        if (!workItem.getEventId().equals(event.getId())) {
            throw new IllegalArgumentException("Work item does not belong to this event.");
        }
        if (!AD_HOC.equals(workItem.getContextType())) {
            throw new IllegalArgumentException(
                "This work item is managed by its source record. Edit the clarification, service, or task it belongs to."
            );
        }
        if (expectedVersion != null && workItem.getVersion() != expectedVersion) {
            throw new OptimisticLockingFailureException(
                "This work item was just changed by someone else. Review the latest version and retry."
            );
        }

        UUID previousAssignee = workItem.getAssignedTo();
        if (title != null && !title.isBlank()) workItem.setTitle(title.trim());
        if (description != null) {
            workItem.setDescription(description.isBlank() ? null : description.trim());
        }
        if (stage != null) {
            workItem.setStage(normalizeChoice(stage, WORK_ITEM_STAGES, workItem.getStage()));
        }
        if (priority != null) {
            workItem.setPriority(
                normalizeChoice(priority, WORK_ITEM_PRIORITIES, workItem.getPriority()));
        }
        if (Boolean.TRUE.equals(clearAssignedTo)) {
            workItem.setAssignedTo(null);
        } else if (assignedTo != null) {
            workItem.setAssignedTo(assignedTo);
        }
        if (Boolean.TRUE.equals(clearDueDate)) {
            workItem.setDueDate(null);
        } else if (dueDate != null) {
            workItem.setDueDate(dueDate);
        }
        if (status != null) {
            String normalizedStatus =
                normalizeChoice(status, WORK_ITEM_STATUSES, workItem.getStatus());
            workItem.setStatus(normalizedStatus);
            workItem.setCompletedAt("DONE".equals(normalizedStatus) ? Instant.now() : null);
        }
        WorkItem saved = workItemPort.saveWorkItem(workItem);

        boolean completed = "DONE".equals(saved.getStatus());
        recordActivity(
            organizationId,
            event.getId(),
            completed ? "WORK_ITEM_COMPLETED" : "WORK_ITEM_UPDATED",
            AD_HOC,
            saved.getContextId(),
            actorId,
            (completed ? "Work item completed: " : "Work item updated: ") + saved.getTitle(),
            null
        );
        if (saved.getAssignedTo() != null
            && !saved.getAssignedTo().equals(previousAssignee)) {
            notifyUser(
                event,
                saved.getAssignedTo(),
                actorId,
                "WORK_ITEM_ASSIGNED",
                "Work assigned to you",
                saved.getTitle(),
                AD_HOC,
                saved.getContextId()
            );
        }
        if (completed) {
            notifyUser(
                event,
                saved.getReportedBy(),
                actorId,
                "WORK_ITEM_COMPLETED",
                "Work item completed",
                saved.getTitle(),
                AD_HOC,
                saved.getContextId()
            );
        }
        return saved;
    }

    private String normalizeChoice(String value, Set<String> allowed, String fallback) {
        if (value == null || value.isBlank()) return fallback;
        String normalized = value.trim().toUpperCase();
        return allowed.contains(normalized) ? normalized : fallback;
    }

    private static String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) return value;
        return value.substring(0, maxLength - 1) + "…";
    }

    /**
     * Creates or refreshes a collaboration projection by stable context
     * identity, preserving one WorkItem model across lifecycle stages.
     */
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
        workItem.setParentContextKey(projection.parentContextKey());
        workItem.setItemType(projection.itemType());
        workItem.setSourceType(projection.sourceType());
        workItem.setSuggestedOwnerRole(projection.suggestedOwnerRole());
        workItem.setTitle(projection.title());
        workItem.setDescription(projection.description());
        workItem.setStage(projection.stage());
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

    @Transactional(readOnly = true)
    public List<UserNotification> listNotifications(UUID organizationId, UUID userId) {
        return notificationPort
            .findTop100ByOrganizationIdAndRecipientIdOrderByCreatedAtDesc(
                organizationId,
                userId
            );
    }

    @Transactional
    public int markAllNotificationsRead(UUID organizationId, UUID eventId, UUID userId) {
        List<UserNotification> unread = notificationPort
            .findByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
                organizationId,
                eventId,
                userId
            );
        Instant now = Instant.now();
        for (UserNotification notification : unread) {
            notification.setReadAt(now);
            notificationPort.saveNotification(notification);
        }
        return unread.size();
    }

    @Transactional
    public int markAllNotificationsRead(UUID organizationId, UUID userId) {
        List<UserNotification> unread = notificationPort
            .findByOrganizationIdAndRecipientIdAndReadAtIsNull(organizationId, userId);
        Instant now = Instant.now();
        for (UserNotification notification : unread) {
            notification.setReadAt(now);
            notificationPort.saveNotification(notification);
        }
        return unread.size();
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
            .orElseThrow(() -> new NoSuchElementException("Notification not found."));
        if (!notification.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Notification does not belong to this event.");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
        }
        return notificationPort.saveNotification(notification);
    }

    @Transactional
    public UserNotification markNotificationRead(
        UUID organizationId,
        UUID userId,
        UUID notificationId
    ) {
        UserNotification notification = notificationPort
            .findByIdAndOrganizationIdAndRecipientId(notificationId, organizationId, userId)
            .orElseThrow(() -> new NoSuchElementException("Notification not found."));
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
        workItem.setStage("CONCEPT");
        // WorkItem.title is a short display label (VARCHAR(500)), unlike
        // PlanningIssue.question (TEXT, unlimited) — a conflict over a long
        // free-text field (e.g. description) embeds the full value twice in
        // the generated question and can exceed 500 characters. Truncate
        // defensively so a long question can never fail this insert; the full
        // text remains intact on the issue itself and in the UOB contradiction.
        workItem.setTitle(truncate(issue.getQuestion(), 500));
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
        // Nudge every connected subscriber of this event (post-commit).
        eventPublisher.publishEvent(RealtimeSignal.activity(eventId));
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
        createNotificationRaw(
            event.getOrganizationId(),
            event.getId(),
            recipientId,
            type,
            title,
            body,
            entityType,
            entityId
        );
    }

    private void createNotificationRaw(
        UUID organizationId,
        UUID eventId,
        UUID recipientId,
        String type,
        String title,
        String body,
        String entityType,
        UUID entityId
    ) {
        UserNotification notification = new UserNotification();
        notification.setOrganizationId(organizationId);
        notification.setEventId(eventId);
        notification.setRecipientId(recipientId);
        notification.setNotificationType(type);
        notification.setTitle(title);
        notification.setBody(body);
        notification.setEntityType(entityType);
        notification.setEntityId(entityId);
        notificationPort.saveNotification(notification);
        eventPublisher.publishEvent(RealtimeSignal.notification(eventId, recipientId));
    }

    public record WorkItemProjection(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId,
        String parentContextType,
        UUID parentContextId,
        /**
         * Names the parent when it is a fixed heading with no row of its own —
         * a task's owning capability. Mutually exclusive with
         * {@code parentContextId} in practice: a parent is either a row or a
         * constant, never both.
         */
        String parentContextKey,
        String itemType,
        String stage,
        String title,
        String description,
        String status,
        String priority,
        UUID assignedTo,
        UUID reportedBy,
        java.time.LocalDate dueDate,
        Instant completedAt,
        String sourceType,
        String suggestedOwnerRole
    ) {
        /** Projection whose parent is a fixed heading (a capability) rather than a row. */
        public WorkItemProjection(
            UUID organizationId,
            UUID eventId,
            String contextType,
            UUID contextId,
            String parentContextType,
            String parentContextKey,
            String itemType,
            String stage,
            String title,
            String description,
            String status,
            String priority,
            UUID assignedTo,
            UUID reportedBy,
            java.time.LocalDate dueDate,
            Instant completedAt,
            String sourceType,
            String suggestedOwnerRole
        ) {
            this(
                organizationId, eventId, contextType, contextId,
                parentContextType, null, parentContextKey, itemType, stage,
                title, description, status, priority, assignedTo, reportedBy,
                dueDate, completedAt, sourceType, suggestedOwnerRole
            );
        }

        /**
         * Keeps existing collaboration projections source-compatible; only
         * generated responsibilities need provenance and a suggested role.
         */
        public WorkItemProjection(
            UUID organizationId,
            UUID eventId,
            String contextType,
            UUID contextId,
            String parentContextType,
            UUID parentContextId,
            String itemType,
            String stage,
            String title,
            String description,
            String status,
            String priority,
            UUID assignedTo,
            UUID reportedBy,
            java.time.LocalDate dueDate,
            Instant completedAt
        ) {
            this(
                organizationId, eventId, contextType, contextId,
                parentContextType, parentContextId, null, itemType, stage,
                title, description, status, priority, assignedTo, reportedBy,
                dueDate, completedAt, null, null
            );
        }
    }
}
