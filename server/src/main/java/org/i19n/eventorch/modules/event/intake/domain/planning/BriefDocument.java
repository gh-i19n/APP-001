package org.i19n.eventorch.modules.event.intake.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "brief_documents")
@Getter
@Setter
@NoArgsConstructor
public class BriefDocument extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "raw_text", columnDefinition = "TEXT")
    private String rawText;

    @Column(name = "document_title", columnDefinition = "TEXT")
    private String documentTitle;

    @Column(name = "source", nullable = false, length = 20)
    private String source;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    /** Set only when the brief was submitted with an uploaded file (source = UPLOADED). */
    @Column(name = "document_id")
    private UUID documentId;

    @Column(name = "authoring_snapshot", columnDefinition = "TEXT")
    private String authoringSnapshot;

    @Column(name = "authoring_revision")
    private Integer authoringRevision;
}
