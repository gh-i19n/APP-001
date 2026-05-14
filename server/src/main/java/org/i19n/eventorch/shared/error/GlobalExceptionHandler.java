package org.i19n.eventorch.shared.error;

import org.i19n.eventorch.modules.event.application.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.InvalidTransitionException;
import org.i19n.eventorch.modules.organization.application.DuplicateEmailException;
import org.i19n.eventorch.modules.provider.application.ProviderNotFoundException;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(InvariantViolationException.class)
    public ResponseEntity<Map<String, Object>> handleInvariantViolation(
        InvariantViolationException exception
    ) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(Map.of(
            "status", "error",
            "message", exception.getMessage(),
            "errors", List.of(Map.of(
                "code", "INVARIANT_VIOLATION",
                "invariant", exception.getInvariant(),
                "detail", exception.getMessage(),
                "path", exception.getPath() != null ? exception.getPath() : ""
            )),
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(DuplicateEmailException.class)
    public ResponseEntity<Map<String, Object>> handleDuplicateEmail(
        DuplicateEmailException exception
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
            "status", "error",
            "message", exception.getMessage(),
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationFailure(
        MethodArgumentNotValidException exception
    ) {
        List<Map<String, String>> errors = exception.getBindingResult()
            .getFieldErrors()
            .stream()
            .map(fieldError -> {
                Map<String, String> error = new LinkedHashMap<>();
                error.put("code", "VALIDATION_ERROR");
                error.put("detail", fieldError.getDefaultMessage());
                error.put("path", fieldError.getField());
                return error;
            })
            .toList();

        return ResponseEntity.badRequest().body(Map.of(
            "status", "error",
            "message", "Validation failed",
            "errors", errors,
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<Map<String, Object>> handleBadCredentials(
        BadCredentialsException exception
    ) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
            "status", "error",
            "message", "Invalid credentials",
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(JwtException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidToken(JwtException exception) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
            "status", "error",
            "message", "Invalid credentials",
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDenied(
        AccessDeniedException exception
    ) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
            "status", "error",
            "message", "Access denied",
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(EventNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleEventNotFound(
        EventNotFoundException exception
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
            "status", "error",
            "message", exception.getMessage(),
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(InvalidTransitionException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidTransition(
        InvalidTransitionException exception
    ) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(Map.of(
            "status", "error",
            "message", exception.getMessage(),
            "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(ProviderNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleProviderNotFound(
        ProviderNotFoundException exception
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
            "status", "error",
            "message", exception.getMessage(),
            "timestamp", Instant.now().toString()
        ));
    }
}
