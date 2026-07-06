package org.i19n.eventorch.modules.providermgmt.application.exception;

import java.util.UUID;

public class ProviderNotFoundException extends RuntimeException {

    public ProviderNotFoundException(UUID providerId) {
        super("Provider not found: " + providerId);
    }
}
