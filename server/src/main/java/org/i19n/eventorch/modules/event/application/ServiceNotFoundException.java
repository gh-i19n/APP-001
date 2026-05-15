package org.i19n.eventorch.modules.event.application;

import java.util.UUID;

public class ServiceNotFoundException extends RuntimeException {

    public ServiceNotFoundException(UUID serviceId) {
        super("Service not found: " + serviceId);
    }

    public ServiceNotFoundException(String code) {
        super("Service not found: " + code);
    }
}
