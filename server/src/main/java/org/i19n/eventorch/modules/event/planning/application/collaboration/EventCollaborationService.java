package org.i19n.eventorch.modules.event.planning.application.collaboration;

import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.EventPermissions;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

@Service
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
    /** Package-owned Coordination work; the package remains its source record. */
    public static final String PACKAGE_TASK = "DELIVERY_PACKAGE_TASK";

    private static final Set<String> TASK_STATUSES =
        Set.of("OPEN", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED");
    private static final Set<String> TASK_PRIORITIES =
        Set.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
    private static final Set<String> TASK_STAGES =
        Set.of("CONCEPT", "COORDINATION", "CONTROL", "CULMINATION", "CLOSEOUT");

    private final ConversationPort conversationPort;
    private final TaskPort taskPort;
    private final WorkCommentPort commentPort;
    private final ActivityEntryPort activityPort;
    private final UserNotificationPort notificationPort;
    private final org.springframework.context.ApplicationEventPublisher eventPublisher;
    private final EventPermissions eventPermissions;
    private final CoordinationCommercialPort commercialPort;
    private final EventTeamMemberPort teamMemberPort;
    private final ApplicationTime applicationTime;

    /** Production constructor with the event authorization policy. */
    @Autowired
    public EventCollaborationService(
        ConversationPort conversationPort,
        TaskPort taskPort,
        WorkCommentPort commentPort,
        ActivityEntryPort activityPort,
        UserNotificationPort notificationPort,
        org.springframework.context.ApplicationEventPublisher eventPublisher,
        EventPermissions eventPermissions,
        CoordinationCommercialPort commercialPort,
        EventTeamMemberPort teamMemberPort,
        ApplicationTime applicationTime
    ) {
        this.conversationPort = conversationPort;
        this.taskPort = taskPort;
        this.commentPort = commentPort;
        this.activityPort = activityPort;
        this.notificationPort = notificationPort;
        this.eventPublisher = eventPublisher;
        this.eventPermissions = eventPermissions;
        this.commercialPort = commercialPort;
        this.teamMemberPort = teamMemberPort;
        this.applicationTime = applicationTime;
    }

    /**
     * Keeps lightweight unit tests and non-HTTP callers focused on collaboration
     * behavior; production wiring uses the full policy-aware constructor.
     */
    public EventCollaborationService(
        ConversationPort conversationPort,
        TaskPort taskPort,
        WorkCommentPort commentPort,
        ActivityEntryPort activityPort,
        UserNotificationPort notificationPort,
        org.springframework.context.ApplicationEventPublisher eventPublisher
    ) {
        this(
            conversationPort,
            taskPort,
            commentPort,
            activityPort,
            notificationPort,
            eventPublisher,
            null,
            null,
            null,
            ApplicationTime.systemUtc()
        );
    }

    /**
     * Work assigned to the user, plus ad-hoc items the user reported —
     * otherwise an item created unassigned would be visible to no one.
     */
    @Transactional(readOnly = true)
    public List<Task> listMyWork(UUID organizationId, UUID eventId, UUID userId) {
        var releasedPackages = new HashMap<PackageReference, Boolean>();
        var activeAssignments = new HashMap<UUID, Boolean>();
        return mergeAssignedAndReported(
            taskPort.findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId,
                eventId,
                userId
            ),
            taskPort.findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
                organizationId,
                eventId,
                AD_HOC,
                userId
            )
        ).stream()
            .filter(item -> !"CANCELLED".equals(item.getStatus()))
            .filter(item -> isReleasedWork(item, userId, releasedPackages, activeAssignments))
            .toList();
    }

    /**
     * Same assigned-to-me + reported-by-me-for-AD_HOC union as
     * {@link #listMyWork}, unscoped to one event — backs the portfolio-level
     * "your open items" view across every event in the organization.
     */
    @Transactional(readOnly = true)
    public List<Task> listMyWorkAcrossOrg(UUID organizationId, UUID userId) {
        var releasedPackages = new HashMap<PackageReference, Boolean>();
        var activeAssignments = new HashMap<UUID, Boolean>();
        return mergeAssignedAndReported(
            taskPort.findByOrganizationIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId,
                userId
            ),
            taskPort.findByOrganizationIdAndContextTypeAndReportedBy(
                organizationId,
                AD_HOC,
                userId
            )
        ).stream()
            .filter(item -> !"CANCELLED".equals(item.getStatus()))
            .filter(item -> isReleasedWork(item, userId, releasedPackages, activeAssignments))
            .toList();
    }

    /** My Work is execution work: draft package assignments stay in the plan. */
    private boolean isReleasedWork(
        Task task,
        UUID userId,
        Map<PackageReference, Boolean> releasedPackages,
        Map<UUID, Boolean> activeAssignments
    ) {
        if (!PACKAGE_TASK.equals(task.getContextType())) return true;
        if (commercialPort == null || teamMemberPort == null
            || task.getParentContextId() == null
            || task.getAssignedPackageMemberId() == null) return false;
        var reference = new PackageReference(task.getEventId(), task.getParentContextId());
        boolean released = releasedPackages.computeIfAbsent(reference, key -> commercialPort
            .findPackageByIdAndEventId(key.packageId(), key.eventId())
            .map(item -> item.getLifecycleStatus().releasesAssignedWork())
            .orElse(false));
        return released && activeAssignments.computeIfAbsent(
            task.getAssignedPackageMemberId(), memberId -> commercialPort
                .findActivePackageTeamMember(task.getParentContextId(), memberId)
                .filter(member -> member.getTeamMemberId() != null)
                .flatMap(member -> teamMemberPort.findTeamMemberByIdAndEventId(
                    member.getTeamMemberId(), task.getEventId()))
                .map(member -> userId.equals(member.getUserId()))
                .orElse(false));
    }

    private record PackageReference(UUID eventId, UUID packageId) {}

    /** Finds tasks belonging directly to a package or other parent record. */
    @Transactional(readOnly = true)
    public List<Task> findTasksByParent(
        UUID organizationId,
        UUID eventId,
        String parentContextType,
        UUID parentContextId
    ) {
        return taskPort.findByOrganizationIdAndEventIdAndParentContextTypeAndParentContextId(
            organizationId, eventId, parentContextType, parentContextId);
    }

    /** Saves a lifecycle update while keeping persistence behind the collaboration boundary. */
    @Transactional
    public Task saveTask(Task task) {
        return taskPort.saveTask(task);
    }

    private List<Task> mergeAssignedAndReported(
        List<Task> assigned,
        List<Task> reported
    ) {
        var byId = new LinkedHashMap<UUID, Task>();
        assigned.forEach(item -> byId.put(item.getId(), item));
        reported.forEach(item -> byId.putIfAbsent(item.getId(), item));
        return byId.values().stream()
            .sorted(Comparator
                .comparing(Task::getDueDate,
                    Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(Task::getCreatedAt, Comparator.reverseOrder()))
            .toList();
    }

    /** Event-wide work list, optionally scoped to one lifecycle stage. */
    @Transactional(readOnly = true)
    public List<Task> listTasks(UUID organizationId, UUID eventId, String stage) {
        String normalizedStage = stage == null || stage.isBlank()
            ? null
            : normalizeChoice(stage, TASK_STAGES, null);
        if (normalizedStage == null) {
            return taskPort
                .findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
                    organizationId, eventId);
        }
        return taskPort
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
        UUID packageId = conversation.getDeliveryPackageId();
        if (packageId != null && eventPermissions != null
            && !eventPermissions.canPackageAction(
                eventId.toString(), packageId, "POST_TO_FEED")) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Only participating package members can discuss this delivery work.");
        }
        if (packageId != null && commercialPort != null) {
            DeliveryPackageStatus packageStatus = commercialPort
                .findPackageByIdAndEventId(packageId, eventId)
                .map(item -> item.getLifecycleStatus())
                .orElseThrow(() -> new NoSuchElementException(
                    "Delivery package not found."));
            if (packageStatus == DeliveryPackageStatus.CANCELLED
                || packageStatus == DeliveryPackageStatus.CLOSED) {
                throw new IllegalStateException(
                    "This package is archived. Its discussion is read-only.");
            }
        }

        WorkComment comment = new WorkComment();
        comment.setOrganizationId(organizationId);
        comment.setEventId(eventId);
        comment.setDeliveryPackageId(packageId);
        comment.setConversationId(conversation.getId());
        comment.setAuthorId(authorId);
        comment.setBody(body.trim());
        WorkComment saved = commentPort.saveComment(comment);
        if (packageId != null) {
            trackPackageActivity(
                organizationId, eventId, packageId, "PACKAGE_COMMENT_ADDED",
                contextType, contextId, authorId, "Discussion update added", null);
        } else {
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
        }
        notifyTaskParticipants(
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
    private void notifyTaskParticipants(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID contextId,
        UUID authorId,
        String body
    ) {
        Task task = taskPort
            .findByOrganizationIdAndContextTypeAndContextId(
                organizationId,
                contextType,
                contextId
            )
            .orElse(null);
        if (task == null) return;

        String preview = body.length() > 200 ? body.substring(0, 200) + "…" : body;
        Set<UUID> recipients = new LinkedHashSet<>();
        if (task.getAssignedTo() != null) recipients.add(task.getAssignedTo());
        if (task.getReportedBy() != null) recipients.add(task.getReportedBy());
        recipients.remove(authorId);
        for (UUID recipientId : recipients) {
            createNotificationRaw(
                organizationId,
                eventId,
                recipientId,
                "COMMENT_ADDED",
                "New comment on \"" + task.getTitle() + "\"",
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
     * lifecycle-spanning half of the unified Task model (a closeout
     * action or a run-of-show duty is the same kind of record as a planning
     * task).
     */
    @Transactional
    public Task createTask(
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
            throw new IllegalArgumentException("A task title is required.");
        }
        String normalizedStage = normalizeChoice(stage, TASK_STAGES, "COORDINATION");
        String normalizedPriority = normalizeChoice(priority, TASK_PRIORITIES, "MEDIUM");

        UUID contextId = UUID.randomUUID();
        Conversation conversation = ensureConversation(
            event.getOrganizationId(),
            event.getId(),
            AD_HOC,
            contextId
        );

        Task task = new Task();
        task.setOrganizationId(event.getOrganizationId());
        task.setEventId(event.getId());
        task.setConversationId(conversation.getId());
        task.setContextType(AD_HOC);
        task.setContextId(contextId);
        task.setItemType("TASK");
        task.setTitle(title.trim());
        task.setDescription(description != null && !description.isBlank()
            ? description.trim()
            : null);
        task.setStage(normalizedStage);
        task.setStatus("OPEN");
        task.setPriority(normalizedPriority);
        task.setAssignedTo(assignedTo);
        task.setReportedBy(actorId);
        task.setDueDate(dueDate);
        Task saved = taskPort.saveTask(task);

        recordActivity(
            event.getOrganizationId(),
            event.getId(),
            "TASK_CREATED",
            AD_HOC,
            saved.getContextId(),
            actorId,
            "Task created: " + saved.getTitle(),
            null
        );
        notifyUser(
            event,
            assignedTo,
            actorId,
            "TASK_ASSIGNED",
            "Work assigned to you",
            saved.getTitle(),
            AD_HOC,
            saved.getContextId()
        );
        return saved;
    }

    /**
     * Updates editable collaboration work. Source projections remain protected
     * because their source record owns them, while package tasks are editable
     * here for the person doing the work: completion must flow back through the
     * same Task record that the package workspace and My Work both display.
     */
    @Transactional
    public Task updateTask(
        UUID organizationId,
        Event event,
        UUID actorId,
        UUID taskId,
        Long expectedVersion,
        String title,
        String description,
        String stage,
        String status,
        String blockedReason,
        UUID assignedTo,
        UUID assignedPackageMemberId,
        Boolean clearAssignedTo,
        java.time.LocalDate dueDate,
        Boolean clearDueDate,
        String priority
    ) {
        Task task = taskPort
            .findByIdAndOrganizationId(taskId, organizationId)
            .orElseThrow(() -> new NoSuchElementException("Task not found."));
        if (!task.getEventId().equals(event.getId())) {
            throw new IllegalArgumentException("Task does not belong to this event.");
        }
        if (!AD_HOC.equals(task.getContextType())
            && !PACKAGE_TASK.equals(task.getContextType())) {
            throw new IllegalArgumentException(
                "This task is managed by its source record. Edit the record it belongs to."
            );
        }
        if (expectedVersion != null && task.getVersion() != expectedVersion) {
            throw new OptimisticLockingFailureException(
                "This task was just changed by someone else. Review the latest version and retry."
            );
        }

        UUID previousAssignee = task.getAssignedTo();
        UUID previousPackageMember = task.getAssignedPackageMemberId();
        String previousStatus = task.getStatus();
        UUID nextAssignee = assignedTo;
        UUID nextPackageMember = assignedPackageMemberId;
        DeliveryPackage packageTask = null;
        if (PACKAGE_TASK.equals(task.getContextType())) {
            packageTask = ensurePackageTaskCanChange(event, task);
            if (Boolean.TRUE.equals(clearDueDate)) {
                throw new IllegalArgumentException(
                    "A package preparation task must keep a due date inside its package window.");
            }
            if (dueDate != null) {
                validatePackageTaskDueDate(event, task, dueDate);
            }
            if (!isPackageTaskReleased(task, event.getId())
                && eventPermissions != null
                && !eventPermissions.canEventAction(event.getId().toString(), "GOVERN_COORDINATION")
                && !eventPermissions.canPackageAction(event.getId().toString(),
                    task.getParentContextId(), "SUBMIT_PACKAGE_FOR_REVIEW")) {
                throw new org.springframework.security.access.AccessDeniedException(
                    "This task is planned. The Package Lead can prepare it until the package plan is approved."
                );
            }
            if (assignedTo != null && assignedPackageMemberId == null) {
                throw new IllegalArgumentException(
                    "Assign package work through an active package-team membership."
                );
            }
            if (assignedPackageMemberId != null) {
                ResolvedPackageTaskOwner owner = requireActivePackageTaskOwner(
                    event,
                    task,
                    assignedPackageMemberId
                );
                nextAssignee = owner.userId();
                nextPackageMember = owner.packageMemberId();
            }
        } else if (assignedPackageMemberId != null) {
            throw new IllegalArgumentException(
                "Only package tasks can reference package-team membership."
            );
        }
        boolean assignmentChanged = Boolean.TRUE.equals(clearAssignedTo)
            || (nextAssignee != null && !nextAssignee.equals(previousAssignee))
            || (nextPackageMember != null
                && !nextPackageMember.equals(previousPackageMember));
        boolean canReassign = eventPermissions != null && eventPermissions.canEventAction(
            event.getId().toString(), "MANAGE_ASSIGNED_DELIVERY");
        if (!canReassign && eventPermissions != null && PACKAGE_TASK.equals(task.getContextType())
            && task.getParentContextId() != null) {
            canReassign = eventPermissions.canPackageAction(
                event.getId().toString(),
                task.getParentContextId(),
                "MANAGE_ASSIGNED_PACKAGE");
        }
        if (assignmentChanged && !canReassign) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Only delivery authorities can reassign a task."
            );
        }
        boolean packagePlanChanged = PACKAGE_TASK.equals(task.getContextType())
            && (
                (title != null && !title.isBlank()
                    && !task.getTitle().equals(title.trim()))
                || (description != null && !java.util.Objects.equals(
                    task.getDescription(), description.isBlank() ? null : description.trim()))
                || (stage != null && !java.util.Objects.equals(task.getStage(),
                    normalizeChoice(stage, TASK_STAGES, task.getStage())))
                || (priority != null && !java.util.Objects.equals(task.getPriority(),
                    normalizeChoice(priority, TASK_PRIORITIES, task.getPriority())))
                || (Boolean.TRUE.equals(clearAssignedTo)
                    && (previousAssignee != null || previousPackageMember != null))
                || (nextAssignee != null && !nextAssignee.equals(previousAssignee))
                || (nextPackageMember != null
                    && !nextPackageMember.equals(previousPackageMember))
                || Boolean.TRUE.equals(clearDueDate)
                || (dueDate != null && !java.util.Objects.equals(task.getDueDate(), dueDate))
            );
        if (packagePlanChanged && packageTask != null) {
            DeliveryPackageStatus packageStatus = packageTask.getLifecycleStatus();
            if (packageStatus == DeliveryPackageStatus.READY
                || packageStatus == DeliveryPackageStatus.ACTIVE
                || packageStatus == DeliveryPackageStatus.DELIVERED
                || packageStatus == DeliveryPackageStatus.ACCEPTED) {
                throw new IllegalStateException(
                    "The approved plan is locked. Reopen the package before changing its planning data.");
            }
        }
        if (title != null && !title.isBlank()) task.setTitle(title.trim());
        if (description != null) {
            task.setDescription(description.isBlank() ? null : description.trim());
        }
        if (stage != null) {
            task.setStage(normalizeChoice(stage, TASK_STAGES, task.getStage()));
        }
        if (priority != null) {
            task.setPriority(
                normalizeChoice(priority, TASK_PRIORITIES, task.getPriority()));
        }
        if (Boolean.TRUE.equals(clearAssignedTo)) {
            task.setAssignedTo(null);
            task.setAssignedPackageMemberId(null);
        } else if (nextAssignee != null) {
            task.setAssignedTo(nextAssignee);
            task.setAssignedPackageMemberId(nextPackageMember);
        }
        if (Boolean.TRUE.equals(clearDueDate)) {
            task.setDueDate(null);
        } else if (dueDate != null) {
            task.setDueDate(dueDate);
        }
        if (status != null) {
            String normalizedStatus =
                normalizeChoice(status, TASK_STATUSES, task.getStatus());
            if ("BLOCKED".equals(normalizedStatus)
                && (blockedReason == null || blockedReason.isBlank())) {
                throw new IllegalArgumentException(
                    "A reason is required when a task is blocked."
                );
            }
            task.setStatus(normalizedStatus);
            task.setCompletedAt("DONE".equals(normalizedStatus) ? applicationTime.now() : null);
            task.setBlockedReason(
                "BLOCKED".equals(normalizedStatus) ? blockedReason.trim() : null
            );
        } else if ("BLOCKED".equals(task.getStatus())
            && blockedReason != null && !blockedReason.isBlank()) {
            task.setBlockedReason(blockedReason.trim());
        }
        Task saved = taskPort.saveTask(task);

        boolean completed = "DONE".equals(saved.getStatus());
        if (PACKAGE_TASK.equals(saved.getContextType())
            && saved.getParentContextId() != null) {
            trackPackageActivity(
                organizationId,
                event.getId(),
                saved.getParentContextId(),
                completed ? "TASK_COMPLETED" : "TASK_UPDATED",
                saved.getContextType(),
                saved.getContextId(),
                actorId,
                (completed ? "Task completed: " : "Task updated: ")
                    + saved.getTitle(),
                null
            );
        } else {
            recordActivity(
                organizationId,
                event.getId(),
                completed ? "TASK_COMPLETED" : "TASK_UPDATED",
                saved.getContextType(),
                saved.getContextId(),
                actorId,
                (completed ? "Task completed: " : "Task updated: ")
                    + saved.getTitle(),
                null
            );
        }
        if (saved.getAssignedTo() != null
            && !saved.getAssignedTo().equals(previousAssignee)
            && (!PACKAGE_TASK.equals(saved.getContextType())
                || isPackageTaskReleased(saved, event.getId()))) {
            notifyUser(
                event,
                saved.getAssignedTo(),
                actorId,
                "TASK_ASSIGNED",
                "Work assigned to you",
                saved.getTitle(),
                saved.getContextType(),
                saved.getContextId()
            );
        }
        if (completed) {
            notifyUser(
                event,
                saved.getReportedBy(),
                actorId,
                "TASK_COMPLETED",
                "Task completed",
                saved.getTitle(),
                saved.getContextType(),
                saved.getContextId()
            );
        }
        if (PACKAGE_TASK.equals(saved.getContextType())
            && "BLOCKED".equals(saved.getStatus())
            && !"BLOCKED".equals(previousStatus)) {
            notifyAccountablePlanner(
                event,
                saved,
                actorId
            );
        }
        return saved;
    }

    /**
     * Refuses package-task reassignment outside the active package delivery
     * team, even when a stale client submits a membership from another package.
     */
    private ResolvedPackageTaskOwner requireActivePackageTaskOwner(
        Event event,
        Task task,
        UUID packageMemberId
    ) {
        if (commercialPort == null || teamMemberPort == null || task.getParentContextId() == null) {
            throw new IllegalStateException(
                "Package responsibility cannot be verified right now. Refresh and try again."
            );
        }
        var packageMember = commercialPort
            .findActivePackageTeamMember(task.getParentContextId(), packageMemberId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Choose an active member of this package delivery team."));
        if (!packageMember.getRole().canOwnTask()) {
            throw new IllegalArgumentException(
                "Reviewers and observers cannot own package tasks."
            );
        }
        var eventTeamMember = teamMemberPort
            .findTeamMemberByIdAndEventId(packageMember.getTeamMemberId(), event.getId())
            .orElseThrow(() -> new IllegalStateException(
                "This package membership no longer belongs to the event team."));
        if (eventTeamMember.getUserId() == null) {
            throw new IllegalArgumentException(
                "This package member must accept their event invitation before work can be assigned to them."
            );
        }
        return new ResolvedPackageTaskOwner(packageMember.getId(), eventTeamMember.getUserId());
    }

    /** Makes every task mutation inert once its owning package leaves active coordination. */
    private DeliveryPackage ensurePackageTaskCanChange(Event event, Task task) {
        if (commercialPort == null || task.getParentContextId() == null) {
            throw new IllegalStateException(
                "The package for this task cannot be verified right now. Refresh and try again."
            );
        }
        var deliveryPackage = commercialPort
            .findPackageByIdAndEventId(task.getParentContextId(), event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "The package for this task is no longer available."));
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "Archived or closed package work cannot be changed."
            );
        }
        return deliveryPackage;
    }

    /** Keeps edited package task dates inside the owning package preparation window. */
    private void validatePackageTaskDueDate(
        Event event,
        Task task,
        java.time.LocalDate dueDate
    ) {
        var deliveryPackage = commercialPort
            .findPackageByIdAndEventId(task.getParentContextId(), event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "The package for this task is no longer available."));
        var preparationStart = deliveryPackage.getTargetStartDate();
        var readyBy = deliveryPackage.getTargetEndDate();
        if (preparationStart == null || readyBy == null
            || dueDate.isBefore(preparationStart) || dueDate.isAfter(readyBy)) {
            throw new IllegalArgumentException(
                "Package task due dates must stay inside the package preparation window.");
        }
        if (event.getStartDate() == null || !dueDate.isBefore(event.getStartDate())) {
            throw new IllegalArgumentException(
                "Package task due dates must be before the event starts.");
        }
    }

    private boolean isPackageTaskReleased(Task task, UUID eventId) {
        return commercialPort != null && task.getParentContextId() != null
            && commercialPort.findPackageByIdAndEventId(task.getParentContextId(), eventId)
                .map(item -> item.getLifecycleStatus().releasesAssignedWork())
                .orElse(false);
    }

    /** Couples package authority to the user who receives My Work and alerts. */
    private record ResolvedPackageTaskOwner(UUID packageMemberId, UUID userId) {}

    /** Alerts the package's accountable planner when delivery work becomes blocked. */
    private void notifyAccountablePlanner(Event event, Task task, UUID actorId) {
        if (commercialPort == null || teamMemberPort == null || task.getParentContextId() == null) {
            return;
        }
        commercialPort.findActivePackageTeam(task.getParentContextId()).stream()
            .filter(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE)
            .findFirst()
            .flatMap(item -> teamMemberPort.findTeamMemberByIdAndEventId(
                item.getTeamMemberId(), event.getId()))
            .map(member -> member.getUserId())
            .ifPresent(accountableUserId -> notifyUser(
                event,
                accountableUserId,
                actorId,
                "PACKAGE_TASK_BLOCKED",
                "Package delivery needs attention",
                task.getTitle() + " is blocked: " + task.getBlockedReason(),
                PACKAGE_TASK,
                task.getParentContextId()
            ));
    }

    /** Backward-compatible overload for callers that do not send block reasons. */
    @Transactional
    public Task updateTask(
        UUID organizationId,
        Event event,
        UUID actorId,
        UUID taskId,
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
        return updateTask(
            organizationId,
            event,
            actorId,
            taskId,
            expectedVersion,
            title,
            description,
            stage,
            status,
            null,
            assignedTo,
            null,
            clearAssignedTo,
            dueDate,
            clearDueDate,
            priority
        );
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
     * identity, preserving one Task model across lifecycle stages.
     */
    @Transactional
    public Task synchronizeTask(TaskProjection projection) {
        Conversation conversation = ensureConversation(
            projection.organizationId(),
            projection.eventId(),
            projection.contextType(),
            projection.contextId()
        );
        if (PACKAGE_TASK.equals(projection.contextType())
            && projection.parentContextId() != null) {
            if (conversation.getDeliveryPackageId() != null
                && !conversation.getDeliveryPackageId().equals(
                    projection.parentContextId())) {
                throw new IllegalArgumentException(
                    "Task discussion belongs to a different delivery package.");
            }
            if (conversation.getDeliveryPackageId() == null) {
                conversation.setDeliveryPackageId(projection.parentContextId());
                conversation = conversationPort.saveConversation(conversation);
            }
        }
        Task task = taskPort
            .findByOrganizationIdAndContextTypeAndContextId(
                projection.organizationId(),
                projection.contextType(),
                projection.contextId()
            )
            .orElseGet(Task::new);
        task.setOrganizationId(projection.organizationId());
        task.setEventId(projection.eventId());
        task.setConversationId(conversation.getId());
        task.setContextType(projection.contextType());
        task.setContextId(projection.contextId());
        task.setParentContextType(projection.parentContextType());
        task.setParentContextId(projection.parentContextId());
        task.setParentContextKey(projection.parentContextKey());
        task.setItemType(projection.itemType());
        task.setSourceType(projection.sourceType());
        task.setSuggestedOwnerRole(projection.suggestedOwnerRole());
        task.setTitle(projection.title());
        task.setDescription(projection.description());
        task.setStage(projection.stage());
        task.setStatus(projection.status());
        task.setPriority(projection.priority());
        task.setAssignedTo(projection.assignedTo());
        task.setAssignedPackageMemberId(projection.assignedPackageMemberId());
        task.setReportedBy(projection.reportedBy());
        task.setDueDate(projection.dueDate());
        task.setCompletedAt(projection.completedAt());
        return taskPort.saveTask(task);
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

    /**
     * Records a lifecycle fact against both its child record and durable
     * package boundary, so the package history survives reassignment or child
     * lifecycle changes.
     */
    @Transactional
    public void trackPackageActivity(
        UUID organizationId,
        UUID eventId,
        UUID deliveryPackageId,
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
        entry.setDeliveryPackageId(deliveryPackageId);
        entry.setActivityType(activityType);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setActorId(actorId);
        entry.setSummary(summary);
        entry.setDetailsJson(detailsJson);
        activityPort.saveActivity(entry);
        eventPublisher.publishEvent(RealtimeSignal.packageCollaboration(eventId));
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

    /** Notifies only the active, account-backed members explicitly assigned to a package. */
    @Transactional
    public int notifyPackageTeamMembers(
        Event event,
        UUID packageId,
        Collection<UUID> packageMemberIds,
        UUID actorId,
        String type,
        String title,
        String body,
        String entityType,
        UUID entityId
    ) {
        if (commercialPort == null || teamMemberPort == null || packageMemberIds == null) {
            return 0;
        }
        Set<UUID> recipients = new LinkedHashSet<>();
        for (UUID packageMemberId : packageMemberIds) {
            if (packageMemberId == null) continue;
            commercialPort.findActivePackageTeamMember(packageId, packageMemberId)
                .flatMap(packageMember -> teamMemberPort.findTeamMemberByIdAndEventId(
                    packageMember.getTeamMemberId(), event.getId()))
                .map(member -> member.getUserId())
                .filter(userId -> userId != null && !userId.equals(actorId))
                .ifPresent(recipients::add);
        }
        recipients.forEach(recipientId -> notifyUser(
            event, recipientId, actorId, type, title, body, entityType, entityId));
        return recipients.size();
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
                organizationId, eventId, userId);
    }

    @Transactional(readOnly = true)
    public List<UserNotification> listNotifications(UUID organizationId, UUID userId) {
        return notificationPort.findTop100ByOrganizationIdAndRecipientIdOrderByCreatedAtDesc(
            organizationId, userId);
    }

    @Transactional(readOnly = true)
    public UserNotificationFeed listNotifications(
        UUID organizationId,
        UUID eventId,
        UUID userId,
        int page,
        int size,
        boolean unreadOnly
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.clamp(size, 1, 50);
        var pageable = PageRequest.of(
            safePage,
            safeSize,
            Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))
        );
        var result = unreadOnly
            ? notificationPort.findByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
                organizationId, eventId, userId, pageable)
            : notificationPort.findByOrganizationIdAndEventIdAndRecipientId(
                organizationId, eventId, userId, pageable);
        long unreadCount = notificationPort.countByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
            organizationId, eventId, userId);
        return new UserNotificationFeed(
            result.getContent(), result.getNumber(), result.getSize(), result.getTotalElements(),
            unreadCount, result.hasNext(), result.hasPrevious(),
            notificationEventNames(organizationId, userId, result.getContent()));
    }

    @Transactional(readOnly = true)
    public UserNotificationFeed listNotifications(
        UUID organizationId,
        UUID userId,
        int page,
        int size,
        boolean unreadOnly
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.clamp(size, 1, 50);
        var pageable = PageRequest.of(
            safePage,
            safeSize,
            Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))
        );
        var result = unreadOnly
            ? notificationPort.findByOrganizationIdAndRecipientIdAndReadAtIsNull(
                organizationId, userId, pageable)
            : notificationPort.findByOrganizationIdAndRecipientId(
                organizationId, userId, pageable);
        long unreadCount = notificationPort.countByOrganizationIdAndRecipientIdAndReadAtIsNull(
            organizationId, userId);
        return new UserNotificationFeed(
            result.getContent(), result.getNumber(), result.getSize(), result.getTotalElements(),
            unreadCount, result.hasNext(), result.hasPrevious(),
            notificationEventNames(organizationId, userId, result.getContent()));
    }

    private Map<UUID, String> notificationEventNames(
        UUID organizationId,
        UUID userId,
        List<UserNotification> notifications
    ) {
        var eventIds = new LinkedHashSet<UUID>();
        notifications.forEach(notification -> eventIds.add(notification.getEventId()));
        if (eventIds.isEmpty()) return Map.of();

        var names = new HashMap<UUID, String>();
        notificationPort.findEventNamesByOrganizationIdAndRecipientIdAndEventIdIn(
            organizationId, userId, eventIds
        ).forEach(item -> names.put(item.eventId(), item.eventName()));
        return names;
    }

    @Transactional
    public int markAllNotificationsRead(UUID organizationId, UUID eventId, UUID userId) {
        return notificationPort.markEventUnreadAsRead(
            organizationId, eventId, userId, applicationTime.now());
    }

    @Transactional
    public int markAllNotificationsRead(UUID organizationId, UUID userId) {
        return notificationPort.markUnreadAsRead(organizationId, userId, applicationTime.now());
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
            notification.setReadAt(applicationTime.now());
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
            notification.setReadAt(applicationTime.now());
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

        Task task = taskPort
            .findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(),
                PLANNING_ISSUE,
                issue.getId()
            )
            .orElseGet(Task::new);
        task.setOrganizationId(event.getOrganizationId());
        task.setEventId(event.getId());
        task.setConversationId(conversation.getId());
        task.setContextType(PLANNING_ISSUE);
        task.setContextId(issue.getId());
        task.setParentContextType(null);
        task.setParentContextId(null);
        task.setItemType("CLARIFICATION");
        task.setStage("CONCEPT");
        // Task.title is a short display label (VARCHAR(500)), unlike
        // PlanningIssue.question (TEXT, unlimited) — a conflict over a long
        // free-text field (e.g. description) embeds the full value twice in
        // the generated question and can exceed 500 characters. Truncate
        // defensively so a long question can never fail this insert; the full
        // text remains intact on the issue itself and in the UOB contradiction.
        task.setTitle(truncate(issue.getQuestion(), 500));
        task.setDescription(issue.getReason());
        task.setStatus(issue.getStatus().name());
        task.setPriority(issue.getSeverity().name());
        task.setAssignedTo(issue.getAssignedTo());
        task.setReportedBy(issue.getAssignedBy());
        task.setDueDate(issue.getDueDate());
        task.setCompletedAt(issue.getResolvedAt());
        taskPort.saveTask(task);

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

    public record TaskProjection(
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
        UUID assignedPackageMemberId,
        UUID reportedBy,
        java.time.LocalDate dueDate,
        Instant completedAt,
        String sourceType,
        String suggestedOwnerRole
    ) {
        /** Projection whose parent is a fixed heading (a capability) rather than a row. */
        public TaskProjection(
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
                title, description, status, priority, assignedTo, null, reportedBy,
                dueDate, completedAt, sourceType, suggestedOwnerRole
            );
        }

        /**
         * Keeps existing collaboration projections source-compatible; only
         * generated responsibilities need provenance and a suggested role.
         */
        public TaskProjection(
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
                title, description, status, priority, assignedTo, null, reportedBy,
                dueDate, completedAt, null, null
            );
        }

        /** Projection for package work whose authority is one package membership. */
        public TaskProjection(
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
            UUID assignedPackageMemberId,
            UUID reportedBy,
            java.time.LocalDate dueDate,
            Instant completedAt
        ) {
            this(
                organizationId, eventId, contextType, contextId,
                parentContextType, parentContextId, null, itemType, stage,
                title, description, status, priority, assignedTo,
                assignedPackageMemberId, reportedBy, dueDate, completedAt,
                null, null
            );
        }
    }
}
