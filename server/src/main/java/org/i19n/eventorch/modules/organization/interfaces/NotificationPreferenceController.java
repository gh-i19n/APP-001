package org.i19n.eventorch.modules.organization.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.application.NotificationPreferenceService;
import org.i19n.eventorch.modules.organization.domain.model.UserNotificationPreference;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/organization/notification-preferences")
@RequiredArgsConstructor
public class NotificationPreferenceController {

    private final NotificationPreferenceService preferenceService;
    private final TenantContext tenantContext;

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationPreferenceResponse>> getPreferences() {
        UserNotificationPreference pref = preferenceService.getOrCreate(tenantContext.getUserId());
        return ResponseEntity.ok(ApiResponse.success(NotificationPreferenceResponse.from(pref)));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<NotificationPreferenceResponse>> updatePreferences(
        @RequestBody UpdateNotificationPreferenceRequest request
    ) {
        UserNotificationPreference pref = preferenceService.update(
            tenantContext.getUserId(),
            new NotificationPreferenceService.UpdateRequest(
                request.notifyOnAssignment(),
                request.notifyOnEscalation(),
                request.notifyOnApproachingDeadline(),
                request.notifyOnOverdue(),
                request.deadlineWarningDays()
            )
        );
        return ResponseEntity.ok(ApiResponse.success(NotificationPreferenceResponse.from(pref)));
    }

    public record NotificationPreferenceResponse(
        boolean notifyOnAssignment,
        boolean notifyOnEscalation,
        boolean notifyOnApproachingDeadline,
        boolean notifyOnOverdue,
        int deadlineWarningDays
    ) {
        static NotificationPreferenceResponse from(UserNotificationPreference p) {
            return new NotificationPreferenceResponse(
                p.isNotifyOnAssignment(),
                p.isNotifyOnEscalation(),
                p.isNotifyOnApproachingDeadline(),
                p.isNotifyOnOverdue(),
                p.getDeadlineWarningDays()
            );
        }
    }

    public record UpdateNotificationPreferenceRequest(
        boolean notifyOnAssignment,
        boolean notifyOnEscalation,
        boolean notifyOnApproachingDeadline,
        boolean notifyOnOverdue,
        int deadlineWarningDays
    ) {}
}
