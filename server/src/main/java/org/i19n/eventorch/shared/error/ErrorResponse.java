package org.i19n.eventorch.shared.error;

import lombok.Builder;

import java.time.Instant;
import java.util.List;

@Builder
public record ErrorResponse(String status, String message, List<ErrorDetail> errors, Instant timestamp) {

    public static ErrorResponse of(String message, List<ErrorDetail> errors, Instant timestamp) {
        return ErrorResponse.builder().status("error").message(message).errors(errors).timestamp(timestamp).build();
    }

    @Builder
    public record ErrorDetail(String code, String invariant, String detail, String path) {
    }
}
