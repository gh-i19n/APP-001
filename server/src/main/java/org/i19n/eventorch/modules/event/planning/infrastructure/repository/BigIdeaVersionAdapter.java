package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.BigIdeaVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaVersion;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class BigIdeaVersionAdapter implements BigIdeaVersionPort {

    private final BigIdeaVersionRepository repository;

    @Override
    public BigIdeaVersion save(BigIdeaVersion version) {
        return repository.save(version);
    }

    @Override
    public Optional<BigIdeaVersion> findById(UUID id) {
        return repository.findById(id);
    }
}
