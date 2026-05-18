package org.i19n.eventorch.modules.event.application.exception;

import java.util.UUID;

public class ServiceNotFoundException extends RuntimeException {

    public ServiceNotFoundException(UUID serviceId) {
        super("Service not found: " + serviceId);
    }
}
