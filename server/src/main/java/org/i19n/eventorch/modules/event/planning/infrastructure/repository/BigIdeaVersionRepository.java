package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface BigIdeaVersionRepository extends JpaRepository<BigIdeaVersion, UUID> {
}
