package org.i19n.eventorch.shared.error;

import lombok.Getter;

@Getter
public class InvariantViolationException extends RuntimeException {

    private final String invariant;
    private final String path;

    public InvariantViolationException(String invariant, String message, String path) {
        super(message);
        this.invariant = invariant;
        this.path = path;
    }
}
