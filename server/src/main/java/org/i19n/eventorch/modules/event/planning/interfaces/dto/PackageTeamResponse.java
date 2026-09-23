package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PackageCollaborationService;

import java.util.List;

/**
 * Package team-thread contract: only the thread's own comments plus the
 * caller's server-resolved team role and posting state. No leadership
 * messages, no normal package discussion, no recipient lists.
 */
public record PackageTeamResponse(
    List<PackageCollaborationResponse.Comment> comments,
    String viewerPackageRole,
    boolean canPost,
    String unavailableReason
) {
    /** Maps the application projection into stable HTTP data. */
    public static PackageTeamResponse from(
        PackageCollaborationService.PackageTeamView view
    ) {
        return new PackageTeamResponse(
            view.comments().stream()
                .map(PackageCollaborationResponse.Comment::from).toList(),
            view.viewerPackageRole(),
            view.canPost(),
            view.unavailableReason()
        );
    }
}
