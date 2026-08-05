package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.infrastructure.realtime.SseEmitterRegistry;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ActivityEntryResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AddWorkCommentRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateWorkItemRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateWorkItemRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UserNotificationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkCommentResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkItemResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/collaboration")
@RequiredArgsConstructor
public class CollaborationController {

    private final EventCollaborationService collaborationService;
    private final EventService eventService;
    private final TenantContext tenantContext;
    private final SseEmitterRegistry emitterRegistry;

    @GetMapping("/stream")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public SseEmitter stream(@PathVariable String eventId) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return emitterRegistry.register(resolvedId, tenantContext.getUserId());
    }

    @GetMapping("/my-work")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<WorkItemResponse>>> myWork(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var items = collaborationService.listMyWork(
            tenantContext.getOrganizationId(),
            resolvedId,
            tenantContext.getUserId()
        );
        return ResponseEntity.ok(ApiResponse.success(items.stream().map(WorkItemResponse::from).toList()));
    }

    @GetMapping("/work-items")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<WorkItemResponse>>> workItems(
        @PathVariable String eventId,
        @RequestParam(required = false) String stage
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var items = collaborationService.listWorkItems(
            tenantContext.getOrganizationId(),
            resolvedId,
            stage
        );
        return ResponseEntity.ok(ApiResponse.success(items.stream().map(WorkItemResponse::from).toList()));
    }

    @GetMapping("/activity")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<ActivityEntryResponse>>> activity(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var entries = collaborationService.listActivity(tenantContext.getOrganizationId(), resolvedId);
        return ResponseEntity.ok(ApiResponse.success(entries.stream().map(ActivityEntryResponse::from).toList()));
    }

    @GetMapping("/notifications")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<UserNotificationResponse>>> notifications(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var notifications = collaborationService.listNotifications(
            tenantContext.getOrganizationId(),
            resolvedId,
            tenantContext.getUserId()
        );
        return ResponseEntity.ok(ApiResponse.success(
            notifications.stream().map(UserNotificationResponse::from).toList()
        ));
    }

    @PatchMapping("/notifications/{notificationId}/read")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<UserNotificationResponse>> markNotificationRead(
        @PathVariable String eventId,
        @PathVariable UUID notificationId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var notification = collaborationService.markNotificationRead(
            tenantContext.getOrganizationId(),
            resolvedId,
            tenantContext.getUserId(),
            notificationId
        );
        return ResponseEntity.ok(ApiResponse.success(UserNotificationResponse.from(notification)));
    }

    @PostMapping("/notifications/read-all")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<Integer>> markAllNotificationsRead(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        int marked = collaborationService.markAllNotificationsRead(
            tenantContext.getOrganizationId(),
            resolvedId,
            tenantContext.getUserId()
        );
        return ResponseEntity.ok(ApiResponse.success(marked));
    }

    @PostMapping("/work-items")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<WorkItemResponse>> createWorkItem(
        @PathVariable String eventId,
        @Valid @RequestBody CreateWorkItemRequest request
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var workItem = collaborationService.createWorkItem(
            event,
            tenantContext.getUserId(),
            request.title(),
            request.description(),
            request.stage(),
            request.assignedTo(),
            request.dueDate(),
            request.priority()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(WorkItemResponse.from(workItem)));
    }

    @PatchMapping("/work-items/{workItemId}")
    @PreAuthorize("@eventPerms.canUpdateWorkItem(#eventId, #workItemId)")
    public ResponseEntity<ApiResponse<WorkItemResponse>> updateWorkItem(
        @PathVariable String eventId,
        @PathVariable UUID workItemId,
        @Valid @RequestBody UpdateWorkItemRequest request
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var workItem = collaborationService.updateWorkItem(
            tenantContext.getOrganizationId(),
            event,
            tenantContext.getUserId(),
            workItemId,
            request.expectedVersion(),
            request.title(),
            request.description(),
            request.stage(),
            request.status(),
            request.assignedTo(),
            request.clearAssignedTo(),
            request.dueDate(),
            request.clearDueDate(),
            request.priority()
        );
        return ResponseEntity.ok(ApiResponse.success(WorkItemResponse.from(workItem)));
    }

    @GetMapping("/conversations/{contextType}/{contextId}/comments")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<WorkCommentResponse>>> comments(
        @PathVariable String eventId,
        @PathVariable String contextType,
        @PathVariable UUID contextId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var comments = collaborationService.listComments(
            tenantContext.getOrganizationId(),
            resolvedId,
            contextType,
            contextId
        );
        return ResponseEntity.ok(ApiResponse.success(
            comments.stream().map(WorkCommentResponse::from).toList()
        ));
    }

    @PostMapping("/conversations/{contextType}/{contextId}/comments")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'COMMENT')")
    public ResponseEntity<ApiResponse<WorkCommentResponse>> addComment(
        @PathVariable String eventId,
        @PathVariable String contextType,
        @PathVariable UUID contextId,
        @Valid @RequestBody AddWorkCommentRequest request
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var comment = collaborationService.addComment(
            tenantContext.getOrganizationId(), resolvedId, contextType, contextId,
            tenantContext.getUserId(), request.body()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(WorkCommentResponse.from(comment)));
    }
}
