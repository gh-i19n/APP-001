package org.i19n.eventorch.modules.event.application.exception;

import java.util.List;
import java.util.UUID;

public class ServiceConfirmationNotReadyException extends RuntimeException {

    private final UUID serviceId;
    private final List<String> requirements;

    public ServiceConfirmationNotReadyException(UUID serviceId, List<String> requirements) {
        super("Service " + serviceId + " is not ready to confirm: " + String.join(" ", requirements));
        this.serviceId = serviceId;
        this.requirements = List.copyOf(requirements);
    }

    public UUID getServiceId() {
        return serviceId;
    }

    public List<String> getRequirements() {
        return requirements;
    }
}
