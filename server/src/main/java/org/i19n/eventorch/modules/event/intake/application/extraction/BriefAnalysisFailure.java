package org.i19n.eventorch.modules.event.intake.application.extraction;

/** A processing failure must never be represented as an empty successful brief. */
public class BriefAnalysisFailure extends RuntimeException {
    private final String code;
    private final boolean retryable;
    public BriefAnalysisFailure(String code, String message, boolean retryable) {
        super(message);
        this.code = code;
        this.retryable = retryable;
    }
    public String code() { return code; }
    public boolean retryable() { return retryable; }
}
