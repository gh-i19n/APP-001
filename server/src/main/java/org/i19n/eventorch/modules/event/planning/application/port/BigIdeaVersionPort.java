package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaVersion;

import java.util.Optional;
import java.util.UUID;

public interface BigIdeaVersionPort {
    BigIdeaVersion save(BigIdeaVersion version);
    Optional<BigIdeaVersion> findById(UUID id);
}
