package org.i19n.eventorch.modules.event.application;

import java.util.UUID;

public class BlueprintReviewItemNotFoundException extends RuntimeException {

    public BlueprintReviewItemNotFoundException(UUID id) {
        super("Review item not found: " + id);
    }
}