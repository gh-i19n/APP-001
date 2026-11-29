package org.i19n.eventorch.modules.event.planning.application.exception;

/** Indicates the configured AI service cannot prepare dependency suggestions. */
public class DependencySuggestionsUnavailableException extends RuntimeException {

    /** Gives the planner a recoverable AI failure message. */
    public DependencySuggestionsUnavailableException(String message) {
        super(message);
    }
}
