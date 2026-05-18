package org.i19n.eventorch.modules.event.application.exception;

import java.util.UUID;

public class DependencyNotFoundException extends RuntimeException {

    public DependencyNotFoundException(UUID id) {
        super("Dependency not found: " + id);
    }
}
