package org.i19n.eventorch.modules.organization.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "user_notification_preferences", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class UserNotificationPreference extends BaseEntity {

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "notify_on_assignment", nullable = false)
    private boolean notifyOnAssignment = true;

    @Column(name = "notify_on_escalation", nullable = false)
    private boolean notifyOnEscalation = true;

    @Column(name = "notify_on_approaching_deadline", nullable = false)
    private boolean notifyOnApproachingDeadline = true;

    @Column(name = "notify_on_overdue", nullable = false)
    private boolean notifyOnOverdue = true;

    @Column(name = "deadline_warning_days", nullable = false)
    private int deadlineWarningDays = 2;

    public static UserNotificationPreference defaultsFor(UUID userId) {
        UserNotificationPreference pref = new UserNotificationPreference();
        pref.setUserId(userId);
        return pref;
    }
}
