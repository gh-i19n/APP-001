package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PackageCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Public package feed contract, kept independent from persistence entities. */
public record PackageCollaborationResponse(
    List<Comment> comments,
    List<Activity> activity
) {
    /** Maps the application projection into stable HTTP data. */
    public static PackageCollaborationResponse from(
        PackageCollaborationService.PackageCollaborationView view
    ) {
        return new PackageCollaborationResponse(
            view.comments().stream().map(Comment::from).toList(),
            view.activity().stream().map(Activity::from).toList()
        );
    }

    /** One human-authored update attached to a validated package subject. */
    public record Comment(
        UUID id,
        long version,
        UUID authorId,
        String contextType,
        UUID contextId,
        UUID replyToCommentId,
        String body,
        List<UUID> mentionedPackageMemberIds,
        Instant createdAt,
        Instant updatedAt,
        Instant editedAt,
        Instant deletedAt
    ) {
        /** Hides removed content while retaining the timeline tombstone. */
        public static Comment from(
            PackageCollaborationService.PackageCommentView view
        ) {
            WorkComment item = view.comment();
            return new Comment(
                item.getId(),
                item.getVersion(),
                item.getAuthorId(),
                view.contextType(),
                view.contextId(),
                item.getReplyToCommentId(),
                item.getDeletedAt() == null ? item.getBody() : null,
                view.mentionedPackageMemberIds(),
                item.getCreatedAt(),
                item.getUpdatedAt(),
                item.getEditedAt(),
                item.getDeletedAt()
            );
        }
    }

    /** One automatic lifecycle fact durably stamped with this package. */
    public record Activity(
        UUID id,
        String activityType,
        String entityType,
        UUID entityId,
        UUID actorId,
        String summary,
        String detailsJson,
        Instant createdAt
    ) {
        /** Maps an activity entity without exposing tenant or persistence state. */
        public static Activity from(ActivityEntry item) {
            return new Activity(
                item.getId(),
                item.getActivityType(),
                item.getEntityType(),
                item.getEntityId(),
                item.getActorId(),
                item.getSummary(),
                item.getDetailsJson(),
                item.getCreatedAt()
            );
        }
    }
}
