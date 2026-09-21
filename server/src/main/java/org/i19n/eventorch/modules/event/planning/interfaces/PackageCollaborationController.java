package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.PackageCollaborationService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PackageCollaborationRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PackageCollaborationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PackageLeadershipResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PackageTeamResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** HTTP boundary for one delivery package's discussion and activity history. */
@RestController
@RequestMapping(
    "/api/v1/events/{eventId}/coordination/packages/{packageId}/collaboration")
@RequiredArgsConstructor
public class PackageCollaborationController {

    private final PackageCollaborationService collaborationService;

    /** Returns readable package history to any event member with read access. */
    @GetMapping
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse>> view(
        @PathVariable String eventId,
        @PathVariable UUID packageId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.from(
                collaborationService.view(eventId, packageId))));
    }

    /** Posts an update only for package members allowed to participate. */
    @PostMapping("/comments")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'POST_TO_FEED')")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> addComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody PackageCollaborationRequests.AddComment request
    ) {
        var saved = collaborationService.addComment(
            eventId, packageId, request.contextType(), request.contextId(),
            request.replyToCommentId(), request.body(),
            request.mentionedPackageMemberIds());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(saved)));
    }

    /** Corrects the author's saved update without accepting stale state. */
    @PatchMapping("/comments/{commentId}")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'POST_TO_FEED')")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> editComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.EditComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.editComment(
                    eventId, packageId, commentId,
                    request.expectedVersion(), request.body()))));
    }

    /** Removes the author's update while retaining an auditable tombstone. */
    @DeleteMapping("/comments/{commentId}")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'POST_TO_FEED')")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> deleteComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.DeleteComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.deleteComment(
                    eventId, packageId, commentId, request.expectedVersion()))));
    }

    /** Returns the private Lead Planner ↔ Package Lead thread for its two actors. */
    @GetMapping("/leadership")
    @PreAuthorize("@eventPerms.canLeadershipThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageLeadershipResponse>> viewLeadership(
        @PathVariable String eventId,
        @PathVariable UUID packageId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageLeadershipResponse.from(
                collaborationService.viewLeadership(eventId, packageId))));
    }

    /** Posts to the leadership thread; the server resolves the counterpart. */
    @PostMapping("/leadership/comments")
    @PreAuthorize("@eventPerms.canLeadershipThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> addLeadershipComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody PackageCollaborationRequests.LeadershipAddComment request
    ) {
        var saved = collaborationService.addLeadershipComment(
            eventId, packageId, request.replyToCommentId(), request.body());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(saved)));
    }

    /** Corrects the author's leadership update without accepting stale state. */
    @PatchMapping("/leadership/comments/{commentId}")
    @PreAuthorize("@eventPerms.canLeadershipThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> editLeadershipComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.EditComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.editLeadershipComment(
                    eventId, packageId, commentId,
                    request.expectedVersion(), request.body()))));
    }

    /** Removes the author's leadership update while retaining an audit tombstone. */
    @DeleteMapping("/leadership/comments/{commentId}")
    @PreAuthorize("@eventPerms.canLeadershipThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> deleteLeadershipComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.DeleteComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.deleteLeadershipComment(
                    eventId, packageId, commentId, request.expectedVersion()))));
    }

    /** Returns the package team thread for active package-team members. */
    @GetMapping("/team")
    @PreAuthorize("@eventPerms.canTeamThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageTeamResponse>> viewTeam(
        @PathVariable String eventId,
        @PathVariable UUID packageId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageTeamResponse.from(
                collaborationService.viewTeam(eventId, packageId))));
    }

    /** Posts to the team thread; the server resolves the member recipients. */
    @PostMapping("/team/comments")
    @PreAuthorize("@eventPerms.canTeamThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> addTeamComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody PackageCollaborationRequests.TeamAddComment request
    ) {
        var saved = collaborationService.addTeamComment(
            eventId, packageId, request.replyToCommentId(), request.body());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(saved)));
    }

    /** Corrects the author's team update without accepting stale state. */
    @PatchMapping("/team/comments/{commentId}")
    @PreAuthorize("@eventPerms.canTeamThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> editTeamComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.EditComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.editTeamComment(
                    eventId, packageId, commentId,
                    request.expectedVersion(), request.body()))));
    }

    /** Removes the author's team update while retaining an audit tombstone. */
    @DeleteMapping("/team/comments/{commentId}")
    @PreAuthorize("@eventPerms.canTeamThread(#eventId, #packageId)")
    public ResponseEntity<ApiResponse<PackageCollaborationResponse.Comment>> deleteTeamComment(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID commentId,
        @Valid @RequestBody PackageCollaborationRequests.DeleteComment request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PackageCollaborationResponse.Comment.from(
                collaborationService.deleteTeamComment(
                    eventId, packageId, commentId, request.expectedVersion()))));
    }
}
