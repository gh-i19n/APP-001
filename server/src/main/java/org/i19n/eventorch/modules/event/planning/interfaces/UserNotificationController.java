package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.infrastructure.realtime.SseEmitterRegistry;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UserNotificationFeedResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UserNotificationResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@PreAuthorize("@organizationPerms.isMember()")
public class UserNotificationController {

    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;
    private final SseEmitterRegistry emitterRegistry;

    @GetMapping("/stream")
    public SseEmitter stream() {
        return emitterRegistry.registerUser(tenantContext.getUserId());
    }

    @GetMapping
    public ResponseEntity<ApiResponse<UserNotificationFeedResponse>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "25") int size,
        @RequestParam(defaultValue = "false") boolean unreadOnly
    ) {
        var notifications = collaborationService.listNotifications(
            tenantContext.getOrganizationId(), tenantContext.getUserId(), page, size, unreadOnly);
        return ResponseEntity.ok(ApiResponse.success(
            UserNotificationFeedResponse.from(notifications)));
    }

    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<ApiResponse<UserNotificationResponse>> markRead(
        @PathVariable UUID notificationId
    ) {
        var notification = collaborationService.markNotificationRead(
            tenantContext.getOrganizationId(), tenantContext.getUserId(), notificationId);
        return ResponseEntity.ok(ApiResponse.success(UserNotificationResponse.from(notification)));
    }

    @PostMapping("/read-all")
    public ResponseEntity<ApiResponse<Integer>> markAllRead() {
        int marked = collaborationService.markAllNotificationsRead(
            tenantContext.getOrganizationId(), tenantContext.getUserId());
        return ResponseEntity.ok(ApiResponse.success(marked));
    }
}
