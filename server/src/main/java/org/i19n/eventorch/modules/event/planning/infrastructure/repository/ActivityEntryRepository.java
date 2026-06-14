package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ActivityEntryRepository extends JpaRepository<ActivityEntry, UUID>, ActivityEntryPort {
    @Override
    default ActivityEntry saveActivity(ActivityEntry activityEntry) {
        return save(activityEntry);
    }
}
