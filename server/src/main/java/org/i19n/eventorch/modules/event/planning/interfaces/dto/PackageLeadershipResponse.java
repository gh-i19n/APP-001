package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PackageCollaborationService;

import java.util.List;

/**
 * Private leadership-thread contract: only the thread's own comments plus the
 * server-resolved counterpart and posting state. No team channels, no normal
 * package discussion, no recipient lists.
 */
public record PackageLeadershipResponse(
    List<PackageCollaborationResponse.Comment> comments,
    String viewerRole,
    Counterpart counterpart,
    boolean canPost,
    String unavailableReason
) {
    /** The other side of the thread as resolved by the server. Null when unavailable. */
    public record Counterpart(
        String name,
        boolean reachable
    ) {}

    /** Maps the application projection into stable HTTP data. */
    public static PackageLeadershipResponse from(
        PackageCollaborationService.PackageLeadershipView view
    ) {
        return new PackageLeadershipResponse(
            view.comments().stream()
                .map(PackageCollaborationResponse.Comment::from).toList(),
            view.viewerRole(),
            view.counterpart() == null
                ? null
                : new Counterpart(
                    view.counterpart().name(), view.counterpart().reachable()),
            view.canPost(),
            view.unavailableReason()
        );
    }
}
