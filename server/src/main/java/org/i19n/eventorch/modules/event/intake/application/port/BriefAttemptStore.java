package org.i19n.eventorch.modules.event.intake.application.port;

import java.time.Instant;
import java.util.*;

/** Persistence boundary for immutable sources and their processing attempts. */
public interface BriefAttemptStore {
    record Attempt(UUID id, UUID eventId, UUID organizationId, UUID actorId, UUID documentId,
        UUID idempotencyKey, String sourceHash, String expectedRevision, String status,
        String errorCode, String message, String candidateJson, Instant createdAt) {
        public boolean active() { return Set.of("RECEIVED","READING","ANALYZING","VALIDATING").contains(status); }
    }
    record Change(UUID id, UUID eventId, UUID documentId, String path, String previousJson, String proposedJson, String status) {}
    void supersedeChanges(UUID eventId);
    void saveChange(Change change);
    List<Change> openChanges(UUID eventId);
    Optional<Change> change(UUID eventId, UUID id);
    void decideChange(UUID id, String status, UUID actor);
    record Source(UUID id, String rawText, UUID fileId, String filename, String storageKey, String notes) {}
    void lockEvent(UUID eventId, UUID organizationId);
    String revision(UUID eventId);
    Optional<Attempt> byKey(UUID eventId, UUID key);
    Optional<Attempt> find(UUID id);
    Optional<Attempt> latest(UUID eventId);
    Optional<Source> source(UUID documentId, UUID eventId);
    Attempt receive(UUID eventId, UUID orgId, UUID actorId, UUID key, String hash,
        String revision, String notes, UUID fileId, UUID existingDocumentId);
    Optional<Attempt> claim();
    void stage(UUID id, String status, String provider, String model);
    void candidate(UUID id, String json);
    void finish(UUID id, String status, String code, String message);
    boolean textReady(UUID documentId);
    void saveText(UUID documentId, String text);
    boolean actorCanPublish(Attempt attempt);
    Optional<UUID> latestSource(UUID eventId);
}
