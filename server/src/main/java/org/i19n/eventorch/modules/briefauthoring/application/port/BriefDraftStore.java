package org.i19n.eventorch.modules.briefauthoring.application.port;

import java.time.Instant;
import java.util.*;

public interface BriefDraftStore {
    record Draft(UUID id, String sessionHash, String intent, String lifecycle, int revision, Instant expiresAt, String inputHash) {}
    record Revision(int revision, String contentJson, Instant createdAt) {}
    record Attempt(UUID id, UUID draftId, String sessionHash, UUID key, String requestHash, int baseRevision,
                   String instruction, String status, String candidateJson, boolean applied, String errorCode, String message) {
        public boolean active() { return Set.of("QUEUED", "RUNNING", "VALIDATING").contains(status); }
    }
    record Conversion(UUID draftId, int revision, UUID organizationId, UUID actorId, UUID requestKey, UUID eventId, UUID documentId, UUID attemptId) {}
    void bootstrap(String tokenHash, String clientHash);
    void requireSession(String tokenHash);
    void lockSession(String tokenHash);
    void lockQuota(String tokenHash, int sessionDailyLimit, int globalDailyLimit);
    void limitExport(String tokenHash);
    Optional<Draft> byCreationKey(String sessionHash, UUID key);
    Draft insert(String sessionHash, UUID key, String hash, String intent);
    Optional<Draft> find(UUID id, boolean lock);
    Optional<Revision> revision(UUID id, int revision);
    List<Revision> revisions(UUID id);
    void saveRevision(UUID id, int expectedRevision, String json);
    Optional<Attempt> byKey(UUID id, UUID key);
    Optional<Attempt> latestAttempt(UUID id);
    Optional<Attempt> attempt(UUID draftId, UUID attemptId);
    Attempt enqueue(UUID id, String sessionHash, UUID key, String hash, int baseRevision, String instruction);
    Optional<Attempt> claim();
    void stage(UUID attempt, String provider, String model);
    void finish(UUID attempt, String status, String candidate, String errorCode, String message, boolean applied);
    void cancel(UUID draft, UUID attempt);
    void markApplied(UUID attempt);
    void dismiss(UUID draft, UUID attempt);
    void delete(UUID id);
    Optional<Conversion> conversion(UUID id);
    void convert(Conversion conversion);
    void cleanup();
}
