package org.i19n.eventorch.modules.event.domain.exception;

import java.util.UUID;

public class CannotAcceptWithoutProviderException extends RuntimeException {

    public CannotAcceptWithoutProviderException(UUID serviceId) {
        super("Cannot accept provider on service " + serviceId + ": no provider attached.");
    }
}
