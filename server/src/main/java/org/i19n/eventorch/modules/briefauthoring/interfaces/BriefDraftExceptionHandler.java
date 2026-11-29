package org.i19n.eventorch.modules.briefauthoring.interfaces;

import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem;
import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@Order(-10)
@RestControllerAdvice
public class BriefDraftExceptionHandler {
    @ExceptionHandler(BriefDraftProblem.class)
    public ResponseEntity<?> problem(BriefDraftProblem problem) {
        int status = switch(problem.code()) {
            case NOT_FOUND -> 404; case EXPIRED, SESSION_EXPIRED -> 410; case CONFLICT -> 409;
            case RATE_LIMITED -> 429; case INVALID_INPUT -> 400; case UNAVAILABLE -> 503; case FORBIDDEN -> 403;
        };
        return ResponseEntity.status(status).header("Cache-Control","no-store")
            .body(Map.of("status","error","code",problem.code().name(),"message",problem.getMessage()));
    }
}
