package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "brief_understanding_versions")
@Getter
@Setter
@NoArgsConstructor
public class BriefUnderstandingVersion extends BaseEntity {

    @Column(name = "understanding_id", nullable = false)
    private UUID understandingId;

    @Column(name = "source_document_id")
    private UUID sourceDocumentId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "confirmed_by", nullable = false)
    private UUID confirmedBy;

    @Column(name = "confirmed_at", nullable = false)
    private Instant confirmedAt;
}
