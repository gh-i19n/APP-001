package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.util.UUID;

@Entity
@Table(name = "event_documents")
@Getter
@Setter
@NoArgsConstructor
public class EventDocument extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "service_engagement_id")
    private UUID serviceEngagementId;

    /** e.g. "BRIEF_SOURCE" — the only value today, room for service/vendor documents later. */
    @Column(name = "document_type", nullable = false, length = 30)
    private String documentType;

    @Column(nullable = false, length = 255)
    private String filename;

    @Column(name = "content_type", nullable = false, length = 100)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "storage_key", nullable = false, length = 500)
    private String storageKey;

    @Column(name = "uploaded_by", nullable = false)
    private UUID uploadedBy;

    /** Plain-text content extracted at upload time, if any — powers inline preview. */
    @Column(name = "extracted_text", columnDefinition = "TEXT")
    private String extractedText;
}
