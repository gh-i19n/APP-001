package org.i19n.eventorch.modules.event.application;

public class DuplicateDependencyException extends RuntimeException {

    public DuplicateDependencyException(String upstream, String downstream) {
        super("Dependency already exists: " + upstream + " -> " + downstream);
    }
}
