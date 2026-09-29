package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore.Attempt;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefIngestionService.UploadedFile;
import org.i19n.eventorch.modules.event.planning.application.EventDocumentService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BriefAttemptService {
    private final BriefAttemptStore store;
    private final EventService events;
    private final EventDocumentService documents;
    private final jakarta.persistence.EntityManager entityManager;
    private final ConceptBaselineService baseline;
    private final TenantContext tenant;

    public record Status(UUID id, UUID eventId, UUID documentId, String status, String message, String errorCode,
                         String eventSlug, boolean active, boolean retryable) {}

    @Transactional
    public Status submit(String eventRef, UUID key, String notes, UploadedFile file) {
        var event = events.findEventByIdOrSlug(eventRef);
        store.lockEvent(event.getId(), tenant.getOrganizationId());
        baseline.requireEditableEvent(event.getId());
        if (event.isGraphLocked()) throw new IllegalStateException("This event is locked for structural changes.");
        notes = notes == null ? "" : notes.strip();
        if (notes.length() > 150000) throw new IllegalArgumentException("Brief text exceeds 150,000 characters.");
        if (file == null && notes.isBlank()) throw new IllegalArgumentException("Add a file or paste the brief.");
        if (file != null && (file.content().length == 0 || file.content().length > 45*1024*1024))
            throw new IllegalArgumentException("Choose a nonempty file smaller than 45 MB.");
        String hash = hash(notes, file == null ? new byte[0] : file.content());
        var existing = store.byKey(event.getId(), key);
        if (existing.isPresent()) {
            if (!hash.equals(existing.get().sourceHash())) throw new IllegalStateException("This upload key belongs to different content.");
            return status(existing.get(),event.getSlug());
        }
        if (store.latest(event.getId()).filter(Attempt::active).isPresent())
            throw new IllegalStateException("A brief is already being processed. Follow its progress before uploading another.");
        UUID fileId = null;
        if (file != null) {
            var saved = documents.storeDocument(event.getId(),"BRIEF_SOURCE",file.filename(),file.contentType(),file.content(),tenant.getUserId(),null);
            fileId = saved.getId();
            entityManager.flush(); // Make the file FK visible to the JDBC receipt in this transaction.
        }
        return status(store.receive(event.getId(),tenant.getOrganizationId(),tenant.getUserId(),key,hash,
            store.revision(event.getId()),notes,fileId,null,null),event.getSlug());
    }
    @Transactional(readOnly = true)
    public Status latest(String eventRef) {
        var event = events.findEventByIdOrSlug(eventRef);
        return store.latest(event.getId()).map(a->status(a,event.getSlug())).orElse(null);
    }
    @Transactional
    public Status retry(String eventRef, UUID documentId, UUID key, BriefIdentityChoice identityChoice) {
        var event = events.findEventByIdOrSlug(eventRef);
        store.lockEvent(event.getId(),tenant.getOrganizationId());
        baseline.requireEditableEvent(event.getId());
        if (event.isGraphLocked()) throw new IllegalStateException("This event is locked for structural changes.");
        var repeated = store.byKey(event.getId(),key);
        if (repeated.isPresent()) {
            if (!repeated.get().documentId().equals(documentId)) throw new IllegalStateException("Retry key belongs to another source.");
            if (!Objects.equals(repeated.get().identityChoice(),identityChoice))
                throw new IllegalStateException("Retry key belongs to another brief identity decision.");
            return status(repeated.get(),event.getSlug());
        }
        if (store.latest(event.getId()).filter(Attempt::active).isPresent())
            throw new IllegalStateException("Analysis is already running.");
        if (!store.latestSource(event.getId()).filter(documentId::equals).isPresent())
            throw new IllegalStateException("Reprocess the latest source, or upload an updated brief.");
        var source = store.source(documentId,event.getId()).orElseThrow(()->new NoSuchElementException("Source not found."));
        return status(store.receive(event.getId(),tenant.getOrganizationId(),tenant.getUserId(),key,
            hash(source.rawText()==null?"":source.rawText(),new byte[0]),store.revision(event.getId()),
            source.rawText(),null,documentId,identityChoice),event.getSlug());
    }
    private Status status(Attempt a,String slug) { return new Status(a.id(),a.eventId(),a.documentId(),a.status(),a.message(),a.errorCode(),slug,a.active(),Set.of("FAILED_RETRYABLE","SUPERSEDED").contains(a.status())); }
    private static String hash(String notes,byte[] bytes) {
        try { var digest=MessageDigest.getInstance("SHA-256"); digest.update(bytes); digest.update((byte)0); return HexFormat.of().formatHex(digest.digest(notes.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
