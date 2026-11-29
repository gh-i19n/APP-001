package org.i19n.eventorch.modules.briefauthoring.application;

public class BriefDraftProblem extends RuntimeException {
    public enum Code { NOT_FOUND, EXPIRED, SESSION_EXPIRED, CONFLICT, RATE_LIMITED, INVALID_INPUT, UNAVAILABLE, FORBIDDEN }
    private final Code code;
    public BriefDraftProblem(Code code, String message) { super(message); this.code = code; }
    public Code code() { return code; }
}
