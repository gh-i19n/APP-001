package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.PackageCommentMentionPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.PackageCommentMention;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

/**
 * Owns the package discussion use case. It validates every context and mention
 * against one package before persisting anything, while factual lifecycle
 * activity remains separate from human conversation in the returned feed.
 */
@Service
@RequiredArgsConstructor
public class PackageCollaborationService {

    private final ApplicationTime applicationTime;

    public static final String PACKAGE = "DELIVERY_PACKAGE";
    public static final String TASK = "DELIVERY_PACKAGE_TASK";
    public static final String SERVICE = "SERVICE_ENGAGEMENT";
    public static final String DELIVERABLE = "PACKAGE_DELIVERABLE";
    public static final String DECISION = "PACKAGE_DECISION";
    public static final String DEPENDENCY = "PACKAGE_DEPENDENCY";
    /**
     * Dedicated context for the private Lead Planner ↔ Package Lead thread.
     * It reuses the conversation/comment tables but can never collide with
     * normal package, task, service, deliverable, decision, or dependency
     * discussion because no other code path writes this context type.
     */
    public static final String LEADERSHIP = "PACKAGE_LEADERSHIP";
    /**
     * Dedicated context for the package team thread. Like leadership, it
     * reuses the conversation/comment tables under a context type no normal
     * discussion path writes, so neither Messages thread mixes with
     * contextual package records.
     */
    public static final String TEAM = "PACKAGE_TEAM";

    private static final int COMMENT_PREVIEW_LENGTH = 200;

    private final EventCollaborationPort eventPort;
    private final CoordinationCommercialPort commercialPort;
    private final TaskPort taskPort;
    private final ConversationPort conversationPort;
    private final WorkCommentPort commentPort;
    private final PackageCommentMentionPort mentionPort;
    private final ActivityEntryPort activityPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;

    /** Loads a package's comments and automatic history through one boundary. */
    @Transactional(readOnly = true)
    public PackageCollaborationView view(String eventIdOrSlug, UUID packageId) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        List<Conversation> conversations = conversationPort
            .findByOrganizationIdAndEventIdAndDeliveryPackageId(
                event.getOrganizationId(), event.getId(), packageId);
        Map<UUID, Conversation> conversationById = new LinkedHashMap<>();
        conversations.forEach(item -> conversationById.put(item.getId(), item));

        List<WorkComment> comments = commentPort
            .findTop200ByOrganizationIdAndEventIdAndDeliveryPackageIdOrderByCreatedAtDesc(
                event.getOrganizationId(), event.getId(), packageId);
        Set<UUID> commentIds = new LinkedHashSet<>();
        comments.forEach(item -> commentIds.add(item.getId()));
        Map<UUID, List<UUID>> mentionsByComment = new LinkedHashMap<>();
        if (!commentIds.isEmpty()) {
            mentionPort.findByCommentIdIn(commentIds).forEach(mention ->
                mentionsByComment.computeIfAbsent(
                    mention.getCommentId(), ignored -> new ArrayList<>())
                    .add(mention.getPackageMemberId()));
        }
        List<PackageCommentView> commentViews = comments.stream()
            .filter(comment -> {
                Conversation conversation =
                    conversationById.get(comment.getConversationId());
                return conversation == null
                    || (!LEADERSHIP.equals(conversation.getContextType())
                        && !TEAM.equals(conversation.getContextType()));
            })
            .map(comment -> toView(
                comment,
                conversationById.get(comment.getConversationId()),
                mentionsByComment.getOrDefault(comment.getId(), List.of())
            ))
            .toList();
        List<ActivityEntry> activity = activityPort
            .findTop200ByOrganizationIdAndEventIdAndDeliveryPackageIdOrderByCreatedAtDesc(
                event.getOrganizationId(), event.getId(), packageId);
        return new PackageCollaborationView(commentViews, activity);
    }

    /** Saves one contextual comment and notifies mentions plus the record owner. */
    @Transactional
    public PackageCommentView addComment(
        String eventIdOrSlug,
        UUID packageId,
        String contextType,
        UUID contextId,
        UUID replyToCommentId,
        String body,
        List<UUID> mentionedPackageMemberIds
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        String normalizedBody = requireBody(body);
        ResolvedContext context = resolveContext(
            event, deliveryPackage, contextType, contextId);
        Conversation conversation = ensurePackageConversation(
            event, deliveryPackage, context);
        if (replyToCommentId != null) {
            WorkComment parent = requireComment(
                event, deliveryPackage, replyToCommentId);
            if (parent.getDeletedAt() != null) {
                throw new IllegalArgumentException(
                    "Reply to an active comment rather than one that was removed.");
            }
            if (isLeadershipComment(event, deliveryPackage, parent)
                || isTeamComment(event, deliveryPackage, parent)) {
                throw new IllegalArgumentException(
                    "Replies to Messages threads belong in the Messages thread.");
            }
        }

        List<MentionedMember> mentions = resolveMentions(
            event, deliveryPackage, mentionedPackageMemberIds);
        WorkComment comment = new WorkComment();
        comment.setOrganizationId(event.getOrganizationId());
        comment.setEventId(event.getId());
        comment.setDeliveryPackageId(deliveryPackage.getId());
        comment.setConversationId(conversation.getId());
        comment.setAuthorId(tenantContext.getUserId());
        comment.setReplyToCommentId(replyToCommentId);
        comment.setBody(normalizedBody);
        WorkComment saved = commentPort.saveComment(comment);
        saveMentions(saved, deliveryPackage, mentions);
        notifyParticipants(event, deliveryPackage, context, saved, mentions);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "PACKAGE_COMMENT_ADDED", context.contextType(), context.contextId(),
            tenantContext.getUserId(), "Discussion update added", null);
        return toView(
            saved,
            conversation,
            mentions.stream().map(item -> item.member().getId()).toList()
        );
    }

    /** Edits only the author's active comment and rejects stale browser state. */
    @Transactional
    public PackageCommentView editComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion,
        String body
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        rejectLeadershipComment(event, deliveryPackage, comment);
        rejectTeamComment(event, deliveryPackage, comment);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() != null) {
            throw new IllegalStateException("A removed comment cannot be edited.");
        }
        comment.setBody(requireBody(body));
        comment.setEditedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "PACKAGE_COMMENT_EDITED", PACKAGE, deliveryPackage.getId(),
            tenantContext.getUserId(), "Discussion update edited", null);
        Conversation conversation = conversationById(event, deliveryPackage, saved);
        List<UUID> mentionIds = mentionPort.findByCommentIdIn(List.of(saved.getId()))
            .stream().map(PackageCommentMention::getPackageMemberId).toList();
        return toView(saved, conversation, mentionIds);
    }

    /** Removes the author's comment from view while retaining an audit tombstone. */
    @Transactional
    public PackageCommentView deleteComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        rejectLeadershipComment(event, deliveryPackage, comment);
        rejectTeamComment(event, deliveryPackage, comment);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() == null) comment.setDeletedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "PACKAGE_COMMENT_REMOVED", PACKAGE, deliveryPackage.getId(),
            tenantContext.getUserId(), "Discussion update removed", null);
        return toView(
            saved,
            conversationById(event, deliveryPackage, saved),
            List.of()
        );
    }

    /**
     * Loads the private Lead Planner ↔ Package Lead thread. Only those two
     * actors may see it; everyone else receives forbidden access — even with
     * generic package discussion permission. A missing counterpart yields an
     * explicit unavailable state instead of rerouting the conversation.
     */
    @Transactional(readOnly = true)
    public PackageLeadershipView viewLeadership(String eventIdOrSlug, UUID packageId) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        LeadershipAccess access = requireLeadershipAccess(event, deliveryPackage);
        Conversation conversation = findLeadershipConversation(event, deliveryPackage);
        List<PackageCommentView> comments;
        if (conversation == null) {
            comments = List.of();
        } else {
            comments = commentPort.findByOrganizationIdAndConversationIdOrderByCreatedAtAsc(
                    event.getOrganizationId(), conversation.getId()).stream()
                .filter(item -> event.getId().equals(item.getEventId()))
                .filter(item -> deliveryPackage.getId().equals(item.getDeliveryPackageId()))
                .map(item -> toView(item, conversation, List.of()))
                .toList();
        }
        LeadershipCounterpart counterpart = resolveCounterpart(event, deliveryPackage, access);
        boolean mutable = isMutable(deliveryPackage);
        boolean canPost = mutable && counterpart.userId() != null;
        String unavailableReason = !mutable ? "READ_ONLY"
            : counterpart.userId() == null
                ? (access.leadPlanner() ? "NO_PACKAGE_LEAD" : "NO_LEAD_PLANNER")
                : null;
        CounterpartView counterpartView =
            counterpart.userId() == null
                ? null
                : new CounterpartView(counterpart.name(), true);
        return new PackageLeadershipView(
            comments,
            access.leadPlanner() ? "LEAD_PLANNER" : "PACKAGE_LEAD",
            counterpartView,
            canPost,
            unavailableReason);
    }

    /**
     * Posts to the leadership thread. The recipient is always the counterpart
     * resolved on the server — the request carries no recipient list — and only
     * the counterpart is notified.
     */
    @Transactional
    public PackageCommentView addLeadershipComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID replyToCommentId,
        String body
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        LeadershipAccess access = requireLeadershipAccess(event, deliveryPackage);
        LeadershipCounterpart counterpart = resolveCounterpart(event, deliveryPackage, access);
        if (counterpart.userId() == null) {
            throw new IllegalStateException(access.leadPlanner()
                ? "No Package Lead is assigned to this package yet, so there is nobody to notify."
                : "This event has no Lead Planner yet, so there is nobody to notify.");
        }
        String normalizedBody = requireBody(body);
        Conversation conversation = ensureLeadershipConversation(event, deliveryPackage);
        if (replyToCommentId != null) {
            WorkComment parent = requireComment(event, deliveryPackage, replyToCommentId);
            if (!conversation.getId().equals(parent.getConversationId())) {
                throw new IllegalArgumentException(
                    "Replies here must target the leadership thread.");
            }
            if (parent.getDeletedAt() != null) {
                throw new IllegalArgumentException(
                    "Reply to an active comment rather than one that was removed.");
            }
        }
        WorkComment comment = new WorkComment();
        comment.setOrganizationId(event.getOrganizationId());
        comment.setEventId(event.getId());
        comment.setDeliveryPackageId(deliveryPackage.getId());
        comment.setConversationId(conversation.getId());
        comment.setAuthorId(tenantContext.getUserId());
        comment.setReplyToCommentId(replyToCommentId);
        comment.setBody(normalizedBody);
        WorkComment saved = commentPort.saveComment(comment);
        collaborationService.notifyUser(
            event, counterpart.userId(), tenantContext.getUserId(),
            "PACKAGE_LEADERSHIP_COMMENT", "New leadership message",
            preview(saved.getBody()), PACKAGE, deliveryPackage.getId());
        return toView(saved, conversation, List.of());
    }

    /** Edits only the author's active leadership comment with the same guards. */
    @Transactional
    public PackageCommentView editLeadershipComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion,
        String body
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        Conversation conversation = requireLeadershipComment(event, deliveryPackage, comment);
        requireLeadershipAccess(event, deliveryPackage);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() != null) {
            throw new IllegalStateException("A removed comment cannot be edited.");
        }
        comment.setBody(requireBody(body));
        comment.setEditedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        return toView(saved, conversation, List.of());
    }

    /** Removes the author's leadership comment while retaining its tombstone. */
    @Transactional
    public PackageCommentView deleteLeadershipComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        Conversation conversation = requireLeadershipComment(event, deliveryPackage, comment);
        requireLeadershipAccess(event, deliveryPackage);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() == null) comment.setDeletedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        return toView(saved, conversation, List.of());
    }

    /**
     * Loads the package team thread. Only active package-team members may see
     * it; the Lead Planner sees it only when genuinely assigned to the team.
     * Observers receive the thread read-only through the posting rule below.
     */
    @Transactional(readOnly = true)
    public PackageTeamView viewTeam(String eventIdOrSlug, UUID packageId) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        PackageTeamRole role = requireTeamViewAccess(event, deliveryPackage);
        Conversation conversation = findTeamConversation(event, deliveryPackage);
        List<PackageCommentView> comments;
        if (conversation == null) {
            comments = List.of();
        } else {
            comments = commentPort.findByOrganizationIdAndConversationIdOrderByCreatedAtAsc(
                    event.getOrganizationId(), conversation.getId()).stream()
                .filter(item -> event.getId().equals(item.getEventId()))
                .filter(item -> deliveryPackage.getId().equals(item.getDeliveryPackageId()))
                .map(item -> toView(item, conversation, List.of()))
                .toList();
        }
        boolean mutable = isMutable(deliveryPackage);
        boolean canPost = mutable && postsToTeam(role);
        return new PackageTeamView(
            comments,
            role.name(),
            canPost,
            mutable ? null : "READ_ONLY");
    }

    /**
     * Posts to the team thread. Recipients are the eligible package-team
     * members resolved on the server — the request carries no recipient
     * list — and the Lead Planner is never notified merely by role.
     */
    @Transactional
    public PackageCommentView addTeamComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID replyToCommentId,
        String body
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        requireTeamPostAccess(event, deliveryPackage);
        String normalizedBody = requireBody(body);
        Conversation conversation = ensureTeamConversation(event, deliveryPackage);
        if (replyToCommentId != null) {
            WorkComment parent = requireComment(event, deliveryPackage, replyToCommentId);
            if (!conversation.getId().equals(parent.getConversationId())) {
                throw new IllegalArgumentException(
                    "Replies here must target the team thread.");
            }
            if (parent.getDeletedAt() != null) {
                throw new IllegalArgumentException(
                    "Reply to an active comment rather than one that was removed.");
            }
        }
        WorkComment comment = new WorkComment();
        comment.setOrganizationId(event.getOrganizationId());
        comment.setEventId(event.getId());
        comment.setDeliveryPackageId(deliveryPackage.getId());
        comment.setConversationId(conversation.getId());
        comment.setAuthorId(tenantContext.getUserId());
        comment.setReplyToCommentId(replyToCommentId);
        comment.setBody(normalizedBody);
        WorkComment saved = commentPort.saveComment(comment);
        for (UUID recipientId : resolveTeamRecipients(event, deliveryPackage, saved)) {
            collaborationService.notifyUser(
                event, recipientId, tenantContext.getUserId(),
                "PACKAGE_TEAM_COMMENT", "New team message",
                preview(saved.getBody()), PACKAGE, deliveryPackage.getId());
        }
        return toView(saved, conversation, List.of());
    }

    /** Edits only the author's active team comment with the same guards. */
    @Transactional
    public PackageCommentView editTeamComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion,
        String body
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        Conversation conversation = requireTeamComment(event, deliveryPackage, comment);
        requireTeamViewAccess(event, deliveryPackage);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() != null) {
            throw new IllegalStateException("A removed comment cannot be edited.");
        }
        comment.setBody(requireBody(body));
        comment.setEditedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        return toView(saved, conversation, List.of());
    }

    /** Removes the author's team comment while retaining its tombstone. */
    @Transactional
    public PackageCommentView deleteTeamComment(
        String eventIdOrSlug,
        UUID packageId,
        UUID commentId,
        long expectedVersion
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        WorkComment comment = requireComment(event, deliveryPackage, commentId);
        Conversation conversation = requireTeamComment(event, deliveryPackage, comment);
        requireTeamViewAccess(event, deliveryPackage);
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() == null) comment.setDeletedAt(applicationTime.now());
        WorkComment saved = commentPort.saveComment(comment);
        return toView(saved, conversation, List.of());
    }

    /**
     * Admits active package-team members of any role to the team thread. The
     * Lead Planner is admitted only when genuinely assigned to the team; the
     * event role alone grants nothing here.
     */
    private PackageTeamRole requireTeamViewAccess(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        UUID userId = tenantContext.getUserId();
        if (userId != null) {
            var match = commercialPort
                .findActivePackageTeam(deliveryPackage.getId()).stream()
                .filter(member -> member.getTeamMemberId() != null)
                .filter(member -> teamMemberPort
                    .findTeamMemberByIdAndEventId(
                        member.getTeamMemberId(), event.getId())
                    .map(teamMember -> userId.equals(teamMember.getUserId()))
                    .orElse(false))
                .findFirst();
            if (match.isPresent()) {
                return match.get().getRole();
            }
        }
        throw new org.springframework.security.access.AccessDeniedException(
            "Team discussion is limited to active members of this package delivery team.");
    }

    /**
     * Applies the existing package-posting policy to the team thread:
     * accountable, responsible, contributor, and reviewer members may post
     * while observers stay read-only. Non-members are already denied above —
     * including a Lead Planner who is not on the team.
     */
    private PackageTeamRole requireTeamPostAccess(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        PackageTeamRole role = requireTeamViewAccess(event, deliveryPackage);
        if (!postsToTeam(role)) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Team discussion is read-only for your package role.");
        }
        return role;
    }

    /** Mirrors the package-posting policy for team-thread writes. */
    private static boolean postsToTeam(PackageTeamRole role) {
        return role == PackageTeamRole.ACCOUNTABLE
            || role == PackageTeamRole.RESPONSIBLE
            || role == PackageTeamRole.CONTRIBUTOR
            || role == PackageTeamRole.REVIEWER;
    }

    /**
     * Resolves team-thread recipients on the server: active members with
     * accepted accounts, excluding observers and never the author. Nobody is
     * notified merely for holding the Lead Planner role.
     */
    private List<UUID> resolveTeamRecipients(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        Set<UUID> recipients = new LinkedHashSet<>();
        for (PackageTeamMember member : commercialPort
            .findActivePackageTeam(deliveryPackage.getId())) {
            if (member.getRole() == PackageTeamRole.OBSERVER
                || member.getTeamMemberId() == null) {
                continue;
            }
            teamMemberPort.findTeamMemberByIdAndEventId(
                    member.getTeamMemberId(), event.getId())
                .map(EventTeamMember::getUserId)
                .filter(userId -> userId != null
                    && !userId.equals(comment.getAuthorId()))
                .ifPresent(recipients::add);
        }
        return List.copyOf(recipients);
    }

    /** Finds this package's team conversation without creating one. */
    private Conversation findTeamConversation(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return conversationPort.findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(), TEAM, deliveryPackage.getId())
            .filter(existing -> event.getId().equals(existing.getEventId())
                && deliveryPackage.getId().equals(existing.getDeliveryPackageId()))
            .orElse(null);
    }

    /** Creates or reuses the one team conversation stamped to this package. */
    private Conversation ensureTeamConversation(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return conversationPort.findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(), TEAM, deliveryPackage.getId())
            .map(existing -> {
                if (!event.getId().equals(existing.getEventId())
                    || !deliveryPackage.getId().equals(existing.getDeliveryPackageId())) {
                    throw new IllegalArgumentException(
                        "This discussion belongs to a different package.");
                }
                return existing;
            })
            .orElseGet(() -> {
                Conversation conversation = new Conversation();
                conversation.setOrganizationId(event.getOrganizationId());
                conversation.setEventId(event.getId());
                conversation.setDeliveryPackageId(deliveryPackage.getId());
                conversation.setContextType(TEAM);
                conversation.setContextId(deliveryPackage.getId());
                return conversationPort.saveConversation(conversation);
            });
    }

    /** True when a comment lives in this package's team conversation. */
    private boolean isTeamComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        Conversation conversation =
            findTeamConversation(event, deliveryPackage);
        return conversation != null
            && conversation.getId().equals(comment.getConversationId());
    }

    /** Keeps normal package discussion free of team-thread messages. */
    private void rejectTeamComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        if (isTeamComment(event, deliveryPackage, comment)) {
            throw new org.springframework.security.access.AccessDeniedException(
                "This message belongs to the package team thread.");
        }
    }

    /** Admits a comment to the team endpoints only from that thread. */
    private Conversation requireTeamComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        Conversation conversation =
            findTeamConversation(event, deliveryPackage);
        if (conversation == null
            || !conversation.getId().equals(comment.getConversationId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                "This message does not belong to the package team thread.");
        }
        return conversation;
    }

    /**
     * Admits exactly two actors to a package's leadership thread: the event's
     * Lead Planner (by assignment or team role, never by package membership)
     * and the currently assigned ACCOUNTABLE package member. Everyone else —
     * including holders of generic POST_TO_FEED permission — is denied.
     */
    private LeadershipAccess requireLeadershipAccess(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        UUID userId = tenantContext.getUserId();
        if (userId != null) {
            if (userId.equals(event.getLeadPlannerId())) {
                return new LeadershipAccess(true);
            }
            boolean plannerByRole = teamMemberPort
                .findTeamMemberByUserIdAndEventId(userId, event.getId())
                .map(member -> member.getEventRole() == EventRole.LEAD_PLANNER)
                .orElse(false);
            if (plannerByRole) {
                return new LeadershipAccess(true);
            }
            boolean accountable = commercialPort
                .findActivePackageTeam(deliveryPackage.getId()).stream()
                .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
                .filter(member -> member.getTeamMemberId() != null)
                .anyMatch(member -> teamMemberPort
                    .findTeamMemberByIdAndEventId(
                        member.getTeamMemberId(), event.getId())
                    .map(teamMember -> userId.equals(teamMember.getUserId()))
                    .orElse(false));
            if (accountable) {
                return new LeadershipAccess(false);
            }
        }
        throw new org.springframework.security.access.AccessDeniedException(
            "Leadership discussion is limited to the event Lead Planner and the assigned Package Lead.");
    }

    /**
     * Resolves the other side of the thread on the server. A Lead Planner is
     * answered by the accountable Package Lead; a Package Lead is answered by
     * the event's Lead Planner. A missing counterpart stays missing — the
     * message is never rerouted to the package team.
     */
    private LeadershipCounterpart resolveCounterpart(
        Event event,
        DeliveryPackage deliveryPackage,
        LeadershipAccess access
    ) {
        if (access.leadPlanner()) {
            return commercialPort.findActivePackageTeam(deliveryPackage.getId()).stream()
                .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
                .filter(member -> member.getTeamMemberId() != null)
                .findFirst()
                .flatMap(member -> teamMemberPort.findTeamMemberByIdAndEventId(
                    member.getTeamMemberId(), event.getId()))
                .map(teamMember -> new LeadershipCounterpart(
                    teamMember.getName(), teamMember.getUserId(),
                    teamMember.getUserId() != null))
                .orElse(new LeadershipCounterpart(null, null, false));
        }
        UUID leadPlannerId = event.getLeadPlannerId();
        if (leadPlannerId == null) {
            return new LeadershipCounterpart(null, null, false);
        }
        String name = teamMemberPort.findTeamMemberByUserIdAndEventId(
                leadPlannerId, event.getId())
            .map(EventTeamMember::getName)
            .orElse(event.getLeadPlannerName());
        return new LeadershipCounterpart(name, leadPlannerId, true);
    }

    /** Finds this package's leadership conversation without creating one. */
    private Conversation findLeadershipConversation(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return conversationPort.findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(), LEADERSHIP, deliveryPackage.getId())
            .filter(existing -> event.getId().equals(existing.getEventId())
                && deliveryPackage.getId().equals(existing.getDeliveryPackageId()))
            .orElse(null);
    }

    /** Creates or reuses the one leadership conversation stamped to this package. */
    private Conversation ensureLeadershipConversation(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return conversationPort.findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(), LEADERSHIP, deliveryPackage.getId())
            .map(existing -> {
                if (!event.getId().equals(existing.getEventId())
                    || !deliveryPackage.getId().equals(existing.getDeliveryPackageId())) {
                    throw new IllegalArgumentException(
                        "This discussion belongs to a different package.");
                }
                return existing;
            })
            .orElseGet(() -> {
                Conversation conversation = new Conversation();
                conversation.setOrganizationId(event.getOrganizationId());
                conversation.setEventId(event.getId());
                conversation.setDeliveryPackageId(deliveryPackage.getId());
                conversation.setContextType(LEADERSHIP);
                conversation.setContextId(deliveryPackage.getId());
                return conversationPort.saveConversation(conversation);
            });
    }

    /** True when a comment lives in this package's leadership conversation. */
    private boolean isLeadershipComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        Conversation conversation =
            findLeadershipConversation(event, deliveryPackage);
        return conversation != null
            && conversation.getId().equals(comment.getConversationId());
    }

    /** Keeps normal package discussion free of leadership-thread messages. */
    private void rejectLeadershipComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        if (isLeadershipComment(event, deliveryPackage, comment)) {
            throw new org.springframework.security.access.AccessDeniedException(
                "This message belongs to the package leadership thread.");
        }
    }

    /** Admits a comment to the leadership endpoints only from that thread. */
    private Conversation requireLeadershipComment(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        Conversation conversation =
            findLeadershipConversation(event, deliveryPackage);
        if (conversation == null
            || !conversation.getId().equals(comment.getConversationId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                "This message does not belong to the package leadership thread.");
        }
        return conversation;
    }

    /** Archived packages stay readable but reject new leadership messages. */
    private boolean isMutable(DeliveryPackage deliveryPackage) {
        return deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.CANCELLED
            && deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.CLOSED;
    }

    /** Short notification preview without exposing the full message body. */
    private static String preview(String body) {
        if (body == null) return "";
        return body.length() > COMMENT_PREVIEW_LENGTH
            ? body.substring(0, COMMENT_PREVIEW_LENGTH) + "…"
            : body;
    }

    /** Resolves and validates a discussion subject inside this package. */
    private ResolvedContext resolveContext(
        Event event,
        DeliveryPackage deliveryPackage,
        String contextType,
        UUID contextId
    ) {
        String type = contextType == null ? "" : contextType.trim().toUpperCase();
        if (PACKAGE.equals(type)) {
            if (!deliveryPackage.getId().equals(contextId)) invalidContext();
            return new ResolvedContext(PACKAGE, deliveryPackage.getId(), null);
        }
        if (TASK.equals(type)) {
            Task task = taskPort.findByOrganizationIdAndContextTypeAndContextId(
                    event.getOrganizationId(), TASK, contextId)
                .filter(item -> event.getId().equals(item.getEventId()))
                .filter(item -> deliveryPackage.getId().equals(item.getParentContextId()))
                .orElseThrow(PackageCollaborationService::invalidContext);
            return new ResolvedContext(TASK, task.getContextId(), task.getAssignedTo());
        }
        if (SERVICE.equals(type)) {
            var item = commercialPort.findEngagementByIdAndPackageId(
                    contextId, deliveryPackage.getId())
                .orElseThrow(PackageCollaborationService::invalidContext);
            return new ResolvedContext(
                SERVICE, item.getId(), userForPackageMember(
                    event, deliveryPackage, item.getCoordinatorPackageMemberId()));
        }
        if (DELIVERABLE.equals(type)) {
            var item = commercialPort.findDeliverableByIdAndPackageId(
                    contextId, deliveryPackage.getId())
                .orElseThrow(PackageCollaborationService::invalidContext);
            return new ResolvedContext(
                DELIVERABLE, item.getId(), userForPackageMember(
                    event, deliveryPackage, item.getOwnerPackageMemberId()));
        }
        if (DECISION.equals(type)) {
            var item = commercialPort.findDecisionByIdAndPackageId(
                    contextId, deliveryPackage.getId())
                .orElseThrow(PackageCollaborationService::invalidContext);
            return new ResolvedContext(
                DECISION, item.getId(), userForPackageMember(
                    event, deliveryPackage, item.getOwnerPackageMemberId()));
        }
        if (DEPENDENCY.equals(type)) {
            var item = commercialPort.findDependencyByIdAndEventId(contextId, event.getId())
                .filter(dependency -> deliveryPackage.getId().equals(
                        dependency.getPredecessorPackageId())
                    || deliveryPackage.getId().equals(dependency.getSuccessorPackageId()))
                .orElseThrow(PackageCollaborationService::invalidContext);
            UUID ownerId = deliveryPackage.getId().equals(item.getPredecessorPackageId())
                ? userForPackageMember(
                    event, deliveryPackage, item.getOwnerPackageMemberId())
                : null;
            return new ResolvedContext(DEPENDENCY, item.getId(), ownerId);
        }
        throw invalidContext();
    }

    /** Creates or reuses one package-stamped conversation for the subject. */
    private Conversation ensurePackageConversation(
        Event event,
        DeliveryPackage deliveryPackage,
        ResolvedContext context
    ) {
        return conversationPort.findByOrganizationIdAndContextTypeAndContextId(
                event.getOrganizationId(), context.contextType(), context.contextId())
            .map(existing -> {
                if (!event.getId().equals(existing.getEventId())
                    || !deliveryPackage.getId().equals(existing.getDeliveryPackageId())) {
                    throw new IllegalArgumentException(
                        "This discussion belongs to a different package.");
                }
                return existing;
            })
            .orElseGet(() -> {
                Conversation conversation = new Conversation();
                conversation.setOrganizationId(event.getOrganizationId());
                conversation.setEventId(event.getId());
                conversation.setDeliveryPackageId(deliveryPackage.getId());
                conversation.setContextType(context.contextType());
                conversation.setContextId(context.contextId());
                return conversationPort.saveConversation(conversation);
            });
    }

    /** Validates mention identities and resolves their accepted user accounts. */
    private List<MentionedMember> resolveMentions(
        Event event,
        DeliveryPackage deliveryPackage,
        List<UUID> requestedIds
    ) {
        Set<UUID> uniqueIds = new LinkedHashSet<>(
            requestedIds == null ? List.of() : requestedIds);
        List<MentionedMember> result = new ArrayList<>();
        for (UUID memberId : uniqueIds) {
            PackageTeamMember member = commercialPort
                .findActivePackageTeamMember(deliveryPackage.getId(), memberId)
                .orElseThrow(() -> new IllegalArgumentException(
                    "Mention only active members of this package delivery team."));
            EventTeamMember eventMember = teamMemberPort
                .findTeamMemberByIdAndEventId(member.getTeamMemberId(), event.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "This package member no longer belongs to the event team."));
            if (eventMember.getUserId() == null) {
                throw new IllegalArgumentException(
                    eventMember.getName()
                        + " must accept their invitation before they can be notified.");
            }
            result.add(new MentionedMember(member, eventMember));
        }
        return result;
    }

    /** Persists exact package membership mentions after the comment succeeds. */
    private void saveMentions(
        WorkComment comment,
        DeliveryPackage deliveryPackage,
        List<MentionedMember> mentions
    ) {
        Instant now = applicationTime.now();
        List<PackageCommentMention> entities = mentions.stream().map(item -> {
            PackageCommentMention mention = new PackageCommentMention();
            mention.setCommentId(comment.getId());
            mention.setDeliveryPackageId(deliveryPackage.getId());
            mention.setPackageMemberId(item.member().getId());
            mention.setCreatedAt(now);
            return mention;
        }).toList();
        if (!entities.isEmpty()) mentionPort.saveMentions(entities);
    }

    /** Notifies explicit mentions and the subject owner once, never the author. */
    private void notifyParticipants(
        Event event,
        DeliveryPackage deliveryPackage,
        ResolvedContext context,
        WorkComment comment,
        List<MentionedMember> mentions
    ) {
        Set<UUID> recipients = new LinkedHashSet<>();
        mentions.forEach(item -> recipients.add(item.eventMember().getUserId()));
        if (context.responsibleUserId() != null) {
            recipients.add(context.responsibleUserId());
        }
        recipients.remove(comment.getAuthorId());
        String preview = comment.getBody().length() > COMMENT_PREVIEW_LENGTH
            ? comment.getBody().substring(0, COMMENT_PREVIEW_LENGTH) + "…"
            : comment.getBody();
        for (UUID recipientId : recipients) {
            collaborationService.notifyUser(
                event, recipientId, comment.getAuthorId(), "PACKAGE_COMMENT_ADDED",
                "New package discussion update", preview,
                PACKAGE, deliveryPackage.getId());
        }
    }

    /** Resolves an optional package-member owner to its accepted application user. */
    private UUID userForPackageMember(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID packageMemberId
    ) {
        if (packageMemberId == null) return null;
        return commercialPort.findActivePackageTeamMember(
                deliveryPackage.getId(), packageMemberId)
            .flatMap(member -> teamMemberPort.findTeamMemberByIdAndEventId(
                member.getTeamMemberId(), event.getId()))
            .map(EventTeamMember::getUserId)
            .orElse(null);
    }

    /** Loads one package comment without allowing another package's ID. */
    private WorkComment requireComment(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID commentId
    ) {
        return commentPort.findByIdAndOrganizationIdAndDeliveryPackageId(
                commentId, event.getOrganizationId(), deliveryPackage.getId())
            .filter(item -> event.getId().equals(item.getEventId()))
            .orElseThrow(() -> new NoSuchElementException("Comment not found."));
    }

    /** Resolves the conversation needed to return an edited comment. */
    private Conversation conversationById(
        Event event,
        DeliveryPackage deliveryPackage,
        WorkComment comment
    ) {
        return conversationPort.findByOrganizationIdAndEventIdAndDeliveryPackageId(
                event.getOrganizationId(), event.getId(), deliveryPackage.getId())
            .stream()
            .filter(item -> item.getId().equals(comment.getConversationId()))
            .findFirst()
            .orElseThrow(() -> new IllegalStateException(
                "The comment conversation is no longer available."));
    }

    /** Converts persistence state into the package discussion contract. */
    private PackageCommentView toView(
        WorkComment comment,
        Conversation conversation,
        List<UUID> mentionIds
    ) {
        if (conversation == null) {
            throw new IllegalStateException("A package comment has no package conversation.");
        }
        return new PackageCommentView(
            comment,
            conversation.getContextType(),
            conversation.getContextId(),
            List.copyOf(mentionIds)
        );
    }

    /** Prevents comments from being added to operationally inert packages. */
    private DeliveryPackage requireMutablePackage(Event event, UUID packageId) {
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "This package is archived. Its discussion is available as read-only history.");
        }
        return deliveryPackage;
    }

    /** Resolves a package inside the signed-in event and tenant. */
    private DeliveryPackage requirePackage(Event event, UUID packageId) {
        return commercialPort.findPackageByIdAndEventId(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
    }

    /** Resolves the event through the tenant-aware application port. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(
                eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Enforces authorship for comment correction and removal. */
    private void requireAuthor(WorkComment comment) {
        if (!tenantContext.getUserId().equals(comment.getAuthorId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Only the comment author can change this discussion update.");
        }
    }

    /** Rejects stale edits with a corrective concurrency message. */
    private void requireCurrentVersion(WorkComment comment, long expectedVersion) {
        if (comment.getVersion() != expectedVersion) {
            throw new OptimisticLockingFailureException(
                "This comment changed in another session. Review the latest version and retry.");
        }
    }

    /** Normalizes comment text once at the application boundary. */
    private String requireBody(String body) {
        if (body == null || body.isBlank()) {
            throw new IllegalArgumentException("Write an update before posting.");
        }
        String normalized = body.trim();
        if (normalized.length() > 5000) {
            throw new IllegalArgumentException(
                "Keep the discussion update to 5,000 characters or fewer.");
        }
        return normalized;
    }

    /** Builds one consistent invalid-context exception for manipulated payloads. */
    private static IllegalArgumentException invalidContext() {
        return new IllegalArgumentException(
            "Choose a task, service, output, decision, or dependency from this package.");
    }

    /** Complete package collaboration projection returned to the interface. */
    public record PackageCollaborationView(
        List<PackageCommentView> comments,
        List<ActivityEntry> activity
    ) {}

    /** Private leadership thread projection: comments plus server-resolved access. */
    public record PackageLeadershipView(
        List<PackageCommentView> comments,
        String viewerRole,
        CounterpartView counterpart,
        boolean canPost,
        String unavailableReason
    ) {}

    /** Package team thread projection: comments plus the viewer's team role. */
    public record PackageTeamView(
        List<PackageCommentView> comments,
        String viewerPackageRole,
        boolean canPost,
        String unavailableReason
    ) {}

    /** The other side of the thread as resolved by the server. Null when unavailable. */
    public record CounterpartView(
        String name,
        boolean reachable
    ) {}

    /** Comment plus the package subject and exact mentioned memberships. */
    public record PackageCommentView(
        WorkComment comment,
        String contextType,
        UUID contextId,
        List<UUID> mentionedPackageMemberIds
    ) {}

    /** Validated package subject and the user automatically notified about it. */
    private record ResolvedContext(
        String contextType,
        UUID contextId,
        UUID responsibleUserId
    ) {}

    /** Active package membership paired with its accepted event account. */
    private record MentionedMember(
        PackageTeamMember member,
        EventTeamMember eventMember
    ) {}

    /** Which side of the leadership thread the caller stands on. */
    private record LeadershipAccess(
        boolean leadPlanner
    ) {}

    /** Server-resolved counterpart: name for display, user for notify. Null user means unavailable. */
    private record LeadershipCounterpart(
        String name,
        UUID userId,
        boolean reachable
    ) {}
}
