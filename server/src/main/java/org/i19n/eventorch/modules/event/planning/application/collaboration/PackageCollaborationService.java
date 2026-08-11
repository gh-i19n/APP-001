package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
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

    public static final String PACKAGE = "DELIVERY_PACKAGE";
    public static final String TASK = "DELIVERY_PACKAGE_TASK";
    public static final String SERVICE = "SERVICE_ENGAGEMENT";
    public static final String DELIVERABLE = "PACKAGE_DELIVERABLE";
    public static final String DECISION = "PACKAGE_DECISION";
    public static final String DEPENDENCY = "PACKAGE_DEPENDENCY";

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
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() != null) {
            throw new IllegalStateException("A removed comment cannot be edited.");
        }
        comment.setBody(requireBody(body));
        comment.setEditedAt(Instant.now());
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
        requireAuthor(comment);
        requireCurrentVersion(comment, expectedVersion);
        if (comment.getDeletedAt() == null) comment.setDeletedAt(Instant.now());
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
        Instant now = Instant.now();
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
}
