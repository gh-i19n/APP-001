package org.i19n.eventorch.shared.error;

import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.application.exception.DependencySuggestionsUnavailableException;
import org.i19n.eventorch.modules.event.planning.application.exception.PlanNotReadyForApprovalException;
import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.application.review.ReviewEmailDeliveryException;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidScheduleException;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvalidInvitationTransitionException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationAlreadyRespondedException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationNotFoundException;
import org.i19n.eventorch.modules.identity.application.exception.DuplicateEmailException;
import org.i19n.eventorch.modules.providermgmt.application.exception.ProviderNotFoundException;
import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import tools.jackson.databind.exc.InvalidFormatException;

import java.util.Arrays;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    private final ApplicationTime applicationTime;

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
        return error(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), null);
    }

    @ExceptionHandler(org.springframework.dao.OptimisticLockingFailureException.class)
    public ResponseEntity<ErrorResponse> handleOptimisticLockingConflict(
            org.springframework.dao.OptimisticLockingFailureException exception) {
        return error(
                HttpStatus.CONFLICT,
                "This record was just changed by someone else. Refresh to see the latest version, then retry your change.",
                null);
    }

    @ExceptionHandler(InvalidScheduleException.class)
    public ResponseEntity<ErrorResponse> handleInvalidSchedule(InvalidScheduleException exception) {
        return error(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), null);
    }

    @ExceptionHandler(ProviderNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleProviderNotFound(ProviderNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(PlanNotReadyForApprovalException.class)
    public ResponseEntity<ErrorResponse> handlePlanNotReadyForApproval(
            PlanNotReadyForApprovalException exception) {
        List<ErrorResponse.ErrorDetail> details = exception.getIncompleteItems().stream()
                .map(label -> ErrorResponse.ErrorDetail.builder()
                        .code("PLAN_NOT_READY")
                        .detail(label)
                        .path("plan")
                        .build())
                .toList();
        return error(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), details);
    }

    @ExceptionHandler(StageGateBlockedException.class)
    public ResponseEntity<ErrorResponse> handleStageGateBlocked(
            StageGateBlockedException exception) {
        List<ErrorResponse.ErrorDetail> details = exception.getUnmetRequirements().stream()
                .map(label -> ErrorResponse.ErrorDetail.builder()
                        .code("STAGE_GATE_BLOCKED")
                        .detail(label)
                        .path("stage")
                        .build())
                .toList();
        return error(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), details);
    }

    @ExceptionHandler(InvitationNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleInvitationNotFound(InvitationNotFoundException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(InvitationAlreadyRespondedException.class)
    public ResponseEntity<ErrorResponse> handleInvitationAlreadyResponded(
            InvitationAlreadyRespondedException exception) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), null);
    }

    @ExceptionHandler(InvalidInvitationTransitionException.class)
    public ResponseEntity<ErrorResponse> handleInvalidInvitationTransition(
            InvalidInvitationTransitionException exception) {
        return error(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), null);
    }

    @ExceptionHandler(BriefFileExtractionService.UnsupportedBriefFileException.class)
    public ResponseEntity<ErrorResponse> handleUnsupportedBriefFile(
            BriefFileExtractionService.UnsupportedBriefFileException exception) {
        return error(HttpStatus.BAD_REQUEST, exception.getMessage(), null);
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(NoSuchElementException exception) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), null);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadableRequestBody(
            HttpMessageNotReadableException exception) {
        Throwable cause = exception;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        if (cause instanceof InvalidFormatException invalidFormat
                && invalidFormat.getTargetType() != null
                && invalidFormat.getTargetType().isEnum()) {
            String allowed = Arrays.stream(invalidFormat.getTargetType().getEnumConstants())
                    .map(Object::toString)
                    .collect(Collectors.joining(", "));
            return error(
                    HttpStatus.BAD_REQUEST,
                    "\"" + invalidFormat.getValue() + "\" is not a valid value. Accepted values: " + allowed + ".",
                    null);
        }
        return error(
                HttpStatus.BAD_REQUEST,
                "The request body is malformed or contains an invalid value.",
                null);
    }

    @ExceptionHandler(ReviewEmailDeliveryException.class)
    public ResponseEntity<ErrorResponse> handleReviewEmailDelivery(
            ReviewEmailDeliveryException exception) {
        return error(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), null);
    }

    @ExceptionHandler(EmailDeliveryException.class)
    public ResponseEntity<ErrorResponse> handleEmailDelivery(EmailDeliveryException exception) {
        return error(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), null);
    }

    @ExceptionHandler(DependencySuggestionsUnavailableException.class)
    public ResponseEntity<ErrorResponse> handleDependencySuggestionsUnavailable(
            DependencySuggestionsUnavailableException exception) {
        return error(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), null);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgument(IllegalArgumentException exception) {
        return error(HttpStatus.BAD_REQUEST, exception.getMessage(), null);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ErrorResponse> handleIllegalState(IllegalStateException exception) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), null);
    }

    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ErrorResponse> handleConcurrentEdit(org.springframework.orm.ObjectOptimisticLockingFailureException exception) {
        return error(HttpStatus.CONFLICT, "This record changed while you were working. Reload it before saving again.", null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException exception) {
        log.error("Data integrity violation ({}).", exception.getClass().getSimpleName());
        return error(HttpStatus.CONFLICT, "This record conflicts with existing data. Check for duplicates.", null);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<ErrorResponse> handleGenericException(RuntimeException exception) {
        log.error("Unhandled exception ({}).", exception.getClass().getSimpleName());
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.", null);
    }

    private ResponseEntity<ErrorResponse> error(HttpStatus status, String message,
            List<ErrorResponse.ErrorDetail> details) {
        return ResponseEntity.status(status).body(ErrorResponse.of(message, details, applicationTime.now()));
    }
}
