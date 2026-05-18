package org.i19n.eventorch.modules.event.application.exception;

public class DuplicateDependencyException extends RuntimeException {

    public DuplicateDependencyException(String upstream, String downstream) {
        super("Dependency already exists: " + upstream + " -> " + downstream);
    }
}
