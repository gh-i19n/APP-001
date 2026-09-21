package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/** Request contracts for durable package discussion commands. */
public final class PackageCollaborationRequests {

    /** Prevents construction of this DTO namespace. */
    private PackageCollaborationRequests() {}

    /** Creates one package or child-record discussion update. */
    public record AddComment(
        @NotBlank String contextType,
        @NotNull UUID contextId,
        UUID replyToCommentId,
        @NotBlank @Size(max = 5000) String body,
        List<UUID> mentionedPackageMemberIds
    ) {}

    /** Corrects the author's comment using optimistic concurrency. */
    public record EditComment(
        long expectedVersion,
        @NotBlank @Size(max = 5000) String body
    ) {}

    /** Removes the author's current comment version from the visible feed. */
    public record DeleteComment(long expectedVersion) {}

    /**
     * Posts one leadership-thread message. The recipient is resolved on the
     * server from the caller's side of the thread — the request carries no
     * recipient list and no discussion subject.
     */
    public record LeadershipAddComment(
        UUID replyToCommentId,
        @NotBlank @Size(max = 5000) String body
    ) {}

    /**
     * Posts one team-thread message. Recipients are the eligible package-team
     * members resolved on the server — the request carries no recipient list.
     */
    public record TeamAddComment(
        UUID replyToCommentId,
        @NotBlank @Size(max = 5000) String body
    ) {}
}
