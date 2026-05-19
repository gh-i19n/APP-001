package org.i19n.eventorch.shared.error;

import io.jsonwebtoken.JwtException;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.exception.BlueprintReviewItemNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.CircularDependencyException;
import org.i19n.eventorch.modules.event.application.exception.DependencyNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.DuplicateDependencyException;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.ServiceConfirmationNotReadyException;
import org.i19n.eventorch.modules.event.application.exception.ServiceNotFoundException;
import org.i19n.eventorch.modules.event.domain.exception.CannotAcceptWithoutProviderException;
import org.i19n.eventorch.modules.event.domain.exception.InvalidScheduleException;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvalidInvitationTransitionException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationAlreadyRespondedException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationNotFoundException;
import org.i19n.eventorch.modules.organization.application.DuplicateEmailException;
import org.i19n.eventorch.modules.provider.application.ProviderNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.List;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    @ExceptionHandler(InvariantViolationException.class)
    public ResponseEntity<ErrorResponse> handleInvariantViolation(InvariantViolationException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), List.of(
            ErrorResponse.ErrorDetail.builder()
                                     .code("INVARIANT_VIOLATION")
                                     .invariant(exception.getInvariant())
                                     .detail(exception.getMessage())
                                     .path(exception.getPath() != null ? exception.getPath() : "")
                                     .build()
                                                                                     ));
    }

    @ExceptionHandler(DuplicateEmailException.class)
    public ResponseEntity<ErrorResponse> handleDuplicateEmail(DuplicateEmailException exception) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidationFailure(MethodArgumentNotValidException exception) {
        List<ErrorResponse.ErrorDetail> details = exception.getBindingResult()
                                                           .getFieldErrors()
                                                           .stream()
                                                           .map(fieldError -> ErrorResponse.ErrorDetail.builder()
                                                                                                       .code(
                                                                                                           "VALIDATION_ERROR")
                                                                                                       .detail(fieldError.getDefaultMessage())
                                                                                                       .path(fieldError.getField())
                                                                                                       .build())
                                                           .toList();
        return error(HttpStatus.BAD_REQUEST, "Validation failed", details);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadCredentials(BadCredentialsException exception) {
        return error(HttpStatus.UNAUTHORIZED, "Invalid credentials", null);
    }

    @ExceptionHandler(JwtException.class)
    public ResponseEntity<ErrorResponse> handleInvalidToken(JwtException exception) {
        return error(HttpStatus.UNAUTHORIZED, "Invalid credentials", null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException exception) {
        return error(HttpStatus.FORBIDDEN, "Access denied", null);
    }

    @ExceptionHandler(EventNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleEventNotFound(EventNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(InvalidTransitionException.class)
    public ResponseEntity<ErrorResponse> handleInvalidTransition(InvalidTransitionException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), null);
    }

    @ExceptionHandler(InvalidScheduleException.class)
    public ResponseEntity<ErrorResponse> handleInvalidSchedule(InvalidScheduleException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), null);
    }

    @ExceptionHandler(ProviderNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleProviderNotFound(ProviderNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(ServiceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleServiceNotFound(ServiceNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(ServiceConfirmationNotReadyException.class)
    public ResponseEntity<ErrorResponse> handleServiceConfirmationNotReady(
        ServiceConfirmationNotReadyException exception
    ) {
        List<ErrorResponse.ErrorDetail> details = exception.getRequirements().stream()
            .map(requirement -> ErrorResponse.ErrorDetail.builder()
                .code("SERVICE_CONFIRMATION_REQUIREMENT")
                .detail(requirement)
                .path("service:" + exception.getServiceId())
                .build())
            .toList();
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), details);
    }

    @ExceptionHandler(BlueprintReviewItemNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleBlueprintReviewItemNotFound(BlueprintReviewItemNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(DependencyNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleDependencyNotFound(DependencyNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(DuplicateDependencyException.class)
    public ResponseEntity<ErrorResponse> handleDuplicateDependency(DuplicateDependencyException exception) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), null);
    }

    @ExceptionHandler(CircularDependencyException.class)
    public ResponseEntity<ErrorResponse> handleCircularDependency(CircularDependencyException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), null);
    }

    @ExceptionHandler(InvitationNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleInvitationNotFound(InvitationNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(InvitationAlreadyRespondedException.class)
    public ResponseEntity<ErrorResponse> handleInvitationAlreadyResponded(InvitationAlreadyRespondedException exception) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), null);
    }

    @ExceptionHandler(InvalidInvitationTransitionException.class)
    public ResponseEntity<ErrorResponse> handleInvalidInvitationTransition(InvalidInvitationTransitionException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), null);
    }

    @ExceptionHandler(CannotAcceptWithoutProviderException.class)
    public ResponseEntity<ErrorResponse> handleCannotAcceptWithoutProvider(CannotAcceptWithoutProviderException exception) {
        return error(HttpStatus.UNPROCESSABLE_ENTITY, exception.getMessage(), null);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<ErrorResponse> handleGenericException(RuntimeException exception) {
        log.error("Unhandled exception", exception);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.", null);
    }

    private ResponseEntity<ErrorResponse> error(HttpStatus status, String message,
        List<ErrorResponse.ErrorDetail> details) {
        return ResponseEntity.status(status).body(ErrorResponse.of(message, details));
    }
}
