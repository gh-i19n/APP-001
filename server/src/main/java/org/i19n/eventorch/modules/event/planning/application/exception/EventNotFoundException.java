package org.i19n.eventorch.modules.event.planning.application.exception;

import java.util.UUID;

public class EventNotFoundException extends RuntimeException {

    public EventNotFoundException(UUID eventId) {
        super("Event not found: " + eventId);
    }

    public EventNotFoundException(String message) {
        super(message);
    }
}
