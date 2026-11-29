package org.i19n.eventorch.modules.identity.application.exception;

/**
 * Thrown when a presented password-reset token is unknown, expired, or
 * already used. The message is deliberately the same for all three cases so a
 * caller cannot probe which tokens once existed. Mapped to HTTP 400 (not 401,
 * which would trip the frontend's sign-in redirect) by the global handler.
 */
public class InvalidPasswordResetTokenException extends RuntimeException {

    /** Creates the exception with the one user-facing message for every bad-token case. */
    public InvalidPasswordResetTokenException() {
        super("This reset link is invalid or has expired. Request a new one.");
    }
}
