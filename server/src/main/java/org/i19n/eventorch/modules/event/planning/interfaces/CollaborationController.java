package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.infrastructure.realtime.SseEmitterRegistry;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ActivityEntryResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AddWorkCommentRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateTaskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateTaskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UserNotificationFeedResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UserNotificationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkCommentResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.TaskResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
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
    private final ApplicationTime applicationTime;

    @GetMapping("/stream")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public SseEmitter stream(@PathVariable String eventId) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return emitterRegistry.register(resolvedId, tenantContext.getUserId());
    }

    @GetMapping("/my-work")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<TaskResponse>>> myWork(
        @PathVariable String eventId
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var items = collaborationService.listMyWork(
            tenantContext.getOrganizationId(),
            event.getId(),
            tenantContext.getUserId()
        );
        var eventToday = applicationTime.todayForEventIfKnown(event).orElse(null);
        return ResponseEntity.ok(ApiResponse.success(
            items.stream().map(item -> TaskResponse.from(item, eventToday)).toList()
        ));
    }

    @GetMapping("/tasks")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<TaskResponse>>> tasks(
        @PathVariable String eventId,
        @RequestParam(required = false) String stage
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var items = collaborationService.listTasks(
            tenantContext.getOrganizationId(),
            event.getId(),
            stage
        );
        var eventToday = applicationTime.todayForEventIfKnown(event).orElse(null);
        return ResponseEntity.ok(ApiResponse.success(
            items.stream().map(item -> TaskResponse.from(item, eventToday)).toList()
        ));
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
    public ResponseEntity<ApiResponse<UserNotificationFeedResponse>> notifications(
        @PathVariable String eventId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "25") int size,
        @RequestParam(defaultValue = "false") boolean unreadOnly
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var notifications = collaborationService.listNotifications(
            tenantContext.getOrganizationId(),
            resolvedId,
            tenantContext.getUserId(),
            page,
            size,
            unreadOnly
        );
        return ResponseEntity.ok(ApiResponse.success(
            UserNotificationFeedResponse.from(notifications)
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

    @PostMapping("/tasks")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<TaskResponse>> createTask(
        @PathVariable String eventId,
        @Valid @RequestBody CreateTaskRequest request
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var task = collaborationService.createTask(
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
            .body(ApiResponse.success(TaskResponse.from(
                task, applicationTime.todayForEventIfKnown(event).orElse(null)
            )));
    }

    @PatchMapping("/tasks/{taskId}")
    @PreAuthorize("@eventPerms.canUpdateTask(#eventId, #taskId)")
    public ResponseEntity<ApiResponse<TaskResponse>> updateTask(
        @PathVariable String eventId,
        @PathVariable UUID taskId,
        @Valid @RequestBody UpdateTaskRequest request
    ) {
        var event = eventService.findEventByIdOrSlug(eventId);
        var task = collaborationService.updateTask(
            tenantContext.getOrganizationId(),
            event,
            tenantContext.getUserId(),
            taskId,
            request.expectedVersion(),
            request.title(),
            request.description(),
            request.stage(),
            request.status(),
            request.blockedReason(),
            request.assignedTo(),
            request.assignedPackageMemberId(),
            request.clearAssignedTo(),
            request.dueDate(),
            request.clearDueDate(),
            request.priority()
        );
        return ResponseEntity.ok(ApiResponse.success(TaskResponse.from(
            task, applicationTime.todayForEventIfKnown(event).orElse(null)
        )));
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
