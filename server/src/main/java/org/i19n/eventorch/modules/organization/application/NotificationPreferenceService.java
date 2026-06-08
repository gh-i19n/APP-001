package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.model.UserNotificationPreference;
import org.i19n.eventorch.modules.organization.infrastructure.UserNotificationPreferenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificationPreferenceService {

    private final UserNotificationPreferenceRepository repository;

    @Transactional
    public UserNotificationPreference getOrCreate(UUID userId) {
        return repository.findByUserId(userId)
            .orElseGet(() -> repository.save(UserNotificationPreference.defaultsFor(userId)));
    }

    @Transactional
    public UserNotificationPreference update(UUID userId, UpdateRequest request) {
        UserNotificationPreference pref = getOrCreate(userId);
        pref.setNotifyOnAssignment(request.notifyOnAssignment());
        pref.setNotifyOnEscalation(request.notifyOnEscalation());
        pref.setNotifyOnApproachingDeadline(request.notifyOnApproachingDeadline());
        pref.setNotifyOnOverdue(request.notifyOnOverdue());
        int days = Math.max(1, Math.min(7, request.deadlineWarningDays()));
        pref.setDeadlineWarningDays(days);
        return repository.save(pref);
    }

    public record UpdateRequest(
        boolean notifyOnAssignment,
        boolean notifyOnEscalation,
        boolean notifyOnApproachingDeadline,
        boolean notifyOnOverdue,
        int deadlineWarningDays
    ) {}
}
