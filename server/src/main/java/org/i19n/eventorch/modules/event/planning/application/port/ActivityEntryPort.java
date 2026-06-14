package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;

import java.util.List;
import java.util.UUID;

public interface ActivityEntryPort {
    List<ActivityEntry> findTop100ByOrganizationIdAndEventIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID eventId
    );

    ActivityEntry saveActivity(ActivityEntry activityEntry);
}
